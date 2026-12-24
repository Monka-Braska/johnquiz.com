import { useMemo, useState } from 'react'
import { useApp } from '@/store/AppStore'
import { buildPath, navigate, useRoute } from '@/lib/router'
import { cx } from '@/lib/utils'
import { attemptPercent, bestAttemptPercent, categoryProgress } from '@/lib/quiz'
import { QUIZ_CATEGORIES, QUIZ_CATEGORY_BY_ID, DIFFICULTY_LABELS } from '@/data/quizzes'
import type { Difficulty, QuizCategoryId } from '@/types'
import { SacredArt } from '@/components/art/SacredArt'
import { Icon, type IconName } from '@/components/ui/Icon'
import { Badge, Button, Card, EmptyState, IconButton, ProgressBar, SegmentedTabs } from '@/components/ui/primitives'

export function QuizCategoryScreen() {
  const app = useApp()
  const route = useRoute()
  const categoryId = route.segments[2] as QuizCategoryId
  const meta = QUIZ_CATEGORY_BY_ID.get(categoryId)
  const [difficulty, setDifficulty] = useState<Difficulty | 'mixed'>('mixed')
  const [count, setCount] = useState(10)

  const categoryQuestions = useMemo(() => app.content.questions.filter((q) => q.category === categoryId), [app.content.questions, categoryId])
  const counts = useMemo(() => {
    const out: Record<Difficulty | 'mixed', number> = { mixed: categoryQuestions.length, beginner: 0, intermediate: 0, advanced: 0 }
    for (const q of categoryQuestions) out[q.difficulty] += 1
    return out
  }, [categoryQuestions])

  const progress = useMemo(() => categoryProgress(app.data.quizAttempts, app.content.questions).find((p) => p.categoryId === categoryId), [app.data.quizAttempts, app.content.questions, categoryId])
  const recentAttempts = useMemo(() => app.data.quizAttempts.filter((a) => a.categoryId === categoryId).slice(0, 5), [app.data.quizAttempts, categoryId])
  const best = useMemo(() => bestAttemptPercent(app.data.quizAttempts, categoryId), [app.data.quizAttempts, categoryId])

  if (!meta) {
    return (
      <div className="min-h-dvh bg-bg px-5">
        <header className="safe-top flex items-center gap-3 py-3.5">
          <IconButton name="arrow-left" label="Go back" variant="surface" onClick={() => navigate('/quizzes')} />
          <h1 className="font-display text-[22px] font-medium text-ink">Category</h1>
        </header>
        <EmptyState icon="help" title="Category not found" message="Choose one of the 14 quiz categories." action={<Button onClick={() => navigate('/quizzes')}>All quizzes</Button>} />
      </div>
    )
  }

  const available = counts[difficulty]
  const effectiveCount = Math.min(count, Math.max(1, available))
  const countOptions = Array.from(new Set([5, 10, 15, 20].filter((n) => n < available).concat(available > 0 ? [available] : []))).slice(0, 5)
  const formatCount = new Set(categoryQuestions.map((q) => q.format)).size

  const start = () => {
    navigate(
      buildPath('/quizzes/play', {
        mode: 'category',
        category: categoryId,
        difficulty: difficulty === 'mixed' ? undefined : difficulty,
        count: effectiveCount,
      }),
    )
  }

  return (
    <div className="min-h-dvh bg-bg pb-10">
      {/* Hero */}
      <section className="relative">
        <div className="relative h-[240px] w-full">
          <SacredArt variant={meta.art} className="absolute inset-0 h-full w-full" />
          <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-transparent to-[#0f211b]/92" />
          <div className="safe-top absolute inset-x-0 top-0 flex items-center justify-between px-5 pt-3.5 text-white">
            <IconButton name="arrow-left" label="Go back" variant="glass" onClick={() => navigate('/quizzes')} />
            <span className="rounded-full border border-white/25 bg-black/25 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-white/85 backdrop-blur-md">
              {categoryQuestions.length} questions · {formatCount} formats
            </span>
          </div>
          <div className="absolute inset-x-0 bottom-0 px-5 pb-5 text-white">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/25 bg-white/15 backdrop-blur-md">
              <Icon name={meta.icon as IconName} className="h-5 w-5" />
            </span>
            <h1 className="mt-2.5 font-display text-[30px] font-medium leading-[1.08] tracking-[-0.02em]">{meta.name}</h1>
            <p className="mt-1 max-w-[320px] text-[13px] leading-relaxed text-white/80">{meta.description}</p>
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-[520px] space-y-5 px-5 pt-5">
        {/* Personal progress */}
        <section className="grid grid-cols-3 gap-2.5">
          <div className="rounded-2xl border border-line bg-surface p-3 text-center shadow-card">
            <p className="font-display text-[22px] font-medium leading-none text-ink">{best}%</p>
            <p className="mt-1 text-[11px] text-muted">Best score</p>
          </div>
          <div className="rounded-2xl border border-line bg-surface p-3 text-center shadow-card">
            <p className="font-display text-[22px] font-medium leading-none text-ink">{progress ? `${progress.accuracy}%` : '—'}</p>
            <p className="mt-1 text-[11px] text-muted">Accuracy</p>
          </div>
          <div className="rounded-2xl border border-line bg-surface p-3 text-center shadow-card">
            <p className="font-display text-[22px] font-medium leading-none text-ink">{recentAttempts.length}</p>
            <p className="mt-1 text-[11px] text-muted">Attempts</p>
          </div>
        </section>

        {progress && (
          <Card className="p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[13px] font-semibold text-ink">Your accuracy in {meta.name}</p>
              <Badge tone="sage">{progress.correct}/{progress.attempted} correct</Badge>
            </div>
            <ProgressBar value={progress.accuracy} className="mt-2.5" tone="sage" />
          </Card>
        )}

        {/* Practice setup */}
        <section className="rounded-[26px] border border-line bg-surface p-4 shadow-card">
          <h2 className="font-display text-[21px] font-medium leading-tight text-ink">Start a quiz</h2>
          <p className="mt-0.5 text-[12.5px] text-muted">Every question includes an explanation and Scripture reference.</p>

          <div className="mt-4">
            <p className="mb-2 text-[12px] font-semibold text-ink2">Difficulty</p>
            <SegmentedTabs<Difficulty | 'mixed'>
              size="sm"
              value={difficulty}
              onChange={(next) => {
                setDifficulty(next)
                setCount(Math.min(10, Math.max(1, counts[next])))
              }}
              options={[
                { value: 'mixed', label: 'Mixed', count: counts.mixed },
                { value: 'beginner', label: DIFFICULTY_LABELS.beginner, count: counts.beginner },
                { value: 'intermediate', label: DIFFICULTY_LABELS.intermediate, count: counts.intermediate },
                { value: 'advanced', label: DIFFICULTY_LABELS.advanced, count: counts.advanced },
              ]}
            />
          </div>

          {available === 0 ? (
            <div className="mt-4 rounded-2xl bg-surface2 px-4 py-3.5 text-[13px] text-muted">
              No {difficulty === 'mixed' ? '' : DIFFICULTY_LABELS[difficulty].toLowerCase() + ' '}questions in this category yet. Try another difficulty or mixed.
            </div>
          ) : (
            <>
              <div className="mt-4">
                <p className="mb-2 text-[12px] font-semibold text-ink2">Number of questions</p>
                <div className="flex flex-wrap gap-2">
                  {countOptions.map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setCount(n)}
                      className={cx(
                        'tap h-9 rounded-full px-4 text-[13px] font-semibold transition-colors',
                        effectiveCount === n ? 'bg-forest text-forest-ink' : 'bg-surface2 text-ink2 hover:bg-surface3',
                      )}
                    >
                      {n === available ? `All ${n}` : n}
                    </button>
                  ))}
                </div>
              </div>

              <Button size="lg" fullWidth className="mt-5" icon="play" onClick={start}>
                Start {effectiveCount} question{effectiveCount === 1 ? '' : 's'} · {difficulty === 'mixed' ? 'Mixed' : DIFFICULTY_LABELS[difficulty]}
              </Button>
              <p className="mt-2 text-center text-[11.5px] text-faint">Untimed · explanations shown after each answer</p>
            </>
          )}
        </section>

        {/* Other categories */}
        <section>
          <h2 className="mb-2.5 font-display text-[19px] font-medium text-ink">More categories</h2>
          <div className="no-scrollbar -mx-5 flex gap-2.5 overflow-x-auto px-5 pb-1">
            {QUIZ_CATEGORIES.filter((c) => c.id !== categoryId).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => navigate(`/quizzes/category/${cat.id}`)}
                className="tap flex w-[120px] shrink-0 flex-col items-start gap-2 rounded-[20px] border border-line bg-surface p-3 text-left shadow-card active:scale-[0.97]"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-surface2 text-ink2">
                  <Icon name={cat.icon as IconName} className="h-4 w-4" />
                </span>
                <span className="text-[12.5px] font-semibold leading-tight text-ink">{cat.name}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Recent attempts */}
        {recentAttempts.length > 0 && (
          <section>
            <h2 className="mb-2.5 font-display text-[19px] font-medium text-ink">Your recent attempts</h2>
            <div className="space-y-2.5">
              {recentAttempts.map((a) => (
                <Card key={a.id} className="flex items-center gap-3 p-3.5" onClick={() => navigate(`/quizzes/result/${a.id}`)}>
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sage-soft font-display text-[13px] font-semibold text-forest dark:text-ink">
                    {attemptPercent(a)}%
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13.5px] font-semibold text-ink">
                      {a.score}/{a.total} correct · {a.points} pts
                    </p>
                    <p className="text-[11.5px] text-muted">{new Date(a.finishedAt).toLocaleDateString()} · {a.difficulty === 'mixed' ? 'Mixed difficulty' : DIFFICULTY_LABELS[a.difficulty]}</p>
                  </div>
                  <Icon name="chevron-right" className="h-4 w-4 shrink-0 text-faint" />
                </Card>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  )
}
