import { useMemo } from 'react'
import { useApp } from '@/store/AppStore'
import { buildPath, navigate, useRoute } from '@/lib/router'
import { cx, pad2 } from '@/lib/utils'
import { formatLongDate, formatMediumDate } from '@/lib/dates'
import { parseReference } from '@/lib/bible'
import { shareContent } from '@/lib/share'
import { DIFFICULTY_LABELS, QUIZ_CATEGORY_BY_ID, QUIZ_FORMAT_LABELS } from '@/data/quizzes'
import { attemptPercent, performanceMessage } from '@/lib/quiz'
import type { QuizAnswerRecord, QuizAttempt, QuizMode, QuizQuestion } from '@/types'
import { Icon } from '@/components/ui/Icon'
import { Badge, Button, Card, EmptyState, IconButton, ProgressRing } from '@/components/ui/primitives'

const MODE_LABEL: Record<QuizMode, string> = {
  daily: 'Daily Quiz',
  weekly: 'Weekly Challenge',
  category: 'Category Quiz',
  practice: 'Practice Quiz',
}

function describeGiven(question: QuizQuestion, given: QuizAnswerRecord['given']): string {
  if (question.format === 'fill-blank') return typeof given === 'string' && given.trim() ? given : 'No answer'
  if (question.format === 'match') {
    if (!Array.isArray(given) || !question.pairs) return 'No answer'
    return question.pairs.map((p, i) => `${p.left} → ${given[i] || '—'}`).join(' · ')
  }
  if (typeof given === 'number' && question.options && given >= 0 && given < question.options.length) return question.options[given]
  return 'No answer'
}

function describeCorrect(question: QuizQuestion): string {
  if (question.format === 'fill-blank') {
    const accepted = question.accepted ?? (typeof question.answer === 'string' ? [question.answer] : [])
    return accepted.slice(0, 3).join(' / ')
  }
  if (question.format === 'match') return (question.pairs ?? []).map((p) => `${p.left} → ${p.right}`).join(' · ')
  if (typeof question.answer === 'number' && question.options) return question.options[question.answer] ?? ''
  return ''
}

function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds))
  if (s < 60) return `${s}s`
  return `${Math.floor(s / 60)}m ${pad2(s % 60)}s`
}

