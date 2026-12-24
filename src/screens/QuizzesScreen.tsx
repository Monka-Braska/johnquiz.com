import { useMemo, useState } from 'react'
import { useApp } from '@/store/AppStore'
import { buildPath, navigate } from '@/lib/router'
import { cx } from '@/lib/utils'
import { weekKey } from '@/lib/dates'
import { computeGrowthStats } from '@/lib/growth'
import { DAILY_QUIZ_SIZE, WEEKLY_QUIZ_SIZE, attemptPercent, categoryProgress, pickDailyQuiz, pickWeeklyQuiz } from '@/lib/quiz'
import { QUIZ_CATEGORIES } from '@/data/quizzes'
import type { Difficulty } from '@/types'
import { Icon, type IconName } from '@/components/ui/Icon'
import { Badge, Button, Card, ProgressBar, SectionHeader, SegmentedTabs } from '@/components/ui/primitives'

const TONE_STYLES: Record<string, string> = {
  forest: 'bg-sage-soft text-forest dark:text-ink',
  clay: 'bg-clay-soft text-clay',
  gold: 'bg-gold-soft text-gold',
  olive: 'bg-sage-soft text-olive dark:text-sage',
  ink: 'bg-surface2 text-ink2',
}

const PRACTICE_COUNTS = [5, 10, 15, 20]

