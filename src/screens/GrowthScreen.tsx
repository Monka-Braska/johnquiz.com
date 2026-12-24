import { useMemo, useState } from 'react'
import { useApp } from '@/store/AppStore'
import { navigate } from '@/lib/router'
import { cx, formatMinutes } from '@/lib/utils'
import { addDays, formatShortDate, fromDateKey, startOfWeek, toDateKey } from '@/lib/dates'
import { ACHIEVEMENTS } from '@/data/achievements'
import { QUIZ_CATEGORIES } from '@/data/quizzes'
import { categoryProgress } from '@/lib/quiz'
import {
  activitySeries,
  computeGrowthStats,
  hasAnyActivity,
  type ActivityMetric,
} from '@/lib/growth'
import { Icon, type IconName } from '@/components/ui/Icon'
import { Badge, Card, EmptyState, IconButton, PageHeader, ProgressBar, ProgressRing, SectionHeader, SegmentedTabs } from '@/components/ui/primitives'

type RangeKey = '7' | '30' | '90'

const METRIC_META: Record<ActivityMetric, { label: string; unit: string; tone: string }> = {
  overall: { label: 'Active', unit: 'active day', tone: 'bg-forest' },
  devotional: { label: 'Quiet time', unit: 'quiet time', tone: 'bg-clay' },
  reading: { label: 'Chapters', unit: 'chapter', tone: 'bg-forest' },
  quiz: { label: 'Quiz', unit: 'question', tone: 'bg-gold' },
  prayer: { label: 'Prayer', unit: 'entry', tone: 'bg-rose' },
}

const TIER_META: Record<string, { label: string; tone: 'sage' | 'gold' | 'clay' | 'neutral' }> = {
  seed: { label: 'Seed', tone: 'sage' },
  root: { label: 'Root', tone: 'gold' },
  branch: { label: 'Branch', tone: 'clay' },
  fruit: { label: 'Fruit', tone: 'neutral' },
}

