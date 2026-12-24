import { useMemo, useState } from 'react'
import { useApp } from '@/store/AppStore'
import { navigate } from '@/lib/router'
import { cx } from '@/lib/utils'
import { formatMediumDate } from '@/lib/dates'
import { computeGrowthStats, quizDates, currentStreak, bestStreak } from '@/lib/growth'
import { attemptPercent, categoryProgress } from '@/lib/quiz'
import { DIFFICULTY_LABELS, QUIZ_CATEGORIES, QUIZ_CATEGORY_BY_ID } from '@/data/quizzes'
import type { QuizMode } from '@/types'
import { Icon } from '@/components/ui/Icon'
import { Badge, Button, Card, EmptyState, IconButton, ProgressBar, SegmentedTabs } from '@/components/ui/primitives'

const MODE_LABEL: Record<QuizMode, string> = {
  daily: 'Daily quiz',
  weekly: 'Weekly challenge',
  category: 'Category',
  practice: 'Practice',
}

type ModeFilter = 'all' | QuizMode

export function QuizHistoryScreen() {
  const app = useApp()
  const { data, content, todayKey } = app
  const [filter, setFilter] = useState<ModeFilter>('all')
  const attempts = useMemo(() => [...data.quizAttempts].sort((a, b) => b.finishedAt.localeCompare(a.finishedAt)), [data.quizAttempts])
  const filtered = filter === 'all' ? attempts : attempts.filter((a) => a.mode === filter)
  const stats = useMemo(() => computeGrowthStats(data, todayKey), [data, todayKey])
  const categoryRows = useMemo(() => categoryProgress(attempts, content.questions), [attempts, content.questions])
  const maxAccuracy = 100
  const best = useMemo(() => attempts.reduce((m, a) => Math.max(m, attemptPercent(a)), 0), [attempts])
  const totalQuestions = attempts.reduce((s, a) => s + a.total, 0)
  const totalCorrect = attempts.reduce((s, a) => s + a.score, 0)
  const quizStreakBest = currentStreak(quizDates(data.activity), todayKey)
  const bestQuizStreak = bestStreak(quizDates(data.activity))

  return (
    <div className="min-h-dvh bg-bg pb-10">
      <header className="safe-top sticky top-0 z-30 border-b border-line/60 bg-bg/90 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-[520px] items-center gap-3 px-4 py-3">
          <IconButton name="arrow-left" label="Back to quizzes" variant="surface" onClick={() => navigate('/quizzes')} />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">Your learning</p>
            <h1 className="truncate font-display text-[20px] font-medium leading-tight text-ink">Quiz History</h1>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[520px] space-y-5 px-5 pt-5">
        {attempts.length === 0 ? (
          <EmptyState
            icon="graduation"
            title="No quizzes yet"
            message="Every quiz you complete will be recorded here with your score, answers and explanations so you can keep learning."
            action={<Button onClick={() => navigate('/quizzes')}>Take your first quiz</Button>}
          />
        ) : (
          <>
            {/* Summary */}
            <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <StatTile icon="help" value={String(attempts.length)} label="Quizzes taken" />
              <StatTile icon="sparkles" value={String(stats.totalPoints)} label="Total points" />
              <StatTile icon="target" value={`${totalQuestions ? Math.round((totalCorrect / totalQuestions) * 100) : 0}%`} label="Overall accuracy" />
              <StatTile icon="trophy" value={`${best}%`} label="Best score" />
            </section>

            <Card className="flex items-center gap-4 p-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-clay-soft text-clay">
                <Icon name="flame" className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-semibold text-ink">
                  {quizStreakBest > 0 ? `${quizStreakBest}-day quiz streak` : 'Start a quiz streak today'}
                </p>
                <p className="text-[12px] text-muted">
                  Best streak: {Math.max(bestQuizStreak, stats.quizStreak)} day{Math.max(bestQuizStreak, stats.quizStreak) === 1 ? '' : 's'} · {totalCorrect} of {totalQuestions} questions answered correctly
                </p>
              </div>
            </Card>

            {/* Category accuracy */}
            {categoryRows.length > 0 && (
              <section>
                <h2 className="font-display text-[21px] font-medium leading-tight text-ink">Accuracy by category</h2>
                <p className="mb-3 text-[12.5px] text-muted">Where you are strong and where to grow</p>
                <Card className="space-y-3 p-4">
                  {QUIZ_CATEGORIES.map((cat) => {
                    const row = categoryRows.find((r) => r.categoryId === cat.id)
                    if (!row) return null
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => navigate(`/quizzes/category/${cat.id}`)}
                        className="tap block w-full text-left"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-[13px] font-medium text-ink">{cat.name}</span>
                          <span className="shrink-0 text-[11.5px] font-semibold text-muted">
                            {row.correct}/{row.attempted} · {row.accuracy}%
                          </span>
                        </div>
                        <ProgressBar value={(row.accuracy / maxAccuracy) * 100} className="mt-1.5 h-1.5" tone={row.accuracy >= 80 ? 'forest' : row.accuracy >= 50 ? 'gold' : 'clay'} />
                      </button>
                    )
                  })}
                </Card>
              </section>
            )}

            {/* Attempts */}
            <section>
              <div className="mb-2.5 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="font-display text-[21px] font-medium leading-tight text-ink">All attempts</h2>
                  <p className="text-[12.5px] text-muted">Tap an attempt to review answers and explanations</p>
                </div>
              </div>
              <SegmentedTabs<ModeFilter>
                size="sm"
                scrollable
                className="mb-3"
                value={filter}
                onChange={setFilter}
                options={[
                  { value: 'all', label: 'All', count: attempts.length },
                  { value: 'daily', label: 'Daily' },
                  { value: 'weekly', label: 'Weekly' },
                  { value: 'category', label: 'Category' },
                  { value: 'practice', label: 'Practice' },
                ]}
              />
              <div className="space-y-2.5">
                {filtered.map((a) => {
                  const pct = attemptPercent(a)
                  const catName = a.categoryId === 'mixed' ? 'Mixed categories' : QUIZ_CATEGORY_BY_ID.get(a.categoryId)?.name ?? a.categoryId
                  return (
                    <Card key={a.id} className="p-4" onClick={() => navigate(`/quizzes/result/${a.id}`)}>
                      <div className="flex items-start gap-3.5">
                        <div
                          className={cx(
                            'flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-2xl font-display text-[15px] font-semibold leading-none',
                            pct >= 80 ? 'bg-sage-soft text-forest dark:text-sage' : pct >= 50 ? 'bg-gold-soft text-gold' : 'bg-rose-soft text-rose',
                          )}
                        >
                          {pct}%
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[13.5px] font-semibold text-ink">{MODE_LABEL[a.mode]}</span>
                            {a.mode === 'category' && <Badge tone="neutral">{catName}</Badge>}
                            {a.mode === 'daily' && <Badge tone="gold">Daily</Badge>}
                            {a.mode === 'weekly' && <Badge tone="clay">Weekly</Badge>}
                            {a.timed && <Badge tone="outline">Timed</Badge>}
                          </div>
                          <p className="mt-1 text-[12.5px] text-muted">
                            {a.score}/{a.total} correct · {a.points} points · {formatMediumDate(new Date(a.finishedAt))}
                          </p>
                          <p className="mt-0.5 text-[11.5px] text-faint">
                            {a.difficulty === 'mixed' ? 'Mixed difficulty' : DIFFICULTY_LABELS[a.difficulty]} · {Math.max(1, Math.round(a.durationSec / 60))} min
                          </p>
                        </div>
                        <Icon name="chevron-right" className="mt-1 h-4 w-4 shrink-0 text-faint" />
                      </div>
                    </Card>
                  )
                })}
                {filtered.length === 0 && (
                  <p className="rounded-2xl border border-dashed border-line-strong px-4 py-5 text-center text-[13px] text-muted">
                    No {MODE_LABEL[filter as QuizMode].toLowerCase()} attempts yet.
                  </p>
                )}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  )
}

function StatTile({ icon, value, label }: { icon: 'help' | 'sparkles' | 'target' | 'trophy'; value: string; label: string }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-3 text-center shadow-card">
      <Icon name={icon} className="mx-auto h-4 w-4 text-forest dark:text-sage" />
      <p className="mt-1 font-display text-[20px] font-medium leading-none text-ink">{value}</p>
      <p className="mt-1 text-[10.5px] font-medium uppercase tracking-wide text-faint">{label}</p>
    </div>
  )
}
