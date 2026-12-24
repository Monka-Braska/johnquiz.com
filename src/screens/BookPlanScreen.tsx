import { useMemo, useState } from 'react'
import { useApp } from '@/store/AppStore'
import { navigate, useRoute } from '@/lib/router'
import { cx } from '@/lib/utils'
import { addDaysKey, formatMediumDate, formatShortDate, fromDateKey } from '@/lib/dates'
import { BOOK_BY_ID, displayBookName, summarizeChapterIds } from '@/lib/bible'
import { generateSchedule, planDayMinutes } from '@/lib/plans'
import { buildBookPlanDefinition, defaultDaysForBook } from '@/data/plans'
import { SacredArt } from '@/components/art/SacredArt'
import { Icon } from '@/components/ui/Icon'
import { Badge, Button, EmptyState, IconButton, SegmentedTabs } from '@/components/ui/primitives'

export function BookPlanScreen() {
  const app = useApp()
  const route = useRoute()
  const bookId = route.segments[2] ?? ''
  const book = BOOK_BY_ID.get(bookId)
  const queryDays = Number(route.query.get('days') ?? '0')
  const initialDays = book ? Math.max(1, Math.min(queryDays || defaultDaysForBook(book), book.chapters)) : 1
  const [days, setDays] = useState(initialDays)
  const [startDate, setStartDate] = useState(app.todayKey)
  const [mode, setMode] = useState<'days' | 'perDay'>('days')

  const plan = useMemo(() => (book ? buildBookPlanDefinition(book.id, days) : null), [book, days])
  const schedule = useMemo(() => (plan ? generateSchedule(plan.chapters, plan.days) : []), [plan])
  const endDate = addDaysKey(startDate, Math.max(0, (plan?.days ?? 1) - 1))

  if (!book || !plan) {
    return (
      <div className="min-h-dvh bg-bg px-5">
        <header className="safe-top flex items-center gap-3 py-3.5">
          <IconButton name="arrow-left" label="Go back" variant="surface" onClick={() => navigate('/plans?tab=books')} />
          <h1 className="font-display text-[22px] font-medium text-ink">Book plan</h1>
        </header>
        <EmptyState icon="book" title="Book not found" message="Choose a book of the Bible to build a reading plan." action={<Button onClick={() => navigate('/plans?tab=books')}>Browse books</Button>} />
      </div>
    )
  }

  const suggested = defaultDaysForBook(book)
  const perDay = Math.max(1, Math.floor(Number(route.query.get('perDay') ?? '0') || 0))
  const minDays = 1
  const maxDays = book.chapters
  const chapterCount = book.chapters

  const setDaysSafe = (value: number) => {
    setMode('days')
    setDays(Math.max(minDays, Math.min(Math.floor(value) || 1, maxDays)))
  }

  const start = () => {
    try {
      const id = app.startPlan({
        planId: null,
        title: plan.title,
        category: 'book',
        startDate,
        days: plan.days,
        chapters: plan.chapters,
      })
      app.pushToast({ title: 'Book plan started', message: `${plan.title} · Day 1 on ${formatMediumDate(fromDateKey(startDate))}.`, tone: 'success', icon: 'book' })
      navigate(`/plans/active/${id}`)
    } catch (err) {
      app.pushToast({ message: err instanceof Error ? err.message : 'Unable to start this plan.', tone: 'error', icon: 'alert-circle' })
    }
  }

  const presets = Array.from(new Set([suggested, Math.max(7, Math.round(chapterCount / 3)), Math.ceil(chapterCount / 2), chapterCount])).filter(
    (d) => d >= 1 && d <= chapterCount,
  )

  return (
    <div className="min-h-dvh bg-bg pb-32">
      <section className="relative">
        <div className="relative h-[230px] w-full">
          <SacredArt variant={plan.art} className="absolute inset-0 h-full w-full" />
          <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-transparent to-[#0f211b]/90" />
          <div className="safe-top absolute inset-x-0 top-0 flex items-center justify-between px-5 pt-3.5 text-white">
            <IconButton name="arrow-left" label="Go back" variant="glass" onClick={() => navigate('/plans?tab=books')} />
            <span className="rounded-full border border-white/25 bg-black/25 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-white/85 backdrop-blur-md">
              {book.testament === 'OT' ? 'Old Testament' : 'New Testament'} · Book plan
            </span>
          </div>
          <div className="absolute inset-x-0 bottom-0 px-5 pb-5 text-white">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/70">Read every chapter of</p>
            <h1 className="font-display text-[32px] font-medium leading-tight tracking-[-0.02em]">{book.name}</h1>
            <p className="text-[13px] text-white/80">{book.chapters} chapter{book.chapters === 1 ? '' : 's'} · {book.verses.toLocaleString()} verses</p>
          </div>
        </div>
      </section>

      <main className="space-y-5 px-5 pt-5">
        {/* Duration control */}
        <section className="rounded-[26px] border border-line bg-surface p-4 shadow-card">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">Choose your pace</p>
              <h2 className="mt-0.5 font-display text-[22px] font-medium leading-tight text-ink">{plan.title}</h2>
              <p className="mt-0.5 text-[12.5px] text-muted">{plan.paceLabel} · about {planDayMinutes(schedule[0] ?? { day: 1, chapters: [] })} min on day 1</p>
            </div>
            <Badge tone={plan.intensity === 'gentle' ? 'sage' : plan.intensity === 'steady' ? 'gold' : 'clay'}>
              {plan.intensity === 'gentle' ? 'Gentle' : plan.intensity === 'steady' ? 'Steady' : 'Intensive'}
            </Badge>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {presets.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDaysSafe(d)}
                className={cx(
                  'tap rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-colors',
                  days === d ? 'bg-forest text-forest-ink' : 'bg-surface2 text-ink2 hover:bg-surface3',
                )}
              >
                {d === chapterCount ? `${d} days · 1 a day` : `${d} day${d === 1 ? '' : 's'}`}
              </button>
            ))}
          </div>

          <div className="mt-4">
            <div className="flex items-baseline justify-between">
              <label htmlFor="book-plan-days" className="text-[13px] font-semibold text-ink2">
                Days to finish
              </label>
              <span className="font-display text-[20px] font-medium text-ink">
                {days} day{days === 1 ? '' : 's'}
              </span>
            </div>
            <input
              id="book-plan-days"
              type="range"
              min={minDays}
              max={maxDays}
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="mt-2 w-full"
            />
            <div className="mt-1 flex items-center justify-between text-[11px] text-faint">
              <span>1 day (intensive)</span>
              <span>{maxDays} days (1 chapter a day)</span>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <IconButton name="minus" label="One day fewer" variant="soft" onClick={() => setDaysSafe(days - 1)} />
              <input
                type="number"
                min={minDays}
                max={maxDays}
                value={days}
                onChange={(e) => setDaysSafe(Number(e.target.value))}
                className="h-10 w-20 rounded-2xl border border-line-strong bg-surface px-3 text-center text-[15px] font-semibold text-ink focus:border-forest focus:outline-none"
                aria-label="Number of days"
              />
              <IconButton name="plus" label="One day more" variant="soft" onClick={() => setDaysSafe(days + 1)} />
              <SegmentedTabs<'days' | 'perDay'>
                size="sm"
                className="ml-auto"
                value={mode}
                onChange={(next) => {
                  setMode(next)
                  if (next === 'perDay') setDays(Math.max(1, Math.ceil(chapterCount / 3)))
                }}
                options={[
                  { value: 'days', label: 'Days' },
                  { value: 'perDay', label: '3 / day' },
                ]}
              />
            </div>
            {mode === 'perDay' && (
              <p className="mt-2 text-[12px] text-muted">
                Reading about {Math.max(1, Math.ceil(chapterCount / days))} chapters each day finishes {book.name} in {days} day{days === 1 ? '' : 's'}.
                {perDay > 0 ? '' : ''}
              </p>
            )}
          </div>
        </section>

        {/* Start date */}
        <section className="rounded-[26px] border border-line bg-surface p-4 shadow-card">
          <label className="block">
            <span className="text-[13px] font-semibold text-ink2">Start date</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value || app.todayKey)}
              className="mt-2 w-full rounded-2xl border border-line-strong bg-surface px-4 py-3 text-[15px] text-ink focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15"
            />
          </label>
          <p className="mt-2.5 text-[12.5px] leading-relaxed text-muted">
            {formatMediumDate(fromDateKey(startDate))} → {formatMediumDate(fromDateKey(endDate))} · {chapterCount} chapter{chapterCount === 1 ? '' : 's'} in {days} day{days === 1 ? '' : 's'}
          </p>
        </section>

        {/* Preview */}
        <section>
          <div className="mb-2.5 flex items-end justify-between">
            <div>
              <h2 className="font-display text-[21px] font-medium leading-tight text-ink">Your daily readings</h2>
              <p className="text-[12px] text-muted">Every chapter of {displayBookName(book.id)} appears once, in order</p>
            </div>
          </div>
          <div className="max-h-[380px] overflow-y-auto rounded-[26px] border border-line bg-surface shadow-card no-scrollbar">
            {schedule.map((day) => (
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
          </div>
        </section>

        <div className="flex items-start gap-2.5 rounded-2xl bg-surface2 px-4 py-3 text-[12.5px] leading-relaxed text-ink2">
          <Icon name="info" className="mt-0.5 h-4 w-4 shrink-0 text-faint" />
          <span>Completion is always in your hands — mark each day as you finish it. You can pause, restart or adjust your start date at any time.</span>
        </div>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line/70 bg-bg/92 px-5 pb-[max(0.9rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-xl">
        <div className="mx-auto w-full max-w-[440px]">
          <Button size="lg" fullWidth icon="map" onClick={start}>
            Start {book.name} in {days} day{days === 1 ? '' : 's'}
          </Button>
        </div>
      </div>
    </div>
  )
}