export function QuizResultScreen() {
  const app = useApp()
  const route = useRoute()
  const attemptId = route.segments[2] ?? ''
  const attempt = app.data.quizAttempts.find((a) => a.id === attemptId)

  const questionById = useMemo(() => new Map(app.content.questions.map((q) => [q.id, q])), [app.content.questions])

  if (!attempt) {
    return (
      <div className="min-h-dvh bg-bg px-5">
        <header className="safe-top flex items-center gap-3 py-3.5">
          <IconButton name="arrow-left" label="Go back" variant="surface" onClick={() => navigate('/quizzes')} />
          <h1 className="font-display text-[22px] font-medium text-ink">Quiz result</h1>
        </header>
        <EmptyState
          icon="help"
          title="Result not found"
          message="This quiz attempt could not be found on this device. It may have been cleared with your progress."
          action={<Button onClick={() => navigate('/quizzes')}>Back to quizzes</Button>}
        />
      </div>
    )
  }

  const percent = attemptPercent(attempt)
  const message = performanceMessage(percent)
  const answerByQuestion = new Map(attempt.answers.map((a) => [a.questionId, a]))
  const categoryName = attempt.categoryId === 'mixed' ? 'Mixed categories' : QUIZ_CATEGORY_BY_ID.get(attempt.categoryId)?.name ?? attempt.categoryId
  const wrongCount = attempt.total - attempt.score

  const share = async () => {
    const text = `I scored ${attempt.score}/${attempt.total} (${percent}%) on the ${MODE_LABEL[attempt.mode]} in Girma and earned ${attempt.points} points. “Study to shew thyself approved unto God.” — 2 Timothy 2:15`
    const result = await shareContent(`${MODE_LABEL[attempt.mode]} result`, text)
    app.pushToast({
      message: result === 'copied' ? 'Result copied to clipboard' : result === 'shared' ? 'Result shared' : 'Sharing is not available',
      tone: result === 'failed' ? 'error' : 'success',
      icon: 'share',
    })
  }

  const retry = () => {
    if (attempt.mode === 'category' && attempt.categoryId !== 'mixed') {
      navigate(
        buildPath('/quizzes/play', {
          mode: 'category',
          category: attempt.categoryId,
          difficulty: attempt.difficulty === 'mixed' ? undefined : attempt.difficulty,
          count: attempt.total,
          timed: attempt.timed ? '1' : undefined,
        }),
      )
    } else {
      navigate(
        buildPath('/quizzes/play', {
          mode: 'practice',
          difficulty: attempt.difficulty === 'mixed' ? undefined : attempt.difficulty,
          count: attempt.total,
          timed: attempt.timed ? '1' : undefined,
        }),
      )
    }
  }

  return (
    <div className="min-h-dvh bg-bg pb-10">
      <header className="safe-top sticky top-0 z-30 border-b border-line/60 bg-bg/90 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-[520px] items-center gap-3 px-4 py-3">
          <IconButton name="x" label="Close result" variant="surface" onClick={() => navigate('/quizzes')} />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">{MODE_LABEL[attempt.mode]}</p>
            <h1 className="truncate font-display text-[20px] font-medium leading-tight text-ink">Your results</h1>
          </div>
          <IconButton name="share" label="Share result" variant="soft" onClick={share} />
        </div>
      </header>

      <main className="mx-auto w-full max-w-[520px] space-y-5 px-5 pt-5">
        {/* Score card */}
        <section className="relative overflow-hidden rounded-[30px] bg-forest p-6 text-forest-ink shadow-float">
          <div className="absolute -right-12 -top-12 h-44 w-44 rounded-full bg-white/5" aria-hidden="true" />
          <div className="absolute -bottom-16 -left-10 h-44 w-44 rounded-full bg-white/5" aria-hidden="true" />
          <div className="relative flex flex-col items-center text-center">
            <div className="flex items-center gap-2">
              <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-white/80">
                {MODE_LABEL[attempt.mode]}
              </span>
              {attempt.timed && (
                <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-white/80">
                  <Icon name="clock" className="h-3 w-3" /> Timed
                </span>
              )}
            </div>
            <ProgressRing value={percent} size={132} stroke={10} className="mt-4 text-[#F3E7CF]">
              <span className="font-display text-[38px] font-medium leading-none text-white">{percent}%</span>
              <span className="mt-1 text-[12px] font-medium text-white/65">
                {attempt.score} / {attempt.total}
              </span>
            </ProgressRing>
            <h2 className="mt-4 font-display text-[26px] font-medium leading-tight text-white">{message.title}</h2>
            <p className="mt-1.5 max-w-[320px] text-[13.5px] leading-relaxed text-white/75">{message.message}</p>
          </div>
          <div className="relative mt-5 grid grid-cols-3 gap-2">
            <div className="rounded-2xl bg-white/10 px-2 py-2.5 text-center">
              <p className="font-display text-[21px] font-medium leading-none text-white">{attempt.points}</p>
              <p className="mt-1 text-[10.5px] font-medium uppercase tracking-wide text-white/60">Points</p>
            </div>
            <div className="rounded-2xl bg-white/10 px-2 py-2.5 text-center">
              <p className="font-display text-[21px] font-medium leading-none text-white">{attempt.score}</p>
              <p className="mt-1 text-[10.5px] font-medium uppercase tracking-wide text-white/60">Correct</p>
            </div>
            <div className="rounded-2xl bg-white/10 px-2 py-2.5 text-center">
              <p className="font-display text-[21px] font-medium leading-none text-white">{formatDuration(attempt.durationSec)}</p>
              <p className="mt-1 text-[10.5px] font-medium uppercase tracking-wide text-white/60">Time</p>
            </div>
          </div>
        </section>

        {/* Details */}
        <Card className="p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="sage">{categoryName}</Badge>
            <Badge tone="neutral">{attempt.difficulty === 'mixed' ? 'Mixed difficulty' : DIFFICULTY_LABELS[attempt.difficulty]}</Badge>
            <Badge tone={wrongCount === 0 ? 'gold' : 'outline'}>{wrongCount === 0 ? 'Perfect score' : `${wrongCount} to review`}</Badge>
          </div>
          <p className="mt-2.5 text-[12.5px] text-muted">
            Completed {formatMediumDate(new Date(attempt.finishedAt))}
            {attempt.mode === 'daily' ? ` · ${formatLongDate(attempt.dateKey)}` : ''}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" icon="rotate" onClick={retry}>
              {attempt.mode === 'daily' || attempt.mode === 'weekly' ? 'Practice more like this' : 'Try again'}
            </Button>
            <Button size="sm" variant="secondary" icon="help" onClick={() => navigate('/quizzes')}>
              All quizzes
            </Button>
            {attempt.mode === 'category' && attempt.categoryId !== 'mixed' && (
              <Button size="sm" variant="secondary" icon="library" onClick={() => navigate(`/quizzes/category/${attempt.categoryId}`)}>
                Category page
              </Button>
            )}
          </div>
        </Card>

        {/* Review */}
        <section>
          <div className="mb-3 flex items-end justify-between">
            <div>
              <h2 className="font-display text-[22px] font-medium leading-tight text-ink">Review every question</h2>
              <p className="text-[12.5px] text-muted">Explanations and Scripture references for each answer</p>
            </div>
          </div>
          <div className="space-y-3">
            {attempt.questionIds.map((qid, i) => {
              const q = questionById.get(qid)
              const record = answerByQuestion.get(qid)
              const correct = Boolean(record?.correct)
              if (!q) {
                return (
                  <Card key={qid} className="p-4">
                    <p className="text-[13px] text-muted">Question {i + 1} is no longer in the question bank, so its review is unavailable.</p>
                  </Card>
                )
              }
              const refParsed = parseReference(q.scriptureRef)
              const userText = record ? describeGiven(q, record.given) : 'No answer'
              const correctText = describeCorrect(q)
              return (
                <Card key={qid} className="p-4">
                  <div className="flex items-start gap-3">
                    <span
                      className={cx(
                        'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white',
                        correct ? 'bg-forest' : 'bg-rose',
                      )}
                    >
                      <Icon name={correct ? 'check' : 'x'} className="h-3.5 w-3.5" strokeWidth={2.6} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-faint">Q{i + 1}</span>
                        <span className="text-[10.5px] font-medium text-faint">· {QUIZ_FORMAT_LABELS[q.format]}</span>
                        <span className="text-[10.5px] font-medium text-faint">· {DIFFICULTY_LABELS[q.difficulty]}</span>
                      </div>
                      <p className="mt-1 font-display text-[17px] font-medium leading-snug text-ink">{q.prompt}</p>
                    </div>
                  </div>

                  <div className="mt-3 space-y-2">
                    <div
                      className={cx(
                        'rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed',
                        correct ? 'bg-sage-soft/70 text-ink' : 'bg-rose-soft/60 text-ink',
                      )}
                    >
                      <span className="block text-[10.5px] font-bold uppercase tracking-[0.1em] text-faint">Your answer</span>
                      <span className="mt-0.5 block font-medium">{userText}</span>
                    </div>
                    {!correct && correctText && (
                      <div className="rounded-2xl bg-sage-soft/70 px-3.5 py-2.5 text-[13px] leading-relaxed text-ink">
                        <span className="block text-[10.5px] font-bold uppercase tracking-[0.1em] text-faint">Correct answer</span>
                        <span className="mt-0.5 block font-medium">{correctText}</span>
                      </div>
                    )}
                    <div className="rounded-2xl bg-surface2 px-3.5 py-3">
                      <span className="block text-[10.5px] font-bold uppercase tracking-[0.1em] text-faint">Explanation</span>
                      <p className="mt-1 text-[13.5px] leading-[1.7] text-ink2">{q.explanation}</p>
                      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-line pt-2.5">
                        <span className="inline-flex items-center gap-1.5 font-display text-[13px] font-medium text-forest dark:text-sage">
                          <Icon name="book" className="h-3.5 w-3.5" /> {q.scriptureRef}
                        </span>
                        {refParsed && (
                          <button
                            type="button"
                            onClick={() => navigate(`/bible/read/${refParsed.bookId}/${refParsed.chapter}${refParsed.verseStart ? `?verse=${refParsed.verseStart}` : ''}`)}
                            className="tap inline-flex items-center gap-1 text-[12px] font-semibold text-forest dark:text-sage"
                          >
                            Read <Icon name="chevron-right" className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </Card>
              )
            })}
          </div>
        </section>

        <div className="flex flex-col gap-2.5 pb-2">
          <Button size="lg" fullWidth icon="help" onClick={() => navigate('/quizzes')}>
            Back to quizzes
          </Button>
          <Button variant="secondary" size="lg" fullWidth icon="clock" onClick={() => navigate('/quizzes/history')}>
            Quiz history
          </Button>
        </div>
      </main>
    </div>
  )
}

export function summarizeAttempt(attempt: QuizAttempt): string {
  return `${attempt.score}/${attempt.total} (${attemptPercent(attempt)}%)`
}
