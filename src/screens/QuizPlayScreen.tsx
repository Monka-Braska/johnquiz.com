import { useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from '@/store/AppStore'
import { buildPath, navigate, useRoute } from '@/lib/router'
import { cx, pad2 } from '@/lib/utils'
import { weekKey } from '@/lib/dates'
import { parseReference } from '@/lib/bible'
import { DIFFICULTY_LABELS, QUIZ_CATEGORY_BY_ID, QUIZ_FORMAT_LABELS } from '@/data/quizzes'
import {
  attemptPercent,
  buildAttempt,
  evaluateAnswer,
  pickDailyQuiz,
  pickQuestions,
  pickWeeklyQuiz,
  shuffledRights,
} from '@/lib/quiz'
import type { Difficulty, QuizAnswerRecord, QuizCategoryId, QuizMode, QuizQuestion } from '@/types'
import { Icon } from '@/components/ui/Icon'
import { Badge, Button, EmptyState, IconButton, ProgressBar, Sheet } from '@/components/ui/primitives'

function emptyGiven(question: QuizQuestion): number | string | string[] {
  if (question.format === 'fill-blank') return ''
  if (question.format === 'match') return (question.pairs ?? []).map(() => '')
  return -1
}

function formatClock(totalSeconds: number): string {
  const s = Math.max(0, totalSeconds)
  return `${pad2(Math.floor(s / 60))}:${pad2(s % 60)}`
}

export function QuizPlayScreen() {
  const app = useApp()
  const route = useRoute()

  const modeParam = route.query.get('mode')
  const mode: QuizMode = modeParam === 'daily' || modeParam === 'weekly' || modeParam === 'category' ? modeParam : 'practice'
  const categoryParam = route.query.get('category')
  const difficultyParam = route.query.get('difficulty')
  const countParam = route.query.get('count')
  const timed = route.query.get('timed') === '1'

  const [seed] = useState(() => (Date.now() % 2147483000) + 1)
  const todayWeek = useMemo(() => weekKey(new Date()), [])

  const questions = useMemo(() => {
    const all = app.content.questions
    if (mode === 'daily') return pickDailyQuiz(all, app.todayKey)
    if (mode === 'weekly') return pickWeeklyQuiz(all, todayWeek)
    const categoryId = mode === 'category' && categoryParam ? (categoryParam as QuizCategoryId) : 'mixed'
    const difficulty = difficultyParam === 'beginner' || difficultyParam === 'intermediate' || difficultyParam === 'advanced' ? difficultyParam : 'mixed'
    const count = Math.max(1, Math.min(50, Number(countParam) || 10))
    return pickQuestions(all, { categoryId, difficulty, count, seed })
  }, [mode, app.content.questions, app.todayKey, todayWeek, categoryParam, difficultyParam, countParam, seed])

  const effectiveCategory: QuizCategoryId | 'mixed' = mode === 'category' && categoryParam ? (categoryParam as QuizCategoryId) : 'mixed'
  const effectiveDifficulty: Difficulty | 'mixed' =
    (mode === 'category' || mode === 'practice') &&
    (difficultyParam === 'beginner' || difficultyParam === 'intermediate' || difficultyParam === 'advanced')
      ? difficultyParam
      : 'mixed'

  const modeTitle =
    mode === 'daily'
      ? 'Daily Quiz'
      : mode === 'weekly'
        ? 'Weekly Challenge'
        : mode === 'category'
          ? QUIZ_CATEGORY_BY_ID.get(effectiveCategory as QuizCategoryId)?.name ?? 'Category Quiz'
          : 'Practice Quiz'

  const [index, setIndex] = useState(0)
  const [selected, setSelected] = useState<number | string | null>(null)
  const [picks, setPicks] = useState<Array<string | null>>([])
  const [activePair, setActivePair] = useState(0)
  const [checked, setChecked] = useState(false)
  const [answers, setAnswers] = useState<QuizAnswerRecord[]>([])
  const [timeLeft, setTimeLeft] = useState(questions.length * 30)
  const [leaveOpen, setLeaveOpen] = useState(false)

  const startedAtRef = useRef(new Date().toISOString())
  const questionStartRef = useRef(Date.now())
  const answersRef = useRef<QuizAnswerRecord[]>([])
  const finishedRef = useRef(false)
  const finishRef = useRef<(override?: QuizAnswerRecord[]) => void>(() => {})

  const finished = checked && index + 1 >= questions.length
  const current = questions[index]

  // Reset whenever the question set changes (new mode/category/retry).
  useEffect(() => {
    finishedRef.current = false
    answersRef.current = []
    startedAtRef.current = new Date().toISOString()
    questionStartRef.current = Date.now()
    setIndex(0)
    setSelected(null)
    setPicks([])
    setActivePair(0)
    setChecked(false)
    setAnswers([])
    setTimeLeft(questions.length * 30)
  }, [questions])

  // Countdown timer for timed practice.
  useEffect(() => {
    if (!timed || questions.length === 0) return
    const timer = window.setInterval(() => setTimeLeft((t) => Math.max(0, t - 1)), 1000)
    return () => window.clearInterval(timer)
  }, [timed, questions.length])

  useEffect(() => {
    if (timed && timeLeft === 0 && questions.length > 0 && !finishedRef.current) {
      finishRef.current()
    }
  }, [timeLeft, timed, questions.length])

  const finish = (override?: QuizAnswerRecord[]) => {
    if (finishedRef.current || questions.length === 0) return
    finishedRef.current = true
    const existing = override ?? answersRef.current
    const byQuestion = new Map(existing.map((a) => [a.questionId, a]))
    const fullAnswers: QuizAnswerRecord[] = questions.map((q) => {
      const found = byQuestion.get(q.id)
      if (found) return found
      return { questionId: q.id, given: emptyGiven(q), correct: false, timeMs: 0 }
    })
    const finishedAt = new Date().toISOString()
    const attempt = buildAttempt({
      mode,
      categoryId: effectiveCategory,
      difficulty: effectiveDifficulty,
      questions,
      answers: fullAnswers,
      timed,
      startedAt: startedAtRef.current,
      finishedAt,
      dateKey: mode === 'daily' ? app.todayKey : undefined,
      week: mode === 'weekly' ? todayWeek : undefined,
    })
    app.recordAttempt(attempt)
    navigate(`/quizzes/result/${attempt.id}`, { replace: true })
  }
  finishRef.current = finish

  const rightOptions = useMemo(() => {
    if (!current || current.format !== 'match') return []
    return shuffledRights(current, seed + index * 7919 + 17)
  }, [current, index, seed])

  const canCheck = useMemo(() => {
    if (!current) return false
    if (current.format === 'match') {
      const total = current.pairs?.length ?? 0
      return total > 0 && picks.length === total && picks.every((p) => typeof p === 'string' && p.length > 0)
    }
    if (current.format === 'fill-blank') return typeof selected === 'string' && selected.trim().length > 0
    return typeof selected === 'number'
  }, [current, picks, selected])

  const advance = () => {
    if (index + 1 >= questions.length) {
      finish()
      return
    }
    setIndex((i) => i + 1)
    setSelected(null)
    setPicks([])
    setActivePair(0)
    setChecked(false)
    questionStartRef.current = Date.now()
  }

  const check = () => {
    if (!current || checked || !canCheck) return
    const given: number | string | string[] = current.format === 'match' ? picks.map((p) => p ?? '') : (selected as number | string)
    const correct = evaluateAnswer(current, given)
    const record: QuizAnswerRecord = {
      questionId: current.id,
      given,
      correct,
      timeMs: Math.max(0, Date.now() - questionStartRef.current),
    }
    const next = [...answers, record]
    answersRef.current = next
    setAnswers(next)
    setChecked(true)
  }

  if (questions.length === 0 || !current) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-bg px-6 text-center">
        <EmptyState
          icon="help"
          title="No questions available"
          message="There aren’t any questions matching this selection yet. Try another category, difficulty or content feed."
          action={<Button onClick={() => navigate('/quizzes', { replace: true })}>Back to quizzes</Button>}
        />
      </div>
    )
  }

  const lastRecord = checked ? answers[answers.length - 1] : null
  const wasCorrect = Boolean(lastRecord?.correct)
  const selectedNumber = typeof selected === 'number' ? selected : null
  const refParsed = parseReference(current.scriptureRef)
  const activeCategoryMeta = current.category ? QUIZ_CATEGORY_BY_ID.get(current.category) : undefined
  const lowTime = timed && timeLeft <= 10

  const assignRight = (value: string) => {
    if (checked || current.format !== 'match' || !current.pairs) return
    const total = current.pairs.length
    const next: Array<string | null> = Array.from({ length: total }, (_, i) => picks[i] ?? null)
    for (let i = 0; i < total; i++) if (next[i] === value) next[i] = null
    let target = activePair
    if (target < 0 || target >= total) target = 0
    next[target] = value
    setPicks(next)
    const emptyIndex = next.findIndex((v) => v === null)
    if (emptyIndex >= 0) setActivePair(emptyIndex)
  }

  const correctAnswerText = (() => {
    if (!checked || wasCorrect) return null
    if (current.format === 'fill-blank') {
      const accepted = current.accepted ?? (typeof current.answer === 'string' ? [current.answer] : [])
      return accepted[0] ?? ''
    }
    return null
  })()

  return (
    <div className="relative min-h-dvh bg-bg">
      {/* Header */}
      <header className="safe-top sticky top-0 z-30 border-b border-line/60 bg-bg/92 backdrop-blur-xl">
        <div className="mx-auto w-full max-w-[520px] px-4 pb-3 pt-3">
          <div className="flex items-center gap-2.5">
            <IconButton name="x" label="Leave quiz" variant="soft" size="md" onClick={() => setLeaveOpen(true)} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">{modeTitle}</p>
              <p className="text-[13px] font-semibold text-ink">
                Question {index + 1} of {questions.length}
              </p>
            </div>
            {timed ? (
              <span
                className={cx(
                  'inline-flex h-9 items-center gap-1.5 rounded-full px-3 font-feature-numeric text-[13px] font-bold',
                  lowTime ? 'animate-pulse-soft bg-rose-soft text-rose' : 'bg-surface2 text-ink2',
                )}
                aria-label={`Time remaining ${formatClock(timeLeft)}`}
              >
                <Icon name="clock" className="h-4 w-4" /> {formatClock(timeLeft)}
              </span>
            ) : (
              <Badge tone="sage" icon="sparkles">
                {answers.filter((a) => a.correct).length} correct
              </Badge>
            )}
          </div>
          <ProgressBar value={((index + (checked ? 1 : 0)) / questions.length) * 100} className="mt-3 h-1.5" />
        </div>
      </header>

      <main className="mx-auto w-full max-w-[520px] px-5 pb-36 pt-5">
        {/* Meta badges */}
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone="neutral">{QUIZ_FORMAT_LABELS[current.format]}</Badge>
          <Badge tone={current.difficulty === 'advanced' ? 'clay' : current.difficulty === 'intermediate' ? 'gold' : 'sage'}>
            {DIFFICULTY_LABELS[current.difficulty]}
          </Badge>
          {activeCategoryMeta && (
            <span className="text-[11.5px] font-medium text-faint">· {activeCategoryMeta.name}</span>
          )}
        </div>

        {/* Prompt */}
        <h1 className="mt-3 font-display text-[25px] font-medium leading-[1.25] tracking-[-0.01em] text-ink text-balance">{current.prompt}</h1>

        {/* Answer area */}
        <div className="mt-5">
          {current.format === 'fill-blank' && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (checked) advance()
                else check()
              }}
            >
              <input
                type="text"
                value={typeof selected === 'string' ? selected : ''}
                onChange={(e) => setSelected(e.target.value)}
                disabled={checked}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                placeholder="Type your answer…"
                aria-label="Your answer"
                className={cx(
                  'w-full rounded-3xl border-2 bg-surface px-5 py-4 text-[19px] font-medium text-ink placeholder:text-faint focus:outline-none',
                  checked
                    ? wasCorrect
                      ? 'border-forest bg-sage-soft/50'
                      : 'border-rose bg-rose-soft/50'
                    : 'border-line-strong focus:border-forest',
                )}
              />
              {!checked && (
                <p className="mt-2 px-1 text-[12px] text-faint">Spelling is forgiving — minor punctuation and capitalisation differences are accepted.</p>
              )}
            </form>
          )}

          {(current.format === 'multiple-choice' ||
            current.format === 'true-false' ||
            current.format === 'scripture-id' ||
            current.format === 'who-said-it' ||
            current.format === 'complete-verse') &&
            current.options && (
              <div className={cx('grid gap-2.5', current.format === 'true-false' ? 'grid-cols-2' : 'grid-cols-1')}>
                {current.options.map((option, i) => {
                  const isSelected = selectedNumber === i
                  const isAnswer = current.answer === i
                  const showCorrect = checked && isAnswer
                  const showWrong = checked && isSelected && !isAnswer
                  const letter = String.fromCharCode(65 + i)
                  return (
                    <button
                      key={i}
                      type="button"
                      disabled={checked}
                      onClick={() => setSelected(i)}
                      className={cx(
                        'tap flex w-full items-center gap-3 rounded-[22px] border-2 px-4 py-3.5 text-left transition-all duration-200',
                        showCorrect
                          ? 'border-forest bg-forest text-forest-ink shadow-[0_10px_24px_-14px_rgba(31,61,50,0.8)]'
                          : showWrong
                            ? 'border-rose bg-rose-soft text-rose'
                            : isSelected
                              ? 'border-forest bg-sage-soft text-ink'
                              : 'border-line bg-surface text-ink hover:border-line-strong hover:bg-surface2',
                        checked && !isAnswer && !isSelected && 'opacity-55',
                      )}
                    >
                      <span
                        className={cx(
                          'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[12px] font-bold',
                          showCorrect
                            ? 'bg-white/20 text-white'
                            : showWrong
                              ? 'bg-rose text-white'
                              : isSelected
                                ? 'bg-forest text-forest-ink'
                                : 'bg-surface2 text-muted',
                        )}
                      >
                        {showCorrect ? <Icon name="check" className="h-4 w-4" strokeWidth={2.6} /> : showWrong ? <Icon name="x" className="h-4 w-4" strokeWidth={2.6} /> : letter}
                      </span>
                      <span className="flex-1 text-[15px] font-medium leading-snug">{option}</span>
                    </button>
                  )
                })}
              </div>
            )}

          {current.format === 'match' && current.pairs && (
            <div className="space-y-4">
              <div className="space-y-2">
                {current.pairs.map((pair, i) => {
                  const chosen = picks[i] ?? null
                  const active = activePair === i && !checked
                  const isRight = checked && chosen === pair.right
                  return (
                    <button
                      key={`${pair.left}-${i}`}
                      type="button"
                      disabled={checked}
                      onClick={() => setActivePair(i)}
                      className={cx(
                        'tap flex w-full items-center gap-3 rounded-[20px] border-2 px-4 py-3 text-left transition-all',
                        checked
                          ? isRight
                            ? 'border-forest bg-sage-soft/60'
                            : 'border-rose bg-rose-soft/50'
                          : active
                            ? 'border-forest bg-surface shadow-card'
                            : 'border-line bg-surface hover:border-line-strong',
                      )}
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface2 text-[11px] font-bold text-muted">{i + 1}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[14.5px] font-medium leading-snug text-ink">{pair.left}</span>
                        <span className={cx('mt-0.5 block text-[12px] font-semibold', chosen ? 'text-forest dark:text-sage' : 'text-faint')}>
                          {chosen ?? 'Tap, then choose a match below'}
                        </span>
                      </span>
                      {checked ? (
                        isRight ? (
                          <Icon name="check-circle" className="h-5 w-5 shrink-0 text-forest dark:text-sage" />
                        ) : (
                          <span className="shrink-0 max-w-[42%] text-right text-[11.5px] font-semibold text-rose">→ {pair.right}</span>
                        )
                      ) : (
                        <Icon name={active ? 'chevron-down' : 'chevron-right'} className="h-4 w-4 shrink-0 text-faint" />
                      )}
                    </button>
                  )
                })}
              </div>

              {!checked && (
                <>
                  <div>
                    <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.12em] text-faint">
                      Matches for item {activePair + 1}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {rightOptions.map((right) => {
                        const usedBy = picks.indexOf(right)
                        const usedByOther = usedBy >= 0 && usedBy !== activePair
                        return (
                          <button
                            key={right}
                            type="button"
                            onClick={() => assignRight(right)}
                            className={cx(
                              'tap rounded-2xl border px-3.5 py-2 text-[13px] font-medium transition-colors',
                              picks[activePair] === right
                                ? 'border-forest bg-forest text-forest-ink'
                                : usedByOther
                                  ? 'border-line bg-surface2 text-faint line-through'
                                  : 'border-line-strong bg-surface text-ink hover:bg-surface2',
                            )}
                          >
                            {right}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                  {picks.some((p) => p !== null) && (
                    <button
                      type="button"
                      onClick={() => {
                        setPicks([])
                        setActivePair(0)
                      }}
                      className="text-[12px] font-semibold text-muted underline decoration-line-strong underline-offset-2"
                    >
                      Reset matches
                    </button>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* Feedback */}
        {checked && lastRecord && (
          <div className="mt-5 animate-fade-up space-y-3">
            <div
              className={cx(
                'flex items-start gap-3 rounded-[24px] border p-4',
                wasCorrect ? 'border-forest/20 bg-sage-soft/70' : 'border-rose/25 bg-rose-soft/60',
              )}
            >
              <span
                className={cx(
                  'flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white',
                  wasCorrect ? 'bg-forest' : 'bg-rose',
                )}
              >
                <Icon name={wasCorrect ? 'check' : 'x'} className="h-[18px] w-[18px]" strokeWidth={2.6} />
              </span>
              <div className="min-w-0 flex-1">
                <p className={cx('font-display text-[19px] font-medium leading-tight', wasCorrect ? 'text-forest dark:text-sage' : 'text-rose')}>
                  {wasCorrect ? 'Correct!' : 'Not quite'}
                </p>
                {!wasCorrect && correctAnswerText && (
                  <p className="mt-1 text-[13px] font-medium text-ink2">
                    Accepted answer: <span className="font-semibold text-ink">{correctAnswerText}</span>
                  </p>
                )}
                {!wasCorrect && !correctAnswerText && (
                  <p className="mt-1 text-[13px] leading-relaxed text-ink2">
                    {current.format === 'match' ? 'Check the correct matches shown above.' : 'See the explanation below and read the verse for yourself.'}
                  </p>
                )}
              </div>
            </div>

            <div className="rounded-[24px] border border-line bg-surface p-4 shadow-card">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">Why this is true</p>
              <p className="mt-2 text-[14.5px] leading-[1.7] text-ink2">{current.explanation}</p>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                <span className="inline-flex items-center gap-1.5 font-display text-[14px] font-medium text-forest dark:text-sage">
                  <Icon name="book" className="h-4 w-4" /> {current.scriptureRef}
                </span>
                {refParsed && (
                  <button
                    type="button"
                    onClick={() => navigate(`/bible/read/${refParsed.bookId}/${refParsed.chapter}${refParsed.verseStart ? `?verse=${refParsed.verseStart}` : ''}`)}
                    className="tap inline-flex items-center gap-1 rounded-full bg-surface2 px-3 py-1.5 text-[12px] font-semibold text-ink2 hover:bg-surface3"
                  >
                    Read in Bible <Icon name="arrow-right" className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Footer action */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line/70 bg-bg/92 px-5 pb-[max(0.9rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-xl">
        <div className="mx-auto w-full max-w-[480px]">
          {!checked ? (
            <Button size="lg" fullWidth icon="check" onClick={check} disabled={!canCheck}>
              Check answer
            </Button>
          ) : (
            <Button size="lg" fullWidth icon={index + 1 >= questions.length ? 'trophy' : 'arrow-right'} onClick={advance}>
              {index + 1 >= questions.length ? 'See my results' : 'Next question'}
            </Button>
          )}
        </div>
      </div>

      {/* Leave confirmation */}
      <Sheet
        open={leaveOpen}
        onClose={() => setLeaveOpen(false)}
        title="Leave this quiz?"
        subtitle="Your answers so far will not be saved. You can start again whenever you like."
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="secondary" onClick={() => setLeaveOpen(false)}>
              Keep going
            </Button>
            <Button
              variant="danger"
              icon="log-out"
              onClick={() => {
                setLeaveOpen(false)
                navigate('/quizzes', { replace: true })
              }}
            >
              Leave quiz
            </Button>
          </div>
        }
      >
        <div className="rounded-2xl bg-surface2 p-4">
          <p className="text-[13.5px] font-semibold text-ink">
            {modeTitle} · {answers.length} of {questions.length} answered
          </p>
          <p className="mt-1 text-[12.5px] text-muted">
            {mode === 'daily'
              ? 'Your daily quiz will still be waiting for you today.'
              : mode === 'weekly'
                ? 'Your weekly challenge can be started again at any time this week.'
                : 'Practice makes the Word familiar — come back soon.'}
          </p>
        </div>
      </Sheet>
    </div>
  )
}