export function GrowthScreen() {
  const app = useApp()
  const { data, todayKey, content } = app
  const stats = useMemo(() => computeGrowthStats(data, todayKey), [data, todayKey])
  const [range, setRange] = useState<RangeKey>('30')
  const [metric, setMetric] = useState<ActivityMetric>('overall')

  const series = useMemo(() => activitySeries(data.activity, Number(range), metric, fromDateKey(todayKey)), [data.activity, range, metric, todayKey])
  const maxValue = Math.max(1, ...series.map((p) => p.value))
  const rangeTotal = series.reduce((s, p) => s + p.value, 0)
  const rangeActive = series.filter((p) => p.value > 0).length

  const totalMinutes = useMemo(
    () => Object.values(data.activity).reduce((sum, day) => sum + (day.minutes ?? 0), 0),
    [data.activity],
  )

  const weekKeys = useMemo(() => {
    const start = startOfWeek(fromDateKey(todayKey))
    return Array.from({ length: 7 }, (_, i) => toDateKey(addDays(start, i)))
  }, [todayKey])
  const weekActive = weekKeys.filter((k) => hasAnyActivity(data.activity[k])).length
  const weeklyGoal = Math.max(1, Math.min(7, data.settings.weeklyGoalDays || 5))

  const categoryRows = useMemo(() => categoryProgress(data.quizAttempts, content.questions), [data.quizAttempts, content.questions])
  const unlockedCount = ACHIEVEMENTS.filter((a) => data.achievements[a.id]).length
  const sortedAchievements = useMemo(
    () => [...ACHIEVEMENTS].sort((a, b) => Number(Boolean(data.achievements[b.id])) - Number(Boolean(data.achievements[a.id]))),
    [data.achievements],
  )

  const streakCards: Array<{ label: string; icon: IconName; value: number; best: number; tile: string; sub: string }> = [
    { label: 'Quiet time', icon: 'sunrise', value: stats.quietTimeStreak, best: stats.quietTimeBest, tile: 'bg-clay-soft text-clay', sub: 'consecutive mornings with God' },
    { label: 'Bible reading', icon: 'book-open', value: stats.readingStreak, best: stats.readingBest, tile: 'bg-sage-soft text-forest dark:text-ink', sub: 'days reading Scripture' },
    { label: 'Bible quiz', icon: 'graduation', value: stats.quizStreak, best: stats.quizStreak, tile: 'bg-gold-soft text-gold', sub: 'days of learning' },
  ]

  const statTiles: Array<{ label: string; value: string; icon: IconName; sub?: string }> = [
    { label: 'Devotionals', value: String(stats.devotionalsCompleted), icon: 'sunrise' },
    { label: 'Chapters read', value: String(stats.chaptersRead), icon: 'book-open' },
    { label: 'Plans completed', value: String(stats.plansCompleted), icon: 'map' },
    { label: 'Quizzes taken', value: String(stats.quizzesAttempted), icon: 'help' },
    { label: 'Quiz accuracy', value: `${stats.quizAccuracy}%`, icon: 'target' },
    { label: 'Learning points', value: String(stats.totalPoints), icon: 'sparkles' },
    { label: 'Prayers written', value: String(stats.prayersWritten), icon: 'heart' },
    { label: 'Answered prayers', value: String(stats.answeredPrayers), icon: 'check-circle' },
    { label: 'Time with God', value: formatMinutes(totalMinutes), icon: 'clock' },
    { label: 'Active days', value: String(stats.activeDays), icon: 'calendar' },
    { label: 'Achievements', value: `${unlockedCount}/${ACHIEVEMENTS.length}`, icon: 'award' },
    { label: 'Best quiet streak', value: `${stats.quietTimeBest}d`, icon: 'flame' },
  ]

  return (
    <div className="pb-nav">
      <PageHeader
        title="Spiritual Growth"
        subtitle="Faithfulness over numbers — a record of God’s grace"
        onBack={() => navigate('/home')}
        right={<IconButton name="settings" label="Settings" variant="soft" onClick={() => navigate('/settings')} />}
      />

      <main className="space-y-6 px-5 pt-3">
        {/* Streaks */}
        <section>
          <SectionHeader title="Your streaks" subtitle="Today is still open — keep the flame alive" />
          <div className="grid grid-cols-3 gap-2.5">
            {streakCards.map((s) => (
              <Card key={s.label} className="p-3 text-center">
                <span className={cx('mx-auto flex h-10 w-10 items-center justify-center rounded-2xl', s.tile)}>
                  <Icon name={s.icon} className="h-5 w-5" />
                </span>
                <p className="mt-2 font-display text-[27px] font-medium leading-none text-ink">{s.value}</p>
                <p className="mt-1 text-[11.5px] font-semibold text-ink2">{s.label}</p>
                <p className="mt-0.5 text-[10.5px] text-faint">Best {s.best} day{s.best === 1 ? '' : 's'}</p>
              </Card>
            ))}
          </div>
        </section>

        {/* Weekly goal */}
        <section>
          <Card className="p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-faint">This week’s goal</p>
                <p className="mt-0.5 font-display text-[20px] font-medium leading-tight text-ink">
                  {weekActive >= weeklyGoal ? 'Goal reached — praise God!' : `${weekActive} of ${weeklyGoal} days with God`}
                </p>
              </div>
              <ProgressRing value={(weekActive / weeklyGoal) * 100} size={58} stroke={6} className="text-forest dark:text-sage">
                <span className="font-display text-[14px] font-semibold text-ink">
                  {weekActive}/{weeklyGoal}
                </span>
              </ProgressRing>
            </div>
            <div className="mt-3 flex items-center justify-between gap-1.5">
              {weekKeys.map((key) => {
                const active = hasAnyActivity(data.activity[key])
                const isToday = key === todayKey
                const isFuture = key > todayKey
                return (
                  <div key={key} className="flex flex-1 flex-col items-center gap-1">
                    <span
                      className={cx(
                        'flex h-9 w-9 items-center justify-center rounded-full text-[11px] font-bold',
                        active ? 'bg-forest text-forest-ink' : isFuture ? 'border border-dashed border-line-strong text-faint' : 'bg-surface2 text-faint',
                        isToday && !active && 'ring-2 ring-forest/30',
                      )}
                    >
                      {active ? <Icon name="check" className="h-4 w-4" strokeWidth={2.5} /> : formatShortDate(fromDateKey(key)).split(' ')[0][0]}
                    </span>
                    <span className={cx('text-[10px] font-medium', isToday ? 'text-forest dark:text-sage' : 'text-faint')}>{isToday ? 'Today' : formatShortDate(fromDateKey(key)).split(' ')[0]}</span>
                  </div>
                )
              })}
            </div>
            <p className="mt-3 border-t border-line pt-3 text-[12px] leading-relaxed text-muted">
              Your weekly goal is {weeklyGoal} active day{weeklyGoal === 1 ? '' : 's'}. Any quiet time, reading, quiz or prayer counts. Adjust it in Settings.
            </p>
          </Card>
        </section>

        {/* Activity chart */}
        <section>
          <SectionHeader title="Activity over time" subtitle="A picture of your walk with God" />
          <Card className="p-4">
            <SegmentedTabs<ActivityMetric>
              size="sm"
              scrollable
              value={metric}
              onChange={setMetric}
              options={[
                { value: 'overall', label: 'Active' },
                { value: 'devotional', label: 'Quiet time' },
                { value: 'reading', label: 'Reading' },
                { value: 'quiz', label: 'Quiz' },
                { value: 'prayer', label: 'Prayer' },
              ]}
            />
            <div className="mt-3 flex items-end justify-between gap-2">
              <div>
                <p className="font-display text-[26px] font-medium leading-none text-ink">{rangeTotal}</p>
                <p className="mt-0.5 text-[12px] text-muted">
                  {METRIC_META[metric].unit}
                  {rangeTotal === 1 ? '' : 's'} in the last {range} days
                </p>
              </div>
              <SegmentedTabs<RangeKey>
                size="sm"
                value={range}
                onChange={setRange}
                options={[
                  { value: '7', label: '7d' },
                  { value: '30', label: '30d' },
                  { value: '90', label: '90d' },
                ]}
              />
            </div>

            <div className="relative mt-4">
              {/* grid lines */}
              <div className="pointer-events-none absolute inset-x-0 top-0 flex h-[140px] flex-col justify-between">
                {[0, 1, 2].map((i) => (
                  <span key={i} className="h-px w-full bg-line" />
                ))}
              </div>
              <div
                className={cx('relative flex h-[140px] items-end', Number(range) > 30 ? 'gap-[2px]' : Number(range) > 7 ? 'gap-[3px]' : 'gap-2')}
                role="img"
                aria-label={`${METRIC_META[metric].label} activity chart for the last ${range} days`}
              >
                {series.map((point) => {
                  const isToday = point.date === todayKey
                  const pct = point.value > 0 ? Math.max(6, (point.value / maxValue) * 100) : 0
                  return (
                    <div
                      key={point.date}
                      className="group relative flex h-full flex-1 items-end"
                      title={`${formatShortDate(fromDateKey(point.date))}: ${point.value} ${METRIC_META[metric].unit}${point.value === 1 ? '' : 's'}`}
                    >
                      {point.value > 0 ? (
                        <span
                          className={cx(
                            'block w-full rounded-t-[6px] transition-[height] duration-500',
                            isToday ? 'bg-gold' : METRIC_META[metric].tone,
                            Number(range) > 30 ? 'rounded-t-[3px]' : '',
                          )}
                          style={{ height: `${pct}%`, opacity: point.value === maxValue ? 1 : 0.72 }}
                        />
                      ) : (
                        <span className="block h-[3px] w-full rounded-full bg-surface3" />
                      )}
                    </div>
                  )
                })}
              </div>
              <div className="mt-2 flex items-center justify-between text-[10.5px] font-medium text-faint">
                <span>{formatShortDate(fromDateKey(series[0]?.date ?? todayKey))}</span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-flex items-center gap-1">
                    <i className={cx('inline-block h-2 w-2 rounded-full', METRIC_META[metric].tone)} /> {METRIC_META[metric].label}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <i className="inline-block h-2 w-2 rounded-full bg-gold" /> Today
                  </span>
                </span>
                <span>{formatShortDate(fromDateKey(series[series.length - 1]?.date ?? todayKey))}</span>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between rounded-2xl bg-surface2 px-3.5 py-2.5 text-[12px] text-ink2">
              <span>
                <span className="font-semibold text-ink">{rangeActive}</span> active day{rangeActive === 1 ? '' : 's'} of {range}
              </span>
              <span>
                {metric === 'overall' ? `${Math.round((rangeActive / Number(range)) * 100)}% consistency` : `Best day: ${maxValue} ${METRIC_META[metric].unit}${maxValue === 1 ? '' : 's'}`}
              </span>
            </div>
          </Card>
        </section>

        {/* Totals */}
        <section>
          <SectionHeader title="Your journey in numbers" />
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {statTiles.map((tile) => (
              <div key={tile.label} className="rounded-[20px] border border-line bg-surface p-3.5 shadow-card">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-faint">{tile.label}</span>
                  <Icon name={tile.icon} className="h-4 w-4 shrink-0 text-forest dark:text-sage" />
                </div>
                <p className="mt-1.5 font-display text-[24px] font-medium leading-none text-ink">{tile.value}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Quiz accuracy by category */}
        <section>
          <SectionHeader
            title="Quiz accuracy by category"
            subtitle={categoryRows.length > 0 ? 'Tap a category to practice it' : 'Take a quiz to see your strengths'}
            actionLabel="Quizzes"
            onAction={() => navigate('/quizzes')}
          />
          {categoryRows.length === 0 ? (
            <EmptyState
              icon="graduation"
              title="No quiz data yet"
              message="Accuracy by category appears after your first quiz. Every answer is a chance to learn."
            />
          ) : (
            <Card className="space-y-3 p-4">
              {QUIZ_CATEGORIES.map((cat) => {
                const row = categoryRows.find((r) => r.categoryId === cat.id)
                if (!row) return null
                return (
                  <button key={cat.id} type="button" onClick={() => navigate(`/quizzes/category/${cat.id}`)} className="tap block w-full text-left">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[13px] font-medium text-ink">{cat.name}</span>
                      <span className="shrink-0 text-[11.5px] font-semibold text-muted">
                        {row.correct}/{row.attempted} · {row.accuracy}%
                      </span>
                    </div>
                    <ProgressBar value={row.accuracy} className="mt-1.5 h-1.5" tone={row.accuracy >= 80 ? 'forest' : row.accuracy >= 50 ? 'gold' : 'clay'} />
                  </button>
                )
              })}
            </Card>
          )}
        </section>

        {/* Achievements */}
        <section>
          <SectionHeader title="Achievements" subtitle={`${unlockedCount} of ${ACHIEVEMENTS.length} unlocked — milestones of faithfulness`} />
          <div className="grid grid-cols-2 gap-2.5">
            {sortedAchievements.map((achievement) => {
              const unlockedAt = data.achievements[achievement.id]
              const unlocked = Boolean(unlockedAt)
              const tier = TIER_META[achievement.tier] ?? TIER_META.seed
              return (
                <div
                  key={achievement.id}
                  className={cx(
                    'rounded-[22px] border p-3.5 shadow-card transition-colors',
                    unlocked ? 'border-gold/30 bg-surface' : 'border-line bg-surface/70',
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={cx(
                        'flex h-10 w-10 items-center justify-center rounded-2xl',
                        unlocked ? 'bg-gold-soft text-gold' : 'bg-surface2 text-faint',
                      )}
                    >
                      <Icon name={achievement.icon as IconName} className="h-5 w-5" />
                    </span>
                    <Badge tone={unlocked ? 'gold' : 'neutral'}>{unlocked ? 'Unlocked' : tier.label}</Badge>
                  </div>
                  <p className={cx('mt-2.5 font-display text-[16px] font-medium leading-tight', unlocked ? 'text-ink' : 'text-ink2')}>{achievement.title}</p>
                  <p className="mt-1 text-[11.5px] leading-snug text-muted">{achievement.description}</p>
                  <p className="mt-2 text-[10.5px] font-medium uppercase tracking-[0.08em] text-faint">
                    {unlocked ? `Earned ${formatShortDate(new Date(unlockedAt))}` : 'Not yet unlocked'}
                  </p>
                </div>
              )
            })}
          </div>
        </section>

        <p className="pb-2 text-center font-scripture text-[13px] italic text-faint">
          “Being confident of this very thing, that he which hath begun a good work in you will perform it until the day of Jesus Christ.” — Philippians 1:6
        </p>
      </main>
    </div>
  )
}
