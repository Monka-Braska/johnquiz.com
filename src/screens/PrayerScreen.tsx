import { useMemo, useState } from 'react'
import { useApp } from '@/store/AppStore'
import { navigate } from '@/lib/router'
import { cx } from '@/lib/utils'
import { formatMediumDate, relativeTime } from '@/lib/dates'
import type { PrayerEntry, PrayerType } from '@/types'
import { Icon, type IconName } from '@/components/ui/Icon'
import { Badge, Button, Card, EmptyState, Field, IconButton, PageHeader, SegmentedTabs, Sheet, inputClass } from '@/components/ui/primitives'

const TYPE_META: Record<PrayerType, { label: string; plural: string; icon: IconName; tone: 'rose' | 'sky' | 'gold'; tile: string }> = {
  prayer: { label: 'Prayer', plural: 'Prayers', icon: 'heart', tone: 'rose', tile: 'bg-rose-soft text-rose' },
  request: { label: 'Request', plural: 'Requests', icon: 'send', tone: 'sky', tile: 'bg-sky-soft text-sky' },
  testimony: { label: 'Testimony', plural: 'Testimonies', icon: 'sparkles', tone: 'gold', tile: 'bg-gold-soft text-gold' },
}

const CATEGORIES = ['Morning', 'Evening', 'Family', 'Provision', 'Healing', 'Guidance', 'Church', 'Nation', 'Thanksgiving', 'Confession', 'General']

type Filter = 'all' | PrayerType

interface FormState {
  id: string | null
  type: PrayerType
  category: string
  title: string
  body: string
  date: string
}

