import { useMemo } from 'react'
import { useApp } from '@/store/AppStore'
import { navigate } from '@/lib/router'
import { cx } from '@/lib/utils'
import { formatLongDate, formatWeekday, fromDateKey } from '@/lib/dates'
import { pickDevotionalForDate, recentDevotionalDays } from '@/data/devotionals'
import { Icon } from '@/components/ui/Icon'
import { Badge, Card, ProgressRing } from '@/components/ui/primitives'

const WINDOW_DAYS = 21

export function HistoryScreen() {
  const app = useApp()
  const { todayKey, data, content } = app

  const days = useMemo(() => {
    const recent = recentDevotionalDays(todayKey, WINDOW_DAYS, content.devotionals)
    const seen = new Set(recent.map((d) => d.dateKey))
    const older = Object.keys(data.devotionalCompletions)
      .filter((key) => !seen.has(key) && key < todayKey)
      .sort()
      .reverse()
      .slice(0, 60)
      .map((dateKey) => ({ dateKey, devotional: pickDevotionalForDate(dateKey, content.devotionals) }))
    return [...recent, ...older]
  }, [content.devotionals, data.devotionalCompletions, todayKey])

  const windowDays = days.slice(0, WINDOW_DAYS)
  const completedInWindow = windowDays.filter((d) => data.devotionalCompletions[d.dateKey]).length
  const totalCompleted = Object.keys(data.devotionalCompletions).length
  const reflectionsWritten = Object.values(data.reflections).filter((r) => r.note?.trim() || Object.values(r.answers ?? {}).some((a) => a?.trim())).length
  const percent = Math.round((completedInWindow / WINDOW_DAYS) * 100)

  return (
    <div className="pb-nav">
      <header className="safe-top sticky top-0 z-30 bg-bg/85 backdrop-blur-xl">
        <div className="flex items-center gap-3 px-5 py-3.5">
          <button
            type="button"
            aria-label="Back to home"
            onClick={() => navigate('/home')}
            className="tap flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink2 shadow-card active:scale-95"
          >
            <Icon name="arrow-left" className="h-[18px] w-[18px]" />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate font-display text-[22px] font-medium leading-tight tracking-[-0.01em] text-ink">Devotional History</h1>
            <p className="truncate text-xs text-muted">A record of quiet mornings and evenings with God</p>
          </div>
        </div>
      </header>

      <main className="space-y-5 px-5 pt-3">
        {/* Summary */}
        <section className="animate-fade-up">
          <div className="relative overflow-hidden rounded-[28px] bg-forest p-5 text-forest-ink shadow-float">
            <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full bg-white/5" aria-hidden="true" />
            <div className="absolute -bottom-12 -left-8 h-32 w-32 rounded-full bg-white/5" aria-hidden="true" />
            <div className="relative flex items-center gap-4">
              <ProgressRing value={percent} size={82} stroke={7} className="text-[#F3E7CF]">
                <span className="font-display text-[22px] font-medium leading-none text-white">{completedInWindow}</span>
                <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-white/60">of {WINDOW_DAYS}</span>
              </ProgressRing>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/60">Last three weeks</p>
                <h2 className="mt-0.5 font-display text-[23px] font-medium leading-tight">
                  {completedInWindow === 0
                    ? 'Your first quiet time is waiting'
                    : completedInWindow >= WINDOW_DAYS
                      ? 'Every day, by God’s grace'
                      : `${completedInWindow} quiet ${completedInWindow === 1 ? 'time' : 'times'} completed`}
                </h2>
                <p className="mt-1 text-[13px] leading-relaxed text-white/75">
                  {completedInWindow === 0
                    ? 'Begin today — a few minutes in His Word can steady the whole day.'
                    : 'Faithfulness is built one day at a time. Keep showing up.'}
                </p>
              </div>
            </div>
            <div className="relative mt-4 grid grid-cols-3 gap-2 border-t border-white/15 pt-4 text-center">
              <div>
                <p className="font-display text-[21px] font-medium leading-none">{totalCompleted}</p>
                <p className="mt-1 text-[11px] text-white/65">All-time quiet times</p>
              </div>
              <div>
                <p className="font-display text-[21px] font-medium leading-none">{reflectionsWritten}</p>
                <p className="mt-1 text-[11px] text-white/65">Reflections saved</p>
              </div>
              <div>
                <p className="font-display text-[21px] font-medium leading-none">{data.devotionalBookmarks.length}</p>
                <p className="mt-1 text-[11px] text-white/65">Bookmarked</p>
              </div>
            </div>
          </div>
        </section>

        {/* Timeline */}
        <section className="animate-fade-up">
          <div className="mb-2.5 flex items-end justify-between px-1">
            <div>
              <h2 className="font-display text-[21px] font-medium leading-tight text-ink">Daily devotionals</h2>
              <p className="text-[13px] text-muted">Tap any day to read or revisit it</p>
            </div>
            <Badge tone="outline" icon="calendar">
              {days.length} {days.length === 1 ? 'day' : 'days'}
            </Badge>
          </div>

          <div className="space-y-2.5">
            {days.map(({ dateKey, devotional }) => {
              if (!devotional) return null
              const completion = data.devotionalCompletions[dateKey]
              const completed = Boolean(completion)
              const reflection = data.reflections[dateKey]
              const hasReflection = Boolean(
                reflection && (reflection.note?.trim() || Object.values(reflection.answers ?? {}).some((a) => a?.trim())),
              )
              const isToday = dateKey === todayKey
              const date = fromDateKey(dateKey)
              return (
                <Card key={dateKey} className="p-0" onClick={() => navigate(`/devotional?date=${dateKey}`)}>
                  <div className="flex items-center gap-3.5 p-3.5">
                    <div
                      className={cx(
                        'flex h-[54px] w-[54px] shrink-0 flex-col items-center justify-center rounded-2xl border',
                        completed
                          ? 'border-forest/30 bg-sage-soft text-forest dark:text-ink'
                          : isToday
                            ? 'border-gold/40 bg-gold-soft text-gold'
                            : 'border-line bg-surface2 text-ink2',
                      )}
                    >
                      <span className="text-[10px] font-bold uppercase tracking-[0.12em] opacity-80">{formatWeekday(date)}</span>
                      <span className="font-display text-[22px] font-medium leading-none">{date.getDate()}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-[14px] font-semibold leading-snug text-ink">{devotional.title}</p>
                        {isToday && <Badge tone="gold">Today</Badge>}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-muted">
                        {devotional.theme} · {devotional.scriptureRef}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium">
                        <span className={cx('inline-flex items-center gap-1', completed ? 'text-forest dark:text-sage' : 'text-faint')}>
                          <Icon name={completed ? 'check-circle' : 'circle'} className="h-3.5 w-3.5" />
                          {completed ? 'Quiet time complete' : isToday ? 'Not completed yet' : 'Open devotional'}
                        </span>
                        {hasReflection && (
                          <span className="inline-flex items-center gap-1 text-clay">
                            <Icon name="note" className="h-3.5 w-3.5" /> Reflection saved
                          </span>
                        )}
                      </div>
                    </div>
                    <Icon name="chevron-right" className="h-4 w-4 shrink-0 text-faint" />
                  </div>
                  {isToday && (
                    <div className="flex items-center justify-between border-t border-line px-4 py-2.5">
                      <span className="text-[11px] font-medium text-faint">{formatLongDate(date)}</span>
                      <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-forest dark:text-sage">
                        {completed ? 'Revisit quiet time' : 'Start quiet time'}
                        <Icon name="arrow-right" className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  )}
                </Card>
              )
            })}
          </div>

          {days.length === 0 && (
            <div className="rounded-[26px] border border-dashed border-line-strong px-6 py-10 text-center">
              <p className="font-display text-lg font-medium text-ink">No devotionals yet</p>
              <p className="mt-1 text-sm text-muted">Connect a content feed in Settings to load devotionals.</p>
            </div>
          )}
        </section>

        <p className="pb-2 text-center text-xs text-faint">
          Showing the last {Math.min(WINDOW_DAYS, days.length)} days{days.length > WINDOW_DAYS ? ' plus earlier completed quiet times' : ''} · sample content updates from Settings → Content.
        </p>
      </main>
    </div>
  )
}
