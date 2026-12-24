import { useEffect, useMemo, useState } from 'react'
import { useApp } from '@/store/AppStore'
import { navigate, useRoute } from '@/lib/router'
import { cx } from '@/lib/utils'
import { diffDays, formatMediumDate, formatShortDate, fromDateKey } from '@/lib/dates'
import { groupChapters, loadBooks, summarizeChapterIds, formatChapterRanges, displayBookName } from '@/lib/bible'
import { getPlanProgress, getTodayAssignment, planDayDate, planDayMinutes, summarizePlanDay } from '@/lib/plans'
import type { PlanDay, PlanStatus } from '@/types'
import { SacredArt } from '@/components/art/SacredArt'
import { Icon } from '@/components/ui/Icon'
import { Badge, Button, Card, EmptyState, IconButton, ProgressBar, ProgressRing, SegmentedTabs, Sheet } from '@/components/ui/primitives'

const STATUS_LABEL: Record<PlanStatus, string> = {
  active: 'Active',
  paused: 'Paused',
  completed: 'Completed',
  abandoned: 'Abandoned',
}

type ConfirmState =
  | { kind: 'complete' | 'uncomplete'; day: number }
  | { kind: 'restart' }
  | { kind: 'abandon' }
  | { kind: 'delete' }
  | null

type DayFilter = 'all' | 'upcoming' | 'completed'

