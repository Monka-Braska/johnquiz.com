import { useEffect, useMemo, useState } from 'react'
import { useApp } from '@/store/AppStore'
import { navigate, useRoute } from '@/lib/router'
import { cx } from '@/lib/utils'
import { addDaysKey, formatLongDate, fromDateKey } from '@/lib/dates'
import { pickDevotionalForDate } from '@/data/devotionals'
import { usePassages } from '@/lib/usePassage'
import { getBibleVersion } from '@/lib/bible'
import { shareContent } from '@/lib/share'
import { SacredArt } from '@/components/art/SacredArt'
import { Icon } from '@/components/ui/Icon'
import { Badge, Button, Card, Divider, IconButton, SectionHeader, Spinner } from '@/components/ui/primitives'

export function DevotionalScreen() {
  const app = useApp()
  const route = useRoute()
  const dateKey = route.query.get('date') || app.todayKey
  const isToday = dateKey === app.todayKey
  const devotional = useMemo(() => pickDevotionalForDate(dateKey, app.content.devotionals), [app.content.devotionals, dateKey])
  const completion = app.data.devotionalCompletions[dateKey]
  const completed = Boolean(completion)
  const bookmarked = devotional ? app.data.devotionalBookmarks.includes(devotional.id) : false
  const savedReflection = app.data.reflections[dateKey]
  const [answers, setAnswers] = useState<Record<number, string>>(savedReflection?.answers ?? {})
  const [note, setNote] = useState(savedReflection?.note ?? '')

  useEffect(() => {
    setAnswers(savedReflection?.answers ?? {})
    setNote(savedReflection?.note ?? '')
    // Only reset when the day changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateKey])

  const refs = devotional?.passageRefs ?? []
  const version = getBibleVersion(app.data.settings.translation)
  const { passages, loading: passageLoading, error: passageError } = usePassages(refs)

  if (!devotional) {
    return (
      <div className="px-5">
        <header className="safe-top flex items-center gap-3 py-3.5">
          <IconButton name="arrow-left" label="Go back" variant="surface" onClick={() => navigate('/home')} />
          <h1 className="font-display text-[22px] font-medium text-ink">Devotional</h1>
        </header>
        <Card className="p-6 text-center">
          <p className="text-sm text-muted">No devotional is available for this date.</p>
          <div className="mt-4 flex justify-center">
            <Button onClick={() => navigate('/home')}>Return home</Button>
          </div>
        </Card>
      </div>
    )
  }

  const saveReflection = (nextAnswers: Record<number, string>, nextNote: string) => {
    app.saveReflection(dateKey, { answers: nextAnswers, note: nextNote, updatedAt: new Date().toISOString() })
  }

  const updateAnswer = (index: number, value: string) => {
    const next = { ...answers, [index]: value }
    setAnswers(next)
    saveReflection(next, note)
  }

  const updateNote = (value: string) => {
    setNote(value)
    saveReflection(answers, value)
  }

  const toggleComplete = () => {
    app.toggleDevotionalComplete(dateKey, devotional.id, devotional.estimatedMinutes)
    app.pushToast(
      completed
        ? { message: 'Marked as not completed', tone: 'default', icon: 'rotate' }
        : { title: 'Quiet time complete', message: 'Grace upon grace. Well done for showing up today.', tone: 'success', icon: 'check-circle' },
    )
  }

  const share = async () => {
    const quote = passages[0] ? `“${passages[0].text}” — ${passages[0].label} (${version.code})` : devotional.excerpt
    const result = await shareContent(devotional.title, `${devotional.title} · ${devotional.theme}\n\n${quote}`, `${window.location.origin}${window.location.pathname}#/devotional?date=${dateKey}`)
    app.pushToast({
      message: result === 'copied' ? 'Devotional link copied' : result === 'shared' ? 'Devotional shared' : 'Sharing is not available',
      tone: result === 'failed' ? 'error' : 'success',
      icon: 'share',
    })
  }

  const dateLabel = formatLongDate(fromDateKey(dateKey))

  return (
    <div className="pb-nav">
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="relative h-[300px] w-full">
          <SacredArt variant={devotional.art} className="absolute inset-0 h-full w-full" />
          <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-transparent to-[#0f211b]/90" />
          <div className="safe-top absolute inset-x-0 top-0 flex items-center justify-between px-5 pt-3.5 text-white">
            <IconButton name="arrow-left" label="Go back" variant="glass" onClick={() => navigate(isToday ? '/home' : '/history')} />
            <div className="flex items-center gap-2">
              <IconButton name="share" label="Share devotional" variant="glass" onClick={share} />
              <IconButton
                name="bookmark"
                label={bookmarked ? 'Remove bookmark' : 'Bookmark devotional'}
                variant="glass"
                filled={bookmarked}
                className={bookmarked ? 'text-gold' : ''}
                onClick={() => {
                  app.toggleDevotionalBookmark(devotional.id)
                  app.pushToast({ message: bookmarked ? 'Bookmark removed' : 'Devotional bookmarked', tone: 'success', icon: 'bookmark' })
                }}
              />
            </div>
          </div>
          <div className="absolute inset-x-0 bottom-0 px-5 pb-6 text-white">
            <div className="flex items-center gap-2">
              <span className="rounded-full border border-white/25 bg-black/25 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] backdrop-blur-md">{devotional.theme}</span>
              {devotional.source === 'sample' && (
                <span className="rounded-full border border-white/25 bg-black/25 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-white/80 backdrop-blur-md">Sample</span>
              )}
            </div>
            <h1 className="mt-3 max-w-[330px] font-display text-[32px] font-medium leading-[1.05] tracking-[-0.02em] text-balance">{devotional.title}</h1>
            <p className="mt-2 text-[12px] font-medium uppercase tracking-[0.14em] text-white/75">
              {dateLabel} · {devotional.estimatedMinutes} min read
            </p>
          </div>
        </div>
      </section>

      <main className="space-y-6 px-5 pt-5">
        {/* Date navigation */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => navigate(`/devotional?date=${addDaysKey(dateKey, -1)}`)}
            className="tap inline-flex h-9 items-center gap-1 rounded-full border border-line bg-surface px-3.5 text-[13px] font-semibold text-ink2"
          >
            <Icon name="chevron-left" className="h-4 w-4" /> Previous
          </button>
          <button
            type="button"
            onClick={() => navigate('/history')}
            className="tap inline-flex h-9 items-center gap-1.5 rounded-full bg-surface2 px-3.5 text-[13px] font-semibold text-ink2"
          >
            <Icon name="calendar" className="h-4 w-4" /> {isToday ? 'Devotional history' : 'All days'}
          </button>
          <button
            type="button"
            disabled={dateKey >= app.todayKey}
            onClick={() => navigate(`/devotional?date=${addDaysKey(dateKey, 1)}`)}
            className="tap inline-flex h-9 items-center gap-1 rounded-full border border-line bg-surface px-3.5 text-[13px] font-semibold text-ink2 disabled:opacity-40"
          >
            Next <Icon name="chevron-right" className="h-4 w-4" />
          </button>
        </div>

        {/* Scripture */}
        <section>
          <SectionHeader title="Scripture" subtitle={devotional.scriptureRef} />
          <div className="rounded-[26px] border border-line bg-surface p-5 shadow-card">
            {passageLoading && (
              <div className="flex items-center gap-2 text-sm text-muted">
                <Spinner className="h-4 w-4 animate-spin" /> Opening the passage…
              </div>
            )}
            {passageError && <p className="text-sm text-rose">{passageError}</p>}
            {!passageLoading && !passageError && (
              <div className="space-y-4">
                {passages.map((passage) => (
                  <div key={passage.label}>
                    {passage.verses.map((v) => (
                      <p key={v.verse} className="font-scripture text-[17.5px] leading-[1.8] text-ink">
                        <span className="mr-1.5 align-super font-sans text-[10px] font-bold text-faint">{v.verse}</span>
                        {v.text}
                      </p>
                    ))}
                    <button
                      type="button"
                      onClick={() => navigate(`/bible/read/${passage.verses[0]?.bookId}/${passage.verses[0]?.chapter}${passage.verses[0]?.verse && passage.verses.length === 1 ? `?verse=${passage.verses[0].verse}` : ''}`)}
                      className="tap mt-2 inline-flex items-center gap-1 text-[13px] font-semibold text-forest dark:text-sage"
                    >
                      {passage.label} · Read in Bible <Icon name="chevron-right" className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Teaching */}
        <section>
          <SectionHeader title="Teaching" />
          <div className="space-y-3.5">
            {devotional.teaching.map((para, i) => (
              <p key={i} className="text-[15px] leading-[1.75] text-ink2">
                {para}
              </p>
            ))}
          </div>
        </section>

        <Divider label="Going deeper" />

        {/* Explanation */}
        <section>
          <SectionHeader title="Explanation" subtitle="Understanding the passage" />
          <div className="space-y-3.5">
            {devotional.explanation.map((para, i) => (
              <p key={i} className="text-[15px] leading-[1.75] text-ink2">
                {para}
              </p>
            ))}
          </div>
        </section>

        {/* Application */}
        <section>
          <SectionHeader title="Application" subtitle="Living it out today" />
          <div className="rounded-[26px] bg-sage-soft/70 p-5">
            <ul className="space-y-3">
              {devotional.application.map((item, i) => (
                <li key={i} className="flex gap-3 text-[14.5px] leading-relaxed text-ink">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-forest text-forest-ink">
                    <Icon name="check" className="h-3 w-3" strokeWidth={2.5} />
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Reflection */}
        <section>
          <SectionHeader title="Reflection" subtitle="Saved automatically to this day" />
          <div className="space-y-4">
            {devotional.reflectionQuestions.map((question, i) => (
              <div key={i} className="rounded-[24px] border border-line bg-surface p-4">
                <label className="block">
                  <span className="flex items-start gap-2.5 text-[14.5px] font-medium leading-snug text-ink">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gold-soft font-display text-[13px] font-semibold text-gold">{i + 1}</span>
                    {question}
                  </span>
                  <textarea
                    value={answers[i] ?? ''}
                    onChange={(e) => updateAnswer(i, e.target.value)}
                    rows={3}
                    maxLength={1200}
                    placeholder="Write your thoughts…"
                    className="mt-3 w-full resize-none rounded-2xl border border-line-strong bg-surface2 px-3.5 py-3 text-sm leading-relaxed text-ink placeholder:text-faint focus:border-forest focus:outline-none"
                  />
                </label>
              </div>
            ))}
            <div className="rounded-[24px] border border-line bg-surface p-4">
              <label className="block">
                <span className="text-[13px] font-semibold text-ink2">Additional notes</span>
                <textarea
                  value={note}
                  onChange={(e) => updateNote(e.target.value)}
                  rows={3}
                  maxLength={2000}
                  placeholder="Anything else you want to remember from today…"
                  className="mt-2 w-full resize-none rounded-2xl border border-line-strong bg-surface2 px-3.5 py-3 text-sm leading-relaxed text-ink placeholder:text-faint focus:border-forest focus:outline-none"
                />
              </label>
            </div>
          </div>
        </section>

        {/* Prayer */}
        <section>
          <div className="rounded-[26px] bg-forest p-5 text-forest-ink shadow-card">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/65">
              <Icon name="heart" className="h-3.5 w-3.5" /> Prayer
            </div>
            <p className="mt-3 font-scripture text-[17px] leading-[1.75] text-white/95">{devotional.prayer}</p>
          </div>
        </section>

        {/* Challenge */}
        <section>
          <div className="rounded-[26px] border border-clay/20 bg-clay-soft p-5">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-clay">
              <Icon name="target" className="h-3.5 w-3.5" /> Today’s challenge
            </div>
            <p className="mt-2 text-[15px] leading-relaxed text-ink">{devotional.challenge}</p>
          </div>
        </section>

        {/* Actions */}
        <section className="space-y-3 pb-2">
          <Button
            variant={completed ? 'secondary' : 'primary'}
            size="lg"
            fullWidth
            icon={completed ? 'check-circle' : 'check'}
            onClick={toggleComplete}
          >
            {completed ? 'Completed — tap to undo' : 'Mark as complete'}
          </Button>
          <Button variant={completed ? 'soft' : 'gold'} size="lg" fullWidth icon="sunrise" onClick={() => navigate(`/devotional/quiet?date=${dateKey}`)}>
            {completed ? 'Revisit Quiet Time' : 'Enter Quiet Time Mode'}
          </Button>
          <p className="pt-1 text-center text-xs text-faint">
            {completed ? `Completed ${app.data.devotionalCompletions[dateKey]?.completedAt ? formatLongDate(new Date(completion.completedAt)) : ''}` : 'Quiet Time Mode walks you through this devotional step by step.'}
          </p>
        </section>
      </main>
    </div>
  )
}