export function QuizzesScreen() {
  const app = useApp()
  const { data, todayKey, content } = app
  const stats = useMemo(() => computeGrowthStats(data, todayKey), [data, todayKey])
  const todayWeek = weekKey(new Date())

  const dailyQuestions = useMemo(() => pickDailyQuiz(content.questions, todayKey), [content.questions, todayKey])
  const weeklyQuestions = useMemo(() => pickWeeklyQuiz(content.questions, todayWeek), [content.questions, todayWeek])
  const dailyAttempt = data.dailyQuiz[todayKey] ? data.quizAttempts.find((a) => a.id === data.dailyQuiz[todayKey]) : undefined
  const weeklyAttempt = data.weeklyChallenge[todayWeek] ? data.quizAttempts.find((a) => a.id === data.weeklyChallenge[todayWeek]) : undefined

  const progressByCategory = useMemo(() => new Map(categoryProgress(data.quizAttempts, content.questions).map((p) => [p.categoryId, p])), [data.quizAttempts, content.questions])
  const questionCountByCategory = useMemo(() => {
    const map = new Map<string, number>()
    for (const q of content.questions) map.set(q.category, (map.get(q.category) ?? 0) + 1)
    return map
  }, [content.questions])

  const [practiceDifficulty, setPracticeDifficulty] = useState<Difficulty | 'mixed'>('mixed')
  const [practiceCount, setPracticeCount] = useState(10)
  const [practiceTimed, setPracticeTimed] = useState(false)

  const startPractice = () => {
    navigate(
      buildPath('/quizzes/play', {
        mode: 'practice',
        difficulty: practiceDifficulty === 'mixed' ? undefined : practiceDifficulty,
        count: practiceCount,
        timed: practiceTimed ? '1' : undefined,
      }),
    )
  }

  return (
    <div className="pb-nav">
      <header className="safe-top px-5 pb-2 pt-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-faint">Learn the Word</p>
            <h1 className="mt-1 font-display text-[30px] font-medium leading-tight tracking-[-0.02em] text-ink">Bible Quizzes</h1>
          </div>
          <button
            type="button"
            onClick={() => navigate('/quizzes/history')}
            className="tap mt-1 inline-flex h-10 items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-[12.5px] font-semibold text-ink2 shadow-card"
          >
            <Icon name="clock" className="h-4 w-4" /> History
          </button>
        </div>

        <div className="mt-4 grid grid-cols-4 gap-2">
          <MiniStat label="Points" value={String(stats.totalPoints)} icon="sparkles" />
          <MiniStat label="Accuracy" value={`${stats.quizAccuracy}%`} icon="target" />
          <MiniStat label="Quizzes" value={String(stats.quizzesAttempted)} icon="graduation" />
          <MiniStat label="Streak" value={`${stats.quizStreak}d`} icon="flame" />
        </div>
      </header>

      <main className="space-y-6 px-5 pt-4">
        {/* Daily + weekly */}
        <section className="grid gap-3">
          <div className="relative overflow-hidden rounded-[28px] bg-forest p-5 text-forest-ink shadow-card">
            <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full bg-white/5" aria-hidden="true" />
            <div className="absolute -bottom-12 -left-8 h-32 w-32 rounded-full bg-white/5" aria-hidden="true" />
            <div className="relative flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10">
                <Icon name="sunrise" className="h-6 w-6" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/60">Daily quiz · {dailyQuestions.length || DAILY_QUIZ_SIZE} questions</p>
                <p className="mt-0.5 font-display text-[22px] font-medium leading-tight">{dailyAttempt ? 'Today’s quiz is complete' : 'Today’s Bible Quiz'}</p>
                <p className="mt-1 text-[13px] leading-relaxed text-white/75">
                  {dailyAttempt
                    ? `You scored ${dailyAttempt.score}/${dailyAttempt.total} (${attemptPercent(dailyAttempt)}%) and earned ${dailyAttempt.points} points.`
                    : 'A fresh mix of questions across the whole Bible, chosen for today. New every day.'}
                </p>
                <button
                  type="button"
                  onClick={() => navigate(dailyAttempt ? `/quizzes/result/${dailyAttempt.id}` : '/quizzes/play?mode=daily')}
                  className="tap mt-3.5 inline-flex h-10 items-center gap-2 rounded-full bg-[#F3E7CF] px-4 text-[13px] font-bold text-forest active:scale-[0.98]"
                >
                  {dailyAttempt ? 'Review answers' : 'Start daily quiz'}
                  <Icon name="arrow-right" className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          <Card className="p-4">
            <div className="flex items-start gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gold-soft text-gold">
                <Icon name="award" className="h-6 w-6" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-faint">Weekly challenge · {weeklyQuestions.length || WEEKLY_QUIZ_SIZE} questions</p>
                  {weeklyAttempt && <Badge tone="gold">Done</Badge>}
                </div>
                <p className="mt-0.5 font-display text-[20px] font-medium leading-tight text-ink">Go deeper this week</p>
                <p className="mt-1 text-[13px] leading-relaxed text-muted">
                  {weeklyAttempt
                    ? `Completed — ${weeklyAttempt.score}/${weeklyAttempt.total} correct and ${weeklyAttempt.points} points.`
                    : 'Twelve stretching questions from intermediate and advanced levels. One challenge each week.'}
                </p>
                <Button
                  className="mt-3"
                  size="sm"
                  variant={weeklyAttempt ? 'secondary' : 'gold'}
                  icon={weeklyAttempt ? 'eye' : 'play'}
                  onClick={() => navigate(weeklyAttempt ? `/quizzes/result/${weeklyAttempt.id}` : '/quizzes/play?mode=weekly')}
                >
                  {weeklyAttempt ? 'Review challenge' : 'Accept the challenge'}
                </Button>
              </div>
            </div>
          </Card>
        </section>

        {/* Categories */}
        <section>
          <SectionHeader title="Explore by category" subtitle="14 topics · 7 question formats" />
          <div className="grid grid-cols-2 gap-2.5">
            {QUIZ_CATEGORIES.map((cat) => {
              const progress = progressByCategory.get(cat.id)
              const count = questionCountByCategory.get(cat.id) ?? 0
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => navigate(`/quizzes/category/${cat.id}`)}
                  className="tap flex flex-col items-start rounded-[22px] border border-line bg-surface p-3.5 text-left shadow-card transition-transform active:scale-[0.97]"
                >
                  <span className={cx('flex h-10 w-10 items-center justify-center rounded-2xl', TONE_STYLES[cat.tone])}>
                    <Icon name={cat.icon as IconName} className="h-5 w-5" />
                  </span>
                  <span className="mt-2.5 block text-[14px] font-semibold leading-tight text-ink">{cat.name}</span>
                  <span className="mt-1 line-clamp-2 block min-h-[2.2em] text-[11.5px] leading-snug text-muted">{cat.description}</span>
                  <span className="mt-2 flex w-full items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-faint">{count} questions</span>
                    {progress ? (
                      <span className="text-[11px] font-bold text-forest dark:text-sage">{progress.accuracy}%</span>
                    ) : (
                      <span className="text-[11px] font-medium text-faint">New</span>
                    )}
                  </span>
                  {progress && (
                    <span className="mt-1.5 block w-full">
                      <ProgressBar value={progress.accuracy} className="h-1.5" tone="sage" />
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </section>

        {/* Quick practice */}
        <section>
          <SectionHeader title="Quick practice" subtitle="Set your own difficulty, length and timer" />
          <Card className="space-y-4 p-4">
            <div>
              <p className="mb-2 text-[12px] font-semibold text-ink2">Difficulty</p>
              <SegmentedTabs<Difficulty | 'mixed'>
                size="sm"
                value={practiceDifficulty}
                onChange={setPracticeDifficulty}
                options={[
                  { value: 'mixed', label: 'Mixed' },
                  { value: 'beginner', label: 'Beginner' },
                  { value: 'intermediate', label: 'Intermediate' },
                  { value: 'advanced', label: 'Advanced' },
                ]}
              />
            </div>
            <div>
              <p className="mb-2 text-[12px] font-semibold text-ink2">Questions</p>
              <div className="flex gap-2">
                {PRACTICE_COUNTS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setPracticeCount(n)}
                    className={cx(
                      'tap h-9 flex-1 rounded-full text-[13px] font-semibold transition-colors',
                      practiceCount === n ? 'bg-forest text-forest-ink' : 'bg-surface2 text-ink2 hover:bg-surface3',
                    )}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-surface2 px-3.5 py-3">
              <div>
                <p className="text-[13px] font-semibold text-ink">Timed mode</p>
                <p className="text-[11.5px] text-muted">30 seconds per question · builds focus</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={practiceTimed}
                aria-label="Timed mode"
                onClick={() => setPracticeTimed((v) => !v)}
                className={cx('tap relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors', practiceTimed ? 'bg-forest' : 'bg-surface3')}
              >
                <span className={cx('inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform', practiceTimed ? 'translate-x-6' : 'translate-x-1')} />
              </button>
            </div>
            <Button fullWidth size="lg" icon="play" onClick={startPractice}>
              Start practice · {practiceCount} questions
            </Button>
          </Card>
        </section>

        <p className="pb-2 text-center font-scripture text-[13px] italic text-faint">
          “Study to shew thyself approved unto God.” — 2 Timothy 2:15
        </p>
      </main>
    </div>
  )
}

function MiniStat({ label, value, icon }: { label: string; value: string; icon: IconName }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-2.5 text-center shadow-card">
      <Icon name={icon} className="mx-auto h-4 w-4 text-forest dark:text-sage" />
      <p className="mt-1 font-display text-[18px] font-medium leading-none text-ink">{value}</p>
      <p className="mt-1 text-[10px] font-medium uppercase tracking-wide text-faint">{label}</p>
    </div>
  )
}