export function PrayerScreen() {
  const app = useApp()
  const [filter, setFilter] = useState<Filter>('all')
  const [answeredOnly, setAnsweredOnly] = useState(false)
  const [formOpen, setFormOpen] = useState(false)
  const [form, setForm] = useState<FormState>({ id: null, type: 'prayer', category: 'Morning', title: '', body: '', date: app.todayKey })
  const [formError, setFormError] = useState<string | null>(null)
  const [answerTarget, setAnswerTarget] = useState<PrayerEntry | null>(null)
  const [answerNote, setAnswerNote] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<PrayerEntry | null>(null)

  const prayers = app.data.prayers
  const counts = useMemo(() => {
    const base: Record<Filter, number> = { all: prayers.length, prayer: 0, request: 0, testimony: 0 }
    for (const p of prayers) base[p.type] += 1
    return base
  }, [prayers])

  const visible = useMemo(() => {
    return [...prayers]
      .filter((p) => (filter === 'all' || p.type === filter) && (!answeredOnly || p.answered))
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
  }, [prayers, filter, answeredOnly])

  const answeredCount = prayers.filter((p) => p.answered).length

  const openNew = (type: PrayerType = 'prayer') => {
    setForm({ id: null, type, category: type === 'request' ? 'General' : type === 'testimony' ? 'Thanksgiving' : 'Morning', title: '', body: '', date: app.todayKey })
    setFormError(null)
    setFormOpen(true)
  }

  const openEdit = (entry: PrayerEntry) => {
    setForm({ id: entry.id, type: entry.type, category: entry.category, title: entry.title, body: entry.body, date: entry.date })
    setFormError(null)
    setFormOpen(true)
  }

  const saveForm = () => {
    if (!form.title.trim()) {
      setFormError('Give this entry a short title.')
      return
    }
    if (!form.body.trim()) {
      setFormError('Write your prayer, request or testimony.')
      return
    }
    if (form.id) {
      app.updatePrayer(form.id, {
        type: form.type,
        category: form.category.trim() || 'General',
        title: form.title.trim(),
        body: form.body.trim(),
        date: form.date || app.todayKey,
      })
      app.pushToast({ message: 'Journal entry updated', tone: 'success', icon: 'check' })
    } else {
      app.addPrayer({
        type: form.type,
        category: form.category.trim() || 'General',
        title: form.title.trim(),
        body: form.body.trim(),
        date: form.date || app.todayKey,
      })
      app.pushToast({
        title: form.type === 'testimony' ? 'Testimony recorded' : form.type === 'request' ? 'Prayer request saved' : 'Prayer saved',
        message: 'The Father hears you. Your entry is kept in your journal.',
        tone: 'success',
        icon: 'heart',
      })
    }
    setFormOpen(false)
  }

  const openAnswer = (entry: PrayerEntry) => {
    setAnswerTarget(entry)
    setAnswerNote(entry.answerNote ?? '')
  }

  const saveAnswer = () => {
    if (!answerTarget) return
    app.setPrayerAnswered(answerTarget.id, true, answerNote.trim())
    app.pushToast({ title: 'Ebenezer — God answered!', message: `“${answerTarget.title}” marked as answered.`, tone: 'success', icon: 'check-circle' })
    setAnswerTarget(null)
  }

  const unmarkAnswer = () => {
    if (!answerTarget) return
    app.setPrayerAnswered(answerTarget.id, false)
    app.pushToast({ message: 'Marked as still praying', tone: 'default', icon: 'rotate' })
    setAnswerTarget(null)
  }

  const confirmDelete = () => {
    if (!deleteTarget) return
    app.deletePrayer(deleteTarget.id)
    app.pushToast({ message: 'Entry deleted', tone: 'default', icon: 'trash' })
    setDeleteTarget(null)
  }

  return (
    <div className="pb-nav">
      <PageHeader
        title="Prayer Journal"
        subtitle={`${prayers.length} ${prayers.length === 1 ? 'entry' : 'entries'} · ${answeredCount} answered`}
        onBack={() => navigate('/home')}
        right={<IconButton name="plus" label="New journal entry" variant="surface" onClick={() => openNew()} />}
      />

      <main className="space-y-4 px-5 pt-3">
        {/* Type summary */}
        <div className="grid grid-cols-3 gap-2.5">
          {(['prayer', 'request', 'testimony'] as PrayerType[]).map((type) => {
            const meta = TYPE_META[type]
            return (
              <button
                key={type}
                type="button"
                onClick={() => {
                  setFilter(filter === type ? 'all' : type)
                  setAnsweredOnly(false)
                }}
                className={cx(
                  'tap rounded-[22px] border p-3.5 text-left shadow-card transition-all active:scale-[0.97]',
                  filter === type ? 'border-forest bg-sage-soft/60' : 'border-line bg-surface',
                )}
              >
                <span className={cx('flex h-9 w-9 items-center justify-center rounded-2xl', meta.tile)}>
                  <Icon name={meta.icon} className="h-4 w-4" />
                </span>
                <span className="mt-2 block font-display text-[21px] font-medium leading-none text-ink">{counts[type]}</span>
                <span className="mt-1 block text-[11.5px] font-medium text-muted">{meta.plural}</span>
              </button>
            )
          })}
        </div>

        <div className="flex flex-col gap-2.5">
          <SegmentedTabs<Filter>
            size="sm"
            scrollable
            value={filter}
            onChange={(next) => setFilter(next)}
            options={[
              { value: 'all', label: 'All', count: counts.all },
              { value: 'prayer', label: 'Prayers', count: counts.prayer },
              { value: 'request', label: 'Requests', count: counts.request },
              { value: 'testimony', label: 'Testimonies', count: counts.testimony },
            ]}
          />
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setAnsweredOnly((v) => !v)}
              aria-pressed={answeredOnly}
              className={cx(
                'tap inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold transition-colors',
                answeredOnly ? 'bg-forest text-forest-ink' : 'bg-surface2 text-ink2 hover:bg-surface3',
              )}
            >
              <Icon name="check-circle" className="h-3.5 w-3.5" /> Answered only
            </button>
            <Button size="sm" icon="edit" onClick={() => openNew(filter === 'all' ? 'prayer' : filter)}>
              Write {filter === 'all' ? 'a prayer' : filter === 'request' ? 'a request' : filter === 'testimony' ? 'a testimony' : 'a prayer'}
            </Button>
          </div>
        </div>

        {/* Entries */}
        {visible.length === 0 ? (
          <EmptyState
            icon="heart"
            title={answeredOnly ? 'No answered prayers in this view' : 'Your journal is ready'}
            message={
              answeredOnly
                ? 'When God answers, record it here so you can remember His faithfulness.'
                : 'Pour out your heart to God — prayers, requests and testimonies of His grace are kept here, private to you.'
            }
            action={<Button icon="plus" onClick={() => openNew('prayer')}>Write your first entry</Button>}
          />
        ) : (
          <div className="stagger space-y-3">
            {visible.map((entry) => {
              const meta = TYPE_META[entry.type]
              return (
                <Card key={entry.id} className="p-4">
                  <div className="flex items-start gap-3">
                    <span className={cx('flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl', meta.tile)}>
                      <Icon name={meta.icon} className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone={meta.tone}>{meta.label}</Badge>
                        <Badge tone="neutral">{entry.category}</Badge>
                        {entry.isSample && <Badge tone="outline">Sample</Badge>}
                        {entry.answered && <Badge tone="sage" icon="check">Answered</Badge>}
                      </div>
                      <h2 className="mt-2 font-display text-[20px] font-medium leading-snug text-ink">{entry.title}</h2>
                      <p className="mt-1 whitespace-pre-wrap text-[14px] leading-[1.7] text-ink2">{entry.body}</p>
                      <p className="mt-2 text-[11.5px] text-faint">
                        {formatMediumDate(entry.date)} · written {relativeTime(entry.createdAt)}
                      </p>

                      {entry.answered && (
                        <div className="mt-3 rounded-2xl bg-sage-soft/70 px-3.5 py-3">
                          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-forest dark:text-sage">
                            <Icon name="check-circle" className="h-3.5 w-3.5" /> Answered
                            {entry.answeredAt ? ` · ${formatMediumDate(new Date(entry.answeredAt))}` : ''}
                          </p>
                          <p className="mt-1 text-[13.5px] leading-relaxed text-ink">
                            {entry.answerNote?.trim() ? entry.answerNote : 'God answered this prayer — recorded for remembrance.'}
                          </p>
                        </div>
                      )}

                      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
                        <Button size="sm" variant={entry.answered ? 'soft' : 'primary'} icon={entry.answered ? 'check-circle' : 'check'} onClick={() => openAnswer(entry)}>
                          {entry.answered ? 'Answer note' : 'Mark answered'}
                        </Button>
                        <Button size="sm" variant="ghost" icon="edit" onClick={() => openEdit(entry)}>
                          Edit
                        </Button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(entry)}
                          aria-label={`Delete ${entry.title}`}
                          className="tap ml-auto inline-flex h-9 w-9 items-center justify-center rounded-full text-faint transition-colors hover:bg-rose-soft hover:text-rose"
                        >
                          <Icon name="trash" className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </Card>
              )
            })}
          </div>
        )}

        <p className="pb-2 text-center font-scripture text-[13px] italic text-faint">
          “Be careful for nothing; but in every thing by prayer and supplication with thanksgiving let your requests be made known unto God.” — Philippians 4:6
        </p>
      </main>

      {/* Add / edit sheet */}
      <Sheet
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={form.id ? 'Edit journal entry' : 'New journal entry'}
        subtitle="Private to you on this device — honest words are welcome here."
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button icon="check" onClick={saveForm}>
              {form.id ? 'Save changes' : 'Save entry'}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div>
            <p className="mb-1.5 text-[13px] font-semibold text-ink2">Type</p>
            <SegmentedTabs<PrayerType>
              size="sm"
              value={form.type}
              onChange={(next) => setForm((f) => ({ ...f, type: next }))}
              options={[
                { value: 'prayer', label: 'Prayer', icon: 'heart' },
                { value: 'request', label: 'Request', icon: 'send' },
                { value: 'testimony', label: 'Testimony', icon: 'sparkles' },
              ]}
            />
          </div>
          <Field label="Title">
            <input
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              maxLength={80}
              placeholder={form.type === 'request' ? 'e.g. Wisdom for this week’s decisions' : form.type === 'testimony' ? 'e.g. God provided a need' : 'e.g. A heart that listens'}
              className={inputClass}
            />
          </Field>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Category">
              <select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} className={inputClass}>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Date">
              <input type="date" value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value || app.todayKey }))} className={inputClass} />
            </Field>
          </div>
          <Field label="Your words" hint={`${form.body.length}/1500`}>
            <textarea
              value={form.body}
              onChange={(e) => setForm((f) => ({ ...f, body: e.target.value.slice(0, 1500) }))}
              rows={6}
              placeholder={form.type === 'testimony' ? 'What did God do? Write it down so you never forget…' : 'Father, I bring before You…'}
              className={cx(inputClass, 'resize-none leading-relaxed')}
            />
          </Field>
          {formError && <p className="rounded-2xl bg-rose-soft px-3.5 py-2.5 text-[13px] font-medium text-rose">{formError}</p>}
        </div>
      </Sheet>

      {/* Answered sheet */}
      <Sheet
        open={Boolean(answerTarget)}
        onClose={() => setAnswerTarget(null)}
        title={answerTarget?.answered ? 'Answered prayer' : 'Mark as answered?'}
        subtitle={answerTarget ? `“${answerTarget.title}”` : undefined}
        footer={
          answerTarget ? (
            answerTarget.answered ? (
              <div className="grid grid-cols-2 gap-2.5">
                <Button variant="danger" icon="rotate" onClick={unmarkAnswer}>
                  Still praying
                </Button>
                <Button icon="check" onClick={saveAnswer}>
                  Save answer note
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <Button variant="secondary" onClick={() => setAnswerTarget(null)}>
                  Cancel
                </Button>
                <Button icon="check-circle" onClick={saveAnswer}>
                  Mark answered
                </Button>
              </div>
            )
          ) : undefined
        }
      >
        {answerTarget && (
          <div className="space-y-3">
            <div className="rounded-2xl bg-surface2 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">You prayed</p>
              <p className="mt-1 text-[14px] leading-relaxed text-ink2">{answerTarget.body}</p>
            </div>
            <Field label="How did God answer?" hint="Optional">
              <textarea
                value={answerNote}
                onChange={(e) => setAnswerNote(e.target.value.slice(0, 800))}
                rows={3}
                placeholder="Record His faithfulness here…"
                className={cx(inputClass, 'resize-none leading-relaxed')}
              />
            </Field>
            <p className="text-[12px] leading-relaxed text-muted">
              Answered prayers are kept in your journal and counted in your growth — an Ebenezer stone to remind you of God’s goodness.
            </p>
          </div>
        )}
      </Sheet>

      {/* Delete confirmation */}
      <Sheet
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete this entry?"
        subtitle="This cannot be undone. The entry will be removed from your journal on this device."
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
              Keep it
            </Button>
            <Button variant="danger" icon="trash" onClick={confirmDelete}>
              Delete entry
            </Button>
          </div>
        }
      >
        {deleteTarget && (
          <div className="rounded-2xl bg-surface2 p-4">
            <p className="font-display text-[17px] font-medium text-ink">{deleteTarget.title}</p>
            <p className="mt-1 line-clamp-3 text-[13px] leading-relaxed text-muted">{deleteTarget.body}</p>
          </div>
        )}
      </Sheet>
    </div>
  )
}
