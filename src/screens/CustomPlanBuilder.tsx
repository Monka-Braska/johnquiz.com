import { useMemo, useState } from 'react'
import { useApp } from '@/store/AppStore'
import { navigate } from '@/lib/router'
import { cx } from '@/lib/utils'
import { addDaysKey, diffDays, formatMediumDate, fromDateKey } from '@/lib/dates'
import { BOOKS, bookChapterIds, describeChapterId, summarizeChapterIds } from '@/lib/bible'
import { describeDuration, generateSchedule, summarizePlanDay } from '@/lib/plans'
import { Icon } from '@/components/ui/Icon'
import { Badge, Button, Card, Field, SegmentedTabs, inputClass } from '@/components/ui/primitives'

type PaceMode = 'days' | 'deadline' | 'perDay'

const inputBase = inputClass

export function CustomPlanBuilder() {
  const app = useApp()
  const [title, setTitle] = useState('My reading journey')
  const [startDate, setStartDate] = useState(app.todayKey)
  const [selected, setSelected] = useState<Set<string>>(() => new Set())
  const [expandedBook, setExpandedBook] = useState<string | null>(null)
  const [testamentFilter, setTestamentFilter] = useState<'ALL' | 'OT' | 'NT'>('ALL')
  const [paceMode, setPaceMode] = useState<PaceMode>('days')
  const [daysInput, setDaysInput] = useState('30')
  const [deadline, setDeadline] = useState(addDaysKey(app.todayKey, 29))
  const [perDay, setPerDay] = useState('3')
  const [error, setError] = useState<string | null>(null)

  const chapters = useMemo(() => {
    const ordered: string[] = []
    for (const book of BOOKS) {
      for (let ch = 1; ch <= book.chapters; ch++) {
        const id = `${book.id}:${ch}`
        if (selected.has(id)) ordered.push(id)
      }
    }
    return ordered
  }, [selected])

  const total = chapters.length

  const resolvedDays = useMemo(() => {
    if (total === 0) return 1
    let raw = 30
    if (paceMode === 'days') raw = Math.floor(Number(daysInput) || 1)
    else if (paceMode === 'deadline') raw = diffDays(startDate, deadline) + 1
    else raw = Math.ceil(total / Math.max(1, Math.floor(Number(perDay) || 1)))
    return Math.max(1, Math.min(raw, total))
  }, [paceMode, daysInput, deadline, startDate, perDay, total])

  const endDate = addDaysKey(startDate, resolvedDays - 1)
  const schedule = useMemo(() => (total > 0 ? generateSchedule(chapters, resolvedDays) : []), [chapters, resolvedDays, total])

  const toggleChapter = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const selectBook = (bookId: string, all: boolean) => {
    const ids = bookChapterIds(bookId)
    setSelected((prev) => {
      const next = new Set(prev)
      if (all) ids.forEach((id) => next.add(id))
      else ids.forEach((id) => next.delete(id))
      return next
    })
  }

  const clearSelection = () => setSelected(new Set())

  const start = () => {
    setError(null)
    if (total === 0) {
      setError('Choose at least one chapter to read.')
      return
    }
    if (!startDate) {
      setError('Choose a start date.')
      return
    }
    if (paceMode === 'deadline' && diffDays(startDate, deadline) < 0) {
      setError('Your finish date needs to be on or after your start date.')
      return
    }
    if (!title.trim()) {
      setError('Give your plan a title.')
      return
    }
    try {
      const id = app.startPlan({
        planId: null,
        title: title.trim(),
        category: 'custom',
        startDate,
        days: resolvedDays,
        chapters,
      })
      app.pushToast({ title: 'Plan started', message: `${title.trim()} · ${total} chapters over ${resolvedDays} day${resolvedDays === 1 ? '' : 's'}.`, tone: 'success', icon: 'map' })
      navigate(`/plans/active/${id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create this plan.')
    }
  }

  const books = BOOKS.filter((b) => testamentFilter === 'ALL' || b.testament === testamentFilter)

  return (
    <div className="space-y-5">
      <Card className="p-4">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-clay-soft text-clay">
            <Icon name="edit" className="h-5 w-5" />
          </div>
          <div>
            <p className="font-display text-[19px] font-medium leading-tight text-ink">Build your own plan</p>
            <p className="mt-0.5 text-[13px] leading-relaxed text-muted">
              Pick books and chapters from anywhere in the Bible, then choose how many days you want to take. Every chapter appears once, in order.
            </p>
          </div>
        </div>
      </Card>

      {/* Step 1 — title & date */}
      <section className="space-y-3">
        <StepHeading n={1} title="Name and date" />
        <Field label="Plan title">
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} placeholder="e.g. The Gospel of John in July" className={inputBase} />
        </Field>
        <Field label="Start date" hint="Day 1 begins on this date">
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={inputBase} />
        </Field>
      </section>

      {/* Step 2 — chapters */}
      <section className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <StepHeading n={2} title="Choose chapters" />
          {total > 0 && (
            <button type="button" onClick={clearSelection} className="tap pb-1 text-[12px] font-semibold text-rose">
              Clear all
            </button>
          )}
        </div>
        <SegmentedTabs<'ALL' | 'OT' | 'NT'>
          size="sm"
          value={testamentFilter}
          onChange={setTestamentFilter}
          options={[
            { value: 'ALL', label: 'All 66' },
            { value: 'OT', label: 'Old Testament' },
            { value: 'NT', label: 'New Testament' },
          ]}
        />
        {total > 0 && (
          <div className="rounded-2xl border border-forest/20 bg-sage-soft/60 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-forest dark:text-sage">
                {total} chapter{total === 1 ? '' : 's'} selected
              </p>
              <button type="button" onClick={() => setExpandedBook(null)} className="text-[11px] font-semibold text-muted">
                Collapse
              </button>
            </div>
            <p className="mt-1 text-[13px] leading-relaxed text-ink2">{summarizeChapterIds(chapters)}</p>
          </div>
        )}
        <div className="overflow-hidden rounded-[24px] border border-line bg-surface shadow-card">
          {books.map((book, idx) => {
            const ids = bookChapterIds(book.id)
            const chosen = ids.filter((id) => selected.has(id)).length
            const open = expandedBook === book.id
            return (
              <div key={book.id} className={cx(idx > 0 && 'border-t border-line')}>
                <div className="flex items-center gap-2 px-4 py-2.5">
                  <button
                    type="button"
                    onClick={() => setExpandedBook(open ? null : book.id)}
                    aria-expanded={open}
                    className="tap flex min-w-0 flex-1 items-center gap-3 py-1 text-left"
                  >
                    <span className={cx('flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold', chosen > 0 ? 'bg-forest text-forest-ink' : 'bg-surface2 text-muted')}>
                      {chosen > 0 ? chosen : book.chapters}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14.5px] font-medium text-ink">{book.name}</span>
                      <span className="text-[11px] text-faint">
                        {book.chapters} chapter{book.chapters === 1 ? '' : 's'}
                        {chosen > 0 ? ` · ${chosen} selected` : ''}
                      </span>
                    </span>
                    <Icon name={open ? 'chevron-up' : 'chevron-down'} className="h-4 w-4 shrink-0 text-faint" />
                  </button>
                  <button
                    type="button"
                    onClick={() => selectBook(book.id, chosen < ids.length)}
                    className={cx(
                      'tap shrink-0 rounded-full px-3 py-1.5 text-[12px] font-semibold',
                      chosen === ids.length ? 'bg-forest text-forest-ink' : 'bg-surface2 text-ink2 hover:bg-surface3',
                    )}
                  >
                    {chosen === ids.length ? 'All ✓' : 'All'}
                  </button>
                </div>
                {open && (
                  <div className="border-t border-line bg-surface2/60 px-4 py-3 animate-fade-in">
                    <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-8">
                      {Array.from({ length: book.chapters }, (_, i) => i + 1).map((ch) => {
                        const id = `${book.id}:${ch}`
                        const active = selected.has(id)
                        return (
                          <button
                            key={ch}
                            type="button"
                            aria-pressed={active}
                            aria-label={`${book.name} chapter ${ch}`}
                            onClick={() => toggleChapter(id)}
                            className={cx(
                              'tap flex h-9 items-center justify-center rounded-xl text-[13px] font-semibold transition-colors',
                              active ? 'bg-forest text-forest-ink' : 'bg-surface text-ink2 hover:bg-surface3',
                            )}
                          >
                            {ch}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </section>

      {/* Step 3 — pace */}
      <section className="space-y-3">
        <StepHeading n={3} title="Set your pace" />
        <SegmentedTabs<PaceMode>
          value={paceMode}
          onChange={setPaceMode}
          options={[
            { value: 'days', label: 'Days' },
            { value: 'deadline', label: 'Finish by' },
            { value: 'perDay', label: 'Per day' },
          ]}
        />
        {paceMode === 'days' && (
          <Field label="Number of days" hint={total > 0 ? `Max ${total}` : 'Choose chapters first'}>
            <div className="flex items-center gap-2">
              {[7, 14, 30, 60, 90].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDaysInput(String(d))}
                  className={cx(
                    'tap h-9 flex-1 rounded-full text-[12px] font-semibold transition-colors',
                    Number(daysInput) === d ? 'bg-forest text-forest-ink' : 'bg-surface2 text-ink2',
                  )}
                >
                  {d}d
                </button>
              ))}
            </div>
            <input type="number" min={1} max={Math.max(1, total)} value={daysInput} onChange={(e) => setDaysInput(e.target.value)} className={cx(inputBase, 'mt-2')} />
          </Field>
        )}
        {paceMode === 'deadline' && (
          <Field label="Finish date" hint={`${formatMediumDate(fromDateKey(startDate))} → ${deadline ? formatMediumDate(fromDateKey(deadline)) : '—'}`}>
            <input type="date" min={startDate} value={deadline} onChange={(e) => setDeadline(e.target.value)} className={inputBase} />
          </Field>
        )}
        {paceMode === 'perDay' && (
          <Field label="Chapters each day" hint="Rounded up to whole days">
            <input type="number" min={1} max={Math.max(1, total)} value={perDay} onChange={(e) => setPerDay(e.target.value)} className={inputBase} />
          </Field>
        )}
        {total > 0 && (
          <div className="rounded-[22px] bg-surface2 p-3.5 text-[13px] leading-relaxed text-ink2">
            <span className="font-semibold text-ink">
              {total} chapter{total === 1 ? '' : 's'} in {resolvedDays} day{resolvedDays === 1 ? '' : 's'}
            </span>{' '}
            ({describeDuration(resolvedDays)}) · about {Math.ceil(total / resolvedDays)} chapter{Math.ceil(total / resolvedDays) === 1 ? '' : 's'} a day.
            <br />
            {formatMediumDate(fromDateKey(startDate))} → {formatMediumDate(fromDateKey(endDate))}
          </div>
        )}
      </section>

      {/* Preview */}
      {schedule.length > 0 && (
        <section className="space-y-3">
          <StepHeading n={4} title="Preview" />
          <div className="overflow-hidden rounded-[24px] border border-line bg-surface shadow-card">
            {schedule.slice(0, 5).map((day) => (
              <div key={day.day} className={cx('flex items-start gap-3 px-4 py-3', day.day > 1 && 'border-t border-line')}>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface2 text-[11px] font-bold text-muted">{day.day}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-faint">
                    Day {day.day} · {formatMediumDate(fromDateKey(addDaysKey(startDate, day.day - 1)))}
                  </p>
                  <p className="text-[13.5px] leading-snug text-ink">{summarizeChapterIds(day.chapters)}</p>
                </div>
                <Badge tone="neutral">{day.chapters.length} ch</Badge>
              </div>
            ))}
            {schedule.length > 5 && (
              <div className="border-t border-line bg-surface2/60 px-4 py-2.5 text-center text-[12px] font-medium text-muted">
                + {schedule.length - 5} more day{schedule.length - 5 === 1 ? '' : 's'} · {summarizeChapterIds(schedule.flatMap((d) => d.chapters)).length > 0 ? 'ends with ' + describeChapterId(schedule[schedule.length - 1].chapters[schedule[schedule.length - 1].chapters.length - 1]) : ''}
              </div>
            )}
          </div>
          {total > 0 && (
            <p className="text-center text-[12px] text-faint">
              Day 1: {summarizePlanDay(schedule[0])}
            </p>
          )}
        </section>
      )}

      {error && <div className="rounded-2xl border border-rose/30 bg-rose-soft px-4 py-3 text-[13px] font-medium text-rose">{error}</div>}

      <div className="sticky bottom-3 z-20 pb-2">
        <Button size="lg" fullWidth icon="map" onClick={start} disabled={total === 0} className="shadow-float">
          Start plan · {total} chapter{total === 1 ? '' : 's'} in {total > 0 ? resolvedDays : 0} day{resolvedDays === 1 ? '' : 's'}
        </Button>
      </div>
    </div>
  )
}

function StepHeading({ n, title }: { n: number; title: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-forest font-display text-[12px] font-semibold text-forest-ink">{n}</span>
      <h2 className="font-display text-[20px] font-medium leading-tight text-ink">{title}</h2>
    </div>
  )
}