export function ActivePlanScreen() {
  const app = useApp()
  const route = useRoute()
  const planId = route.segments[2] ?? ''
  const plan = app.data.plans.find((p) => p.id === planId)
  const [confirm, setConfirm] = useState<ConfirmState>(null)
  const [restartDate, setRestartDate] = useState(app.todayKey)
  const [dayFilter, setDayFilter] = useState<DayFilter>('all')

  // Pre-download the plan's books for offline reading when enabled.
  useEffect(() => {
    if (!plan || !app.data.settings.offlineActivePlan) return
    const bookIds = new Set<string>()
    for (const d of plan.schedule) for (const id of d.chapters) bookIds.add(id.split(':')[0])
    void loadBooks([...bookIds]).catch(() => {
      /* offline prefetch is best-effort */
    })
  }, [plan?.id, app.data.settings.offlineActivePlan])

  if (!plan) {
    return (
      <div className="min-h-dvh bg-bg px-5">
        <header className="safe-top flex items-center gap-3 py-3.5">
          <IconButton name="arrow-left" label="Go back" variant="surface" onClick={() => navigate('/plans?tab=mine')} />
          <h1 className="font-display text-[22px] font-medium text-ink">My plan</h1>
        </header>
        <EmptyState
          icon="map"
          title="Plan not found"
          message="This plan may have been deleted. Your other reading plans are waiting for you."
          action={<Button onClick={() => navigate('/plans?tab=mine')}>My plans</Button>}
        />
      </div>
    )
  }

  const progress = getPlanProgress(plan, app.todayKey)
  const todayAssignment = getTodayAssignment(plan, app.todayKey)
  const rawToday = diffDays(plan.startDate, app.todayKey) + 1
  const startsInFuture = rawToday < 1
  const isPaused = plan.status === 'paused'
  const isCompleted = plan.status === 'completed'
  const isAbandoned = plan.status === 'abandoned'
  const isActive = plan.status === 'active'

  const focusDayNumber = isCompleted
    ? null
    : todayAssignment && !plan.completed[todayAssignment.day]
      ? todayAssignment.day
      : progress.currentDay
  const focusDay = focusDayNumber ? plan.schedule.find((d) => d.day === focusDayNumber) ?? null : null
  const focusIsToday = Boolean(todayAssignment && focusDay && focusDay.day === todayAssignment.day && !startsInFuture)
  const focusDate = focusDay ? planDayDate(plan.startDate, focusDay.day) : null

  const filteredDays = plan.schedule.filter((d) => {
    if (dayFilter === 'all') return true
    if (dayFilter === 'completed') return Boolean(plan.completed[d.day])
    return !plan.completed[d.day]
  })

  const confirmDay = confirm && 'day' in confirm ? plan.schedule.find((d) => d.day === confirm.day) ?? null : null

  const handleComplete = (day: number) => {
    app.togglePlanDay(plan.id, day)
    const nowDone = !plan.completed[day]
    app.pushToast(
      nowDone
        ? { title: `Day ${day} complete`, message: `${summarizePlanDay(plan.schedule.find((d) => d.day === day) ?? { day, chapters: [] })} added to your reading.`, tone: 'success', icon: 'check-circle' }
        : { message: `Day ${day} marked as not completed`, tone: 'default', icon: 'rotate' },
    )
    setConfirm(null)
  }

  return (
    <div className="min-h-dvh bg-bg pb-10">
      <header className="safe-top sticky top-0 z-30 border-b border-line/60 bg-bg/90 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-[520px] items-center gap-3 px-4 py-3">
          <IconButton name="arrow-left" label="Back to my plans" variant="surface" onClick={() => navigate('/plans?tab=mine')} />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">Reading plan</p>
            <h1 className="truncate font-display text-[20px] font-medium leading-tight tracking-[-0.01em] text-ink">{plan.title}</h1>
          </div>
          <Badge tone={isCompleted ? 'gold' : isActive ? 'sage' : isPaused ? 'clay' : 'neutral'}>{STATUS_LABEL[plan.status]}</Badge>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[520px] space-y-5 px-5 pt-5">
        {/* Progress hero */}
        <section className="relative overflow-hidden rounded-[30px] bg-forest p-5 text-forest-ink shadow-float">
          <SacredArt variant={plan.category === 'book' ? 'open-book' : 'sunrise'} className="absolute inset-0 h-full w-full opacity-25" />
          <div className="absolute inset-0 bg-gradient-to-br from-[#1f3d32]/95 via-[#1f3d32]/85 to-[#1f3d32]/70" />
          <div className="relative">
            <div className="flex items-center gap-4">
              <ProgressRing value={progress.percent} size={84} stroke={7} className="text-[#F3E7CF]">
                <span className="font-display text-[23px] font-medium leading-none text-white">{progress.percent}%</span>
              </ProgressRing>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/60">Your journey</p>
                <p className="mt-1 font-display text-[26px] font-medium leading-none text-white">
                  {progress.completedDays} <span className="text-[17px] font-normal text-white/70">of {progress.totalDays} days</span>
                </p>
                <p className="mt-1.5 text-[12.5px] text-white/75">
                  {progress.chaptersCompleted} of {progress.chaptersTotal} chapters · started {formatShortDate(fromDateKey(plan.startDate))}
                </p>
              </div>
            </div>
            <div className="mt-4">
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
                <div className="h-full rounded-full bg-[#F3E7CF] transition-[width] duration-700" style={{ width: `${progress.percent}%` }} />
              </div>
              <div className="mt-2 flex items-center justify-between text-[11.5px] text-white/70">
                <span>
                  {isActive && !startsInFuture
                    ? progress.daysAhead > 0
                      ? `${progress.daysAhead} day${progress.daysAhead === 1 ? '' : 's'} ahead`
                      : Math.max(0, Math.min(progress.totalDays, rawToday - 1) - progress.completedDays) > 0
                        ? `${Math.max(0, Math.min(progress.totalDays, rawToday - 1) - progress.completedDays)} day${Math.max(0, Math.min(progress.totalDays, rawToday - 1) - progress.completedDays) === 1 ? '' : 's'} behind — grace, not guilt`
                        : todayAssignment && !plan.completed[todayAssignment.day] && rawToday <= progress.totalDays
                          ? 'Today’s reading is waiting'
                          : 'Right on schedule'
                    : startsInFuture
                      ? `Begins ${formatMediumDate(fromDateKey(plan.startDate))}`
                      : isCompleted
                        ? `Finished ${plan.finishedAt ? formatMediumDate(new Date(plan.finishedAt)) : ''}`
                        : isPaused
                          ? 'Paused — resume whenever you are ready'
                          : 'Plan ended'}
                </span>
                <span>{progress.remainingDays} day{progress.remainingDays === 1 ? '' : 's'} left</span>
              </div>
            </div>
          </div>
        </section>

        {/* Completed celebration */}
        {isCompleted && (
          <Card className="border-gold/30 bg-gold-soft/70 p-5 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-gold text-[#241a08]">
              <Icon name="trophy" className="h-6 w-6" />
            </div>
            <h2 className="mt-3 font-display text-[23px] font-medium text-ink">Plan complete!</h2>
            <p className="mt-1 text-[13.5px] leading-relaxed text-muted">
              You finished all {progress.totalDays} days and read {progress.chaptersTotal} chapters. “Thy word have I hid in mine heart” (Psalm 119:11). Well done, faithful reader.
            </p>
          </Card>
        )}

        {/* Paused banner */}
        {isPaused && (
          <Card className="flex items-center gap-3.5 border-clay/25 bg-clay-soft p-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-clay text-white">
              <Icon name="pause" className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-semibold text-ink">This plan is paused</p>
              <p className="text-[12px] leading-snug text-muted">Your progress is safe. Resume when you are ready to continue.</p>
            </div>
            <Button size="sm" icon="play" onClick={() => { app.resumePlan(plan.id); app.pushToast({ message: 'Plan resumed — welcome back.', tone: 'success', icon: 'play' }) }}>
              Resume
            </Button>
          </Card>
        )}

        {isAbandoned && (
          <Card className="flex items-center gap-3.5 p-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-surface2 text-muted">
              <Icon name="flag" className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-semibold text-ink">This plan was abandoned</p>
              <p className="text-[12px] leading-snug text-muted">You can restart it from day 1 with today’s date, or remove it.</p>
            </div>
          </Card>
        )}

        {/* Today's / next reading */}
        {focusDay && !isAbandoned && (
          <section className="rounded-[26px] border border-line bg-surface p-5 shadow-card">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-forest dark:text-sage">
                  {focusIsToday ? 'Today’s reading' : startsInFuture && focusDay.day === 1 ? 'First reading' : 'Next reading'}
                </p>
                <h2 className="mt-1 font-display text-[24px] font-medium leading-tight tracking-[-0.01em] text-ink">Day {focusDay.day}</h2>
                <p className="text-[12.5px] text-muted">
                  {focusDate ? formatMediumDate(fromDateKey(focusDate)) : ''} · {planDayMinutes(focusDay)} min
                </p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sage-soft text-forest dark:text-ink">
                <Icon name="sunrise" className="h-5 w-5" />
              </span>
            </div>

            <p className="mt-3 font-display text-[19px] font-medium leading-snug text-ink">{summarizePlanDay(focusDay)}</p>

            <ChapterChips day={focusDay} />

            <div className="mt-4 rounded-2xl bg-surface2 px-3.5 py-3 text-[12.5px] leading-relaxed text-ink2">
              <Icon name="info" className="mr-1.5 inline h-4 w-4 align-[-3px] text-faint" />
              Read the chapters above, then confirm below. Days are never marked complete automatically.
            </div>

            <div className="mt-4 space-y-2.5">
              <Button size="lg" fullWidth icon="check-circle" onClick={() => setConfirm({ kind: 'complete', day: focusDay.day })}>
                Mark Day {focusDay.day} complete
              </Button>
              <Button
                variant="secondary"
                fullWidth
                icon="book-open"
                onClick={() => {
                  const first = focusDay.chapters[0]?.split(':') ?? ['john', '1']
                  navigate(`/bible/read/${first[0]}/${first[1] ?? '1'}`)
                }}
              >
                Open reading in Bible
              </Button>
            </div>
          </section>
        )}

        {/* Full schedule */}
        <section>
          <div className="mb-2.5 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="font-display text-[21px] font-medium leading-tight text-ink">Daily schedule</h2>
              <p className="text-[12px] text-muted">Tap a day to mark it complete or undone</p>
            </div>
            <SegmentedTabs<DayFilter>
              size="sm"
              value={dayFilter}
              onChange={setDayFilter}
              options={[
                { value: 'all', label: 'All', count: plan.schedule.length },
                { value: 'upcoming', label: 'To read', count: progress.remainingDays },
                { value: 'completed', label: 'Done', count: progress.completedDays },
              ]}
            />
          </div>
          <div className="overflow-hidden rounded-[26px] border border-line bg-surface shadow-card">
            {filteredDays.length === 0 && (
              <p className="px-4 py-6 text-center text-[13px] text-muted">
                {dayFilter === 'completed' ? 'No days completed yet — today is a good day to begin.' : 'Every day is complete. Praise God!'}
              </p>
            )}
            {filteredDays.map((day, idx) => {
              const done = Boolean(plan.completed[day.day])
              const date = planDayDate(plan.startDate, day.day)
              const isToday = date === app.todayKey
              const isFocus = focusDay?.day === day.day
              return (
                <button
                  key={day.day}
                  type="button"
                  onClick={() => setConfirm({ kind: done ? 'uncomplete' : 'complete', day: day.day })}
                  className={cx(
                    'tap flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-surface2',
                    idx > 0 && 'border-t border-line',
                    isFocus && !done && 'bg-sage-soft/40',
                  )}
                >
                  <span
                    className={cx(
                      'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[12px] font-bold',
                      done ? 'bg-forest text-forest-ink' : isToday ? 'bg-gold-soft text-gold ring-2 ring-gold/40' : 'bg-surface2 text-muted',
                    )}
                  >
                    {done ? <Icon name="check" className="h-4 w-4" strokeWidth={2.6} /> : day.day}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-faint">
                      Day {day.day} · {formatShortDate(fromDateKey(date))}
                      {isToday && <span className="rounded-full bg-gold-soft px-1.5 py-0.5 text-[9px] font-bold text-gold">Today</span>}
                    </span>
                    <span className={cx('mt-0.5 block text-[13.5px] leading-snug', done ? 'text-muted line-through decoration-line-strong' : 'font-medium text-ink')}>
                      {summarizePlanDay(day)}
                    </span>
                  </span>
                  <span className="mt-1 shrink-0 text-[11.5px] font-medium text-faint">{day.chapters.length} ch</span>
                </button>
              )
            })}
          </div>
        </section>

        {/* Plan management */}
        <section className="rounded-[26px] border border-line bg-surface p-4 shadow-card">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-faint">Plan options</p>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            {isActive && (
              <Button
                variant="secondary"
                icon="pause"
                onClick={() => {
                  app.pausePlan(plan.id)
                  app.pushToast({ message: 'Plan paused. Resume whenever you like.', tone: 'default', icon: 'pause' })
                }}
              >
                Pause plan
              </Button>
            )}
            {(isPaused || isAbandoned) && (
              <Button
                variant="secondary"
                icon="play"
                onClick={() => {
                  app.resumePlan(plan.id)
                  app.pushToast({ message: 'Plan resumed — welcome back.', tone: 'success', icon: 'play' })
                }}
              >
                Resume plan
              </Button>
            )}
            <Button
              variant="secondary"
              icon="rotate"
              onClick={() => {
                setRestartDate(app.todayKey)
                setConfirm({ kind: 'restart' })
              }}
            >
              Restart plan
            </Button>
            {(isActive || isPaused) && (
              <Button variant="secondary" icon="flag" onClick={() => setConfirm({ kind: 'abandon' })}>
                Abandon plan
              </Button>
            )}
            <Button variant="danger" icon="trash" onClick={() => setConfirm({ kind: 'delete' })}>
              Delete plan
            </Button>
          </div>
          <p className="mt-3 text-[11.5px] leading-relaxed text-faint">
            Your plan is saved offline on this device{app.data.settings.offlineActivePlan ? ' and its books are downloaded for offline reading' : ''}.
          </p>
        </section>
      </main>

      {/* Confirmations */}
      <Sheet
        open={confirm?.kind === 'complete' || confirm?.kind === 'uncomplete'}
        onClose={() => setConfirm(null)}
        title={confirm?.kind === 'complete' ? `Complete Day ${confirm.day}?` : `Mark Day ${confirm && 'day' in confirm ? confirm.day : ''} as not complete?`}
        subtitle={
          confirm?.kind === 'complete'
            ? 'Confirm you have finished this reading. It will count toward your growth and reading streak.'
            : 'The chapters from this day will be removed from the day you completed it.'
        }
        footer={
          confirm && 'day' in confirm ? (
            <div className="grid grid-cols-2 gap-2.5">
              <Button variant="secondary" onClick={() => setConfirm(null)}>
                {confirm.kind === 'complete' ? 'Not yet' : 'Keep it complete'}
              </Button>
              <Button
                variant={confirm.kind === 'complete' ? 'primary' : 'danger'}
                icon={confirm.kind === 'complete' ? 'check' : 'rotate'}
                onClick={() => handleComplete(confirm.day)}
              >
                {confirm.kind === 'complete' ? 'Yes, complete' : 'Mark undone'}
              </Button>
            </div>
          ) : undefined
        }
      >
        {confirmDay && (
          <div className="space-y-3">
            <div className="rounded-2xl bg-surface2 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">
                Day {confirmDay.day} · {formatMediumDate(fromDateKey(planDayDate(plan.startDate, confirmDay.day)))}
              </p>
              <p className="mt-1 font-display text-[18px] font-medium leading-snug text-ink">{summarizePlanDay(confirmDay)}</p>
              <p className="mt-1 text-[12px] text-muted">
                {confirmDay.chapters.length} chapter{confirmDay.chapters.length === 1 ? '' : 's'} · about {planDayMinutes(confirmDay)} min
              </p>
            </div>
            <ChapterChips day={confirmDay} onNavigate={() => setConfirm(null)} />
            {confirm && 'kind' in confirm && confirm.kind === 'complete' && (
              <p className="text-[12.5px] leading-relaxed text-muted">
                Not finished yet? You can come back any time — nothing is lost.
              </p>
            )}
          </div>
        )}
      </Sheet>

      <Sheet
        open={confirm?.kind === 'restart'}
        onClose={() => setConfirm(null)}
        title="Restart this plan?"
        subtitle="All completed days will be cleared and you will begin again from Day 1."
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="secondary" onClick={() => setConfirm(null)}>
              Cancel
            </Button>
            <Button
              icon="rotate"
              onClick={() => {
                app.restartUserPlan(plan.id, restartDate || app.todayKey)
                setConfirm(null)
                app.pushToast({ title: 'Plan restarted', message: 'A fresh start begins on the date you chose.', tone: 'success', icon: 'rotate' })
              }}
            >
              Restart
            </Button>
          </div>
        }
      >
        <label className="block">
          <span className="text-[13px] font-semibold text-ink2">New start date</span>
          <input
            type="date"
            value={restartDate}
            onChange={(e) => setRestartDate(e.target.value || app.todayKey)}
            className="mt-2 w-full rounded-2xl border border-line-strong bg-surface px-4 py-3 text-[15px] text-ink focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15"
          />
        </label>
        <p className="mt-3 text-[12.5px] leading-relaxed text-muted">
          Day 1 will be {formatMediumDate(fromDateKey(restartDate || app.todayKey))} and the plan will be active again.
        </p>
      </Sheet>

      <Sheet
        open={confirm?.kind === 'abandon'}
        onClose={() => setConfirm(null)}
        title="Abandon this plan?"
        subtitle="Your completed days stay in your history, but the plan will no longer be active. You can resume it later if you change your mind."
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="secondary" onClick={() => setConfirm(null)}>
              Keep going
            </Button>
            <Button
              variant="clay"
              icon="flag"
              onClick={() => {
                app.abandonPlan(plan.id)
                setConfirm(null)
                app.pushToast({ message: 'Plan marked as abandoned. It stays in your list.', tone: 'default', icon: 'flag' })
              }}
            >
              Abandon plan
            </Button>
          </div>
        }
      >
        <p className="text-[13.5px] leading-relaxed text-ink2">
          {plan.title} · {progress.completedDays} of {progress.totalDays} days complete. Nothing is erased.
        </p>
      </Sheet>

      <Sheet
        open={confirm?.kind === 'delete'}
        onClose={() => setConfirm(null)}
        title="Delete this plan?"
        subtitle="This permanently removes the plan from this device. Chapters already counted in your activity stay in your history."
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="secondary" onClick={() => setConfirm(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              icon="trash"
              onClick={() => {
                setConfirm(null)
                navigate('/plans?tab=mine')
                window.setTimeout(() => {
                  app.deletePlan(plan.id)
                  app.pushToast({ message: 'Plan deleted', tone: 'default', icon: 'trash' })
                }, 0)
              }}
            >
              Delete plan
            </Button>
          </div>
        }
      >
        <p className="text-[13.5px] leading-relaxed text-ink2">
          Delete “{plan.title}”? If you only want a break, choose Pause or Abandon instead so your progress is kept.
        </p>
      </Sheet>
    </div>
  )
}

function ChapterChips({ day, onNavigate }: { day: PlanDay; onNavigate?: () => void }) {
  const groups = groupChapters(day.chapters)
  if (groups.length === 0) return null
  return (
    <div className="mt-3 space-y-2">
      {groups.map((group) => (
        <div key={group.bookId} className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 font-display text-[14px] font-medium text-ink2">{displayBookName(group.bookId)}</span>
          {group.chapters.map((ch) => (
            <button
              key={ch}
              type="button"
              onClick={() => {
                onNavigate?.()
                navigate(`/bible/read/${group.bookId}/${ch}`)
              }}
              className="tap inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-surface2 px-2 text-[12px] font-semibold text-ink2 transition-colors hover:bg-sage-soft"
              aria-label={`Read ${displayBookName(group.bookId)} chapter ${ch}`}
            >
              {ch}
            </button>
          ))}
          <span className="text-[11px] text-faint">{formatChapterRanges(group.chapters)}</span>
        </div>
      ))}
    </div>
  )
}
