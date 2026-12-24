import { useMemo, useState } from 'react'
import { useApp } from '@/store/AppStore'
import { navigate, useRoute } from '@/lib/router'
import { cx } from '@/lib/utils'
import { addDaysKey, diffDays, formatMediumDate, formatShortDate, fromDateKey } from '@/lib/dates'
import { summarizeChapterIds } from '@/lib/bible'
import { generateSchedule, planDayMinutes } from '@/lib/plans'
import { PLAN_BY_ID, PLAN_CATEGORY_LABELS, planCoverageNote } from '@/data/plans'
import type { ReadingPlanDefinition } from '@/types'
import { SacredArt } from '@/components/art/SacredArt'
import { Icon } from '@/components/ui/Icon'
import { Badge, Button, Card, EmptyState, IconButton, Spinner } from '@/components/ui/primitives'

export function PlanDetailScreen() {
  const app = useApp()
  const route = useRoute()
  const planId = route.segments[2] ?? ''
  const [startDate, setStartDate] = useState(app.todayKey)
  const [showAll, setShowAll] = useState(false)
  const [starting, setStarting] = useState(false)

  const plan: ReadingPlanDefinition | undefined = app.content.plans.find((p) => p.id === planId) ?? PLAN_BY_ID.get(planId)
  const existing = app.data.plans.find((p) => p.planId === planId && (p.status === 'active' || p.status === 'paused'))

  const schedule = useMemo(() => (plan ? generateSchedule(plan.chapters, plan.days) : []), [plan])
  const endDate = plan ? addDaysKey(startDate, plan.days - 1) : startDate

  if (!plan) {
    return (
      <div className="min-h-dvh bg-bg px-5">
        <header className="safe-top flex items-center gap-3 py-3.5">
          <IconButton name="arrow-left" label="Go back" variant="surface" onClick={() => navigate('/plans')} />
          <h1 className="font-display text-[22px] font-medium text-ink">Plan</h1>
        </header>
        <EmptyState
          icon="map"
          title="Plan not found"
          message="This reading plan may have been removed from the content feed."
          action={<Button onClick={() => navigate('/plans')}>Browse plans</Button>}
        />
      </div>
    )
  }

  const start = () => {
    setStarting(true)
    try {
      const id = app.startPlan({
        planId: plan.id,
        title: plan.title,
        category: plan.category,
        startDate,
        days: plan.days,
        chapters: plan.chapters,
      })
      app.pushToast({ title: 'Plan started', message: `${plan.title} · Day 1 begins ${formatMediumDate(fromDateKey(startDate))}.`, tone: 'success', icon: 'map' })
      navigate(`/plans/active/${id}`)
    } catch (err) {
      app.pushToast({ message: err instanceof Error ? err.message : 'Unable to start this plan.', tone: 'error', icon: 'alert-circle' })
    } finally {
      setStarting(false)
    }
  }

  const visibleDays = showAll ? schedule : schedule.slice(0, 7)
  const totalMinutes = schedule.reduce((sum, d) => sum + planDayMinutes(d), 0)

  return (
    <div className="min-h-dvh bg-bg pb-32">
      {/* Hero */}
      <section className="relative">
        <div className="relative h-[280px] w-full">
          <SacredArt variant={plan.art} className="absolute inset-0 h-full w-full" />
          <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-transparent to-[#0f211b]/90" />
          <div className="safe-top absolute inset-x-0 top-0 flex items-center justify-between px-5 pt-3.5 text-white">
            <IconButton name="arrow-left" label="Go back" variant="glass" onClick={() => navigate(-1)} />
            <div className="flex items-center gap-2">
              {plan.source === 'sample' && (
                <span className="rounded-full border border-white/25 bg-black/25 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-white/85 backdrop-blur-md">Sample plan</span>
              )}
            </div>
          </div>
          <div className="absolute inset-x-0 bottom-0 px-5 pb-6 text-white">
            <div className="flex items-center gap-2">
              <span className="rounded-full border border-white/25 bg-black/25 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] backdrop-blur-md">{PLAN_CATEGORY_LABELS[plan.category]}</span>
            </div>
            <h1 className="mt-3 max-w-[340px] font-display text-[32px] font-medium leading-[1.06] tracking-[-0.02em] text-balance">{plan.title}</h1>
            <p className="mt-1.5 text-[13px] text-white/80">{plan.subtitle}</p>
          </div>
        </div>
      </section>

      <main className="space-y-6 px-5 pt-5">
        {/* Key facts */}
        <div className="grid grid-cols-3 gap-2.5">
          <StatBox icon="calendar" value={String(plan.days)} label={plan.days === 1 ? 'day' : 'days'} />
          <StatBox icon="book-open" value={String(new Set(plan.chapters).size)} label="chapters" />
          <StatBox icon="clock" value={`~${Math.max(1, Math.round(totalMinutes / 60))}h`} label="total reading" />
        </div>

        <section>
          <h2 className="font-display text-[21px] font-medium leading-tight text-ink">About this plan</h2>
          <p className="mt-2 text-[15px] leading-[1.75] text-ink2">{plan.description}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Badge tone="sage" icon="book-open">{plan.paceLabel}</Badge>
            <Badge tone={plan.intensity === 'intensive' ? 'clay' : plan.intensity === 'steady' ? 'gold' : 'neutral'}>
              {plan.intensity === 'intensive' ? 'Intensive pace' : plan.intensity === 'steady' ? 'Steady pace' : 'Gentle pace'}
            </Badge>
            <Badge tone="outline">{planCoverageNote(plan)}</Badge>
          </div>
        </section>

        {existing && (
          <Card className="flex items-center gap-3.5 border-forest/20 bg-sage-soft/60 p-4" onClick={() => navigate(`/plans/active/${existing.id}`)}>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-forest text-forest-ink">
              <Icon name="map" className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-semibold text-ink">You already have this plan</p>
              <p className="text-[12px] text-muted">{existing.status === 'paused' ? 'It is paused — pick up where you left off.' : 'Continue to today’s reading.'}</p>
            </div>
            <Icon name="arrow-right" className="h-5 w-5 shrink-0 text-forest dark:text-sage" />
          </Card>
        )}

        {/* Start date */}
        <section className="rounded-[26px] border border-line bg-surface p-4 shadow-card">
          <label className="block">
            <span className="text-[13px] font-semibold text-ink2">When would you like to begin?</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value || app.todayKey)}
              className="mt-2 w-full rounded-2xl border border-line-strong bg-surface px-4 py-3 text-[15px] text-ink focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15"
            />
          </label>
          <div className="mt-3 flex items-start gap-2.5 rounded-2xl bg-surface2 px-3.5 py-3 text-[12.5px] leading-relaxed text-ink2">
            <Icon name="info" className="mt-0.5 h-4 w-4 shrink-0 text-faint" />
            <span>
              Day 1 is {formatMediumDate(fromDateKey(startDate))} and Day {plan.days} falls on {formatMediumDate(fromDateKey(endDate))}. You confirm each day’s reading yourself — nothing is marked complete automatically.
            </span>
          </div>
        </section>

        {/* Schedule preview */}
        <section>
          <div className="mb-2.5 flex items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-[21px] font-medium leading-tight text-ink">Daily readings</h2>
              <p className="text-[12px] text-muted">{plan.days} day{plan.days === 1 ? '' : 's'} · you can read ahead or catch up at your own pace</p>
            </div>
          </div>
          <div className="overflow-hidden rounded-[26px] border border-line bg-surface shadow-card">
            {visibleDays.map((day) => (
              <div key={day.day} className={cx('flex items-start gap-3 px-4 py-3.5', day.day > 1 && 'border-t border-line')}>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface2 font-display text-[13px] font-semibold text-ink2">{day.day}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-faint">
                    Day {day.day} · {formatShortDate(fromDateKey(addDaysKey(startDate, day.day - 1)))}
                  </p>
                  <p className="mt-0.5 text-[13.5px] leading-snug text-ink">{summarizeChapterIds(day.chapters)}</p>
                </div>
                <span className="shrink-0 text-[11.5px] font-medium text-faint">{planDayMinutes(day)} min</span>
              </div>
            ))}
            {schedule.length > 7 && !showAll && (
              <button
                type="button"
                onClick={() => setShowAll(true)}
                className="tap flex w-full items-center justify-center gap-1.5 border-t border-line bg-surface2/60 py-3 text-[13px] font-semibold text-forest dark:text-sage"
              >
                Show all {schedule.length} days <Icon name="chevron-down" className="h-4 w-4" />
              </button>
            )}
            {showAll && schedule.length > 7 && (
              <button
                type="button"
                onClick={() => setShowAll(false)}
                className="tap flex w-full items-center justify-center gap-1.5 border-t border-line bg-surface2/60 py-3 text-[13px] font-semibold text-muted"
              >
                Show fewer <Icon name="chevron-up" className="h-4 w-4" />
              </button>
            )}
          </div>
        </section>

        <p className="text-center text-[12px] text-faint">
          {diffDays(app.todayKey, startDate) === 0 ? 'Starts today' : `Starts ${formatMediumDate(fromDateKey(startDate))}`} · {plan.source === 'sample' ? 'Bundled sample plan' : 'From your content feed'}
        </p>
      </main>

      {/* Sticky action */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line/70 bg-bg/92 px-5 pb-[max(0.9rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-xl">
        <div className="mx-auto w-full max-w-[440px]">
          <Button size="lg" fullWidth icon={starting ? undefined : 'map'} loading={starting} onClick={start}>
            {existing ? 'Start a fresh journey' : `Start plan · ${plan.days} day${plan.days === 1 ? '' : 's'}`}
          </Button>
        </div>
      </div>
    </div>
  )
}

function StatBox({ icon, value, label }: { icon: 'calendar' | 'book-open' | 'clock'; value: string; label: string }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-3 text-center shadow-card">
      <Icon name={icon} className="mx-auto h-4 w-4 text-forest dark:text-sage" />
      <p className="mt-1 font-display text-[22px] font-medium leading-none text-ink">{value}</p>
      <p className="mt-1 text-[11px] text-muted">{label}</p>
    </div>
  )
}

export function PlanNotFound() {
  return (
    <div className="flex items-center gap-2 text-muted">
      <Spinner className="h-4 w-4 animate-spin" /> Loading plan…
    </div>
  )
}
