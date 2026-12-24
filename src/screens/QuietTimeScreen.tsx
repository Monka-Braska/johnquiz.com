import { useEffect, useMemo, useState } from 'react'
import { useApp } from '@/store/AppStore'
import { navigate, useRoute } from '@/lib/router'
import { cx } from '@/lib/utils'
import { formatLongDate, fromDateKey } from '@/lib/dates'
import { pickDevotionalForDate } from '@/data/devotionals'
import { usePassages } from '@/lib/usePassage'
import { SacredArt } from '@/components/art/SacredArt'
import { Icon } from '@/components/ui/Icon'
import { Button, IconButton, ProgressBar, Spinner } from '@/components/ui/primitives'

const STEP_LABELS = ['Stillness', 'Scripture', 'Teaching', 'Reflection', 'Prayer', 'Complete']

export function QuietTimeScreen() {
  const app = useApp()
  const route = useRoute()
  const dateKey = route.query.get('date') || app.todayKey
  const devotional = useMemo(() => pickDevotionalForDate(dateKey, app.content.devotionals), [app.content.devotionals, dateKey])
  const saved = app.data.reflections[dateKey]
  const [step, setStep] = useState(0)
  const [answers, setAnswers] = useState<Record<number, string>>(saved?.answers ?? {})
  const [note, setNote] = useState(saved?.note ?? '')
  const [comfort, setComfort] = useState(app.data.settings.quietTimeComfortMode)
  const completed = Boolean(app.data.devotionalCompletions[dateKey])
  const refs = devotional?.passageRefs ?? []
  const { passages, loading, error } = usePassages(refs)

  // Scroll to top when step changes.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [step])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') navigate(`/devotional?date=${dateKey}`)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dateKey])

  if (!devotional) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-bg px-6 text-center">
        <p className="text-sm text-muted">No devotional is available for this date.</p>
        <Button onClick={() => navigate('/home')}>Return home</Button>
      </div>
    )
  }

  const persist = (nextAnswers: Record<number, string>, nextNote: string) => {
    app.saveReflection(dateKey, { answers: nextAnswers, note: nextNote, updatedAt: new Date().toISOString() })
  }

  const finish = () => {
    if (!completed) {
      app.toggleDevotionalComplete(dateKey, devotional.id, devotional.estimatedMinutes)
      app.pushToast({
        title: 'Quiet time complete',
        message: `You spent time in God’s Word today. ${devotional.estimatedMinutes} minutes with the Father.`,
        tone: 'success',
        icon: 'sunrise',
      })
    }
    setStep(5)
  }

  const dateLabel = formatLongDate(fromDateKey(dateKey))
  const isLast = step === 5
  const answeredCount = Object.values(answers).filter((v) => v.trim().length > 0).length

  return (
    <div className="relative min-h-dvh bg-bg">
      {/* Top bar */}
      <header className="safe-top sticky top-0 z-30 border-b border-line/60 bg-bg/90 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-[480px] items-center gap-3 px-4 py-3">
          <IconButton name="x" label="Exit quiet time" variant="soft" size="sm" onClick={() => navigate(`/devotional?date=${dateKey}`)} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] font-semibold uppercase tracking-[0.16em] text-faint">Quiet Time · {STEP_LABELS[step]}</p>
            <p className="truncate font-display text-[16px] font-medium leading-tight text-ink">{devotional.title}</p>
          </div>
          <span className="rounded-full bg-surface2 px-2.5 py-1 text-[11px] font-semibold text-muted">
            {step + 1} / {STEP_LABELS.length}
          </span>
        </div>
        <ProgressBar value={((step + 1) / STEP_LABELS.length) * 100} className="h-1 rounded-none" />
      </header>

      <main className={cx('mx-auto flex min-h-[calc(100dvh-64px)] w-full max-w-[480px] flex-col px-5 pb-spotify-safe pt-6', comfort && 'px-6')}>
        {/* Step 0 — Stillness */}
        {step === 0 && (
          <div className="flex flex-1 flex-col animate-fade-up">
            <div className="relative overflow-hidden rounded-[30px] shadow-card">
              <div className="relative h-[230px]">
                <SacredArt variant={devotional.art} className="absolute inset-0 h-full w-full" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0f211b]/85 via-transparent to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-5 text-white">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/70">{devotional.theme}</p>
                  <h1 className="mt-1 font-display text-[28px] font-medium leading-[1.08]">{devotional.title}</h1>
                </div>
              </div>
            </div>
            <div className="mt-6 flex-1">
              <p className="text-center text-[12px] font-semibold uppercase tracking-[0.2em] text-faint">{dateLabel}</p>
              <h2 className="mt-3 text-center font-display text-[25px] font-medium leading-snug tracking-[-0.01em] text-ink text-balance">
                Be still, and know that I am God.
              </h2>
              <p className="mt-1 text-center font-scripture text-[13px] italic text-muted">Psalm 46:10</p>
              <div className="mt-6 rounded-[24px] border border-line bg-surface p-4">
                <p className="text-sm leading-relaxed text-ink2">
                  Take a slow breath. Put down whatever you are carrying for the next few minutes. You are not here to perform — only to be with your Father. When you are ready, begin.
                </p>
                <label className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-surface2 px-3.5 py-2.5">
                  <span className="text-[13px] font-medium text-ink2">Comfortable reading layout</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={comfort}
                    aria-label="Comfortable reading layout"
                    onClick={() => setComfort((v) => !v)}
                    className={cx('tap relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors', comfort ? 'bg-forest' : 'bg-surface3')}
                  >
                    <span className={cx('inline-block h-4.5 w-4.5 rounded-full bg-white shadow-sm transition-transform', comfort ? 'translate-x-[22px]' : 'translate-x-1')} style={{ height: 18, width: 18 }} />
                  </button>
                </label>
              </div>
            </div>
            <div className="mt-6 space-y-2.5">
              <Button size="lg" fullWidth icon="arrow-right" onClick={() => setStep(1)}>
                Begin with Scripture
              </Button>
              <button type="button" onClick={() => navigate(`/devotional?date=${dateKey}`)} className="tap w-full py-2 text-center text-[13px] font-semibold text-muted">
                Read devotional instead
              </button>
            </div>
          </div>
        )}

        {/* Step 1 — Scripture */}
        {step === 1 && (
          <div className="flex flex-1 flex-col animate-fade-up">
            <p className="text-[12px] font-semibold uppercase tracking-[0.2em] text-faint">Read slowly</p>
            <h1 className="mt-1.5 font-display text-[27px] font-medium leading-tight tracking-[-0.01em] text-ink">{devotional.scriptureRef}</h1>
            <div className="mt-5 rounded-[28px] border border-line bg-surface p-5 shadow-card">
              {loading && (
                <div className="flex items-center gap-2 py-4 text-sm text-muted">
                  <Spinner className="h-4 w-4 animate-spin" /> Opening the passage…
                </div>
              )}
              {error && <p className="text-sm text-rose">{error}</p>}
              {!loading &&
                !error &&
                passages.map((passage) => (
                  <div key={passage.label} className="space-y-4">
                    {passage.verses.map((v) => (
                      <p key={`${passage.label}-${v.verse}`} className="font-scripture text-[19px] leading-[1.85] text-ink">
                        <span className="mr-1.5 align-super font-sans text-[10px] font-bold text-faint">{v.verse}</span>
                        {v.text}
                      </p>
                    ))}
                  </div>
                ))}
            </div>
            <div className="mt-4 rounded-[22px] bg-sage-soft/70 px-4 py-3.5">
              <p className="text-[13.5px] leading-relaxed text-ink">
                <span className="font-semibold">Pause.</span> Read the passage a second time. Which word or phrase catches your attention? Hold it before God for a moment.
              </p>
            </div>
            <div className="mt-auto space-y-2.5 pt-6">
              <Button size="lg" fullWidth icon="arrow-right" onClick={() => setStep(2)}>
                Continue to teaching
              </Button>
              <Button variant="ghost" fullWidth icon="arrow-left" onClick={() => setStep(0)}>
                Back
              </Button>
            </div>
          </div>
        )}

        {/* Step 2 — Teaching */}
        {step === 2 && (
          <div className="flex flex-1 flex-col animate-fade-up">
            <p className="text-[12px] font-semibold uppercase tracking-[0.2em] text-faint">Sit with the truth</p>
            <h1 className="mt-1.5 font-display text-[27px] font-medium leading-tight tracking-[-0.01em] text-ink">{devotional.theme}</h1>
            <div className="mt-5 space-y-4">
              {devotional.teaching.map((para, i) => (
                <p key={`t-${i}`} className="text-[15.5px] leading-[1.8] text-ink2">
                  {para}
                </p>
              ))}
            </div>
            <div className="mt-5 rounded-[26px] bg-surface2 p-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-faint">Going deeper</p>
              <div className="mt-2.5 space-y-3">
                {devotional.explanation.map((para, i) => (
                  <p key={`e-${i}`} className="text-[14.5px] leading-[1.75] text-ink2">
                    {para}
                  </p>
                ))}
              </div>
            </div>
            <div className="mt-5 space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-faint">Apply it</p>
              {devotional.application.map((item, i) => (
                <div key={i} className="flex gap-3 text-[14.5px] leading-relaxed text-ink">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-forest text-forest-ink">
                    <Icon name="check" className="h-3 w-3" strokeWidth={2.5} />
                  </span>
                  <span>{item}</span>
                </div>
              ))}
            </div>
            <div className="mt-auto space-y-2.5 pt-6">
              <Button size="lg" fullWidth icon="arrow-right" onClick={() => setStep(3)}>
                Reflect with God
              </Button>
              <Button variant="ghost" fullWidth icon="arrow-left" onClick={() => setStep(1)}>
                Back to Scripture
              </Button>
            </div>
          </div>
        )}

        {/* Step 3 — Reflection */}
        {step === 3 && (
          <div className="flex flex-1 flex-col animate-fade-up">
            <p className="text-[12px] font-semibold uppercase tracking-[0.2em] text-faint">Reflection</p>
            <h1 className="mt-1.5 font-display text-[27px] font-medium leading-tight tracking-[-0.01em] text-ink">What is God saying to you?</h1>
            <p className="mt-2 text-sm leading-relaxed text-muted">There are no wrong answers. Your reflections are saved to this day automatically.</p>
            <div className="mt-5 space-y-4">
              {devotional.reflectionQuestions.map((question, i) => (
                <div key={i} className="rounded-[24px] border border-line bg-surface p-4">
                  <label className="block">
                    <span className="flex items-start gap-2.5 text-[14.5px] font-medium leading-snug text-ink">
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gold-soft font-display text-[13px] font-semibold text-gold">{i + 1}</span>
                      {question}
                    </span>
                    <textarea
                      value={answers[i] ?? ''}
                      onChange={(e) => {
                        const next = { ...answers, [i]: e.target.value }
                        setAnswers(next)
                        persist(next, note)
                      }}
                      rows={3}
                      maxLength={1200}
                      placeholder="Lord, here is my heart…"
                      className="mt-3 w-full resize-none rounded-2xl border border-line-strong bg-surface2 px-3.5 py-3 text-[15px] leading-relaxed text-ink placeholder:text-faint focus:border-forest focus:outline-none"
                    />
                  </label>
                </div>
              ))}
              <div className="rounded-[24px] border border-line bg-surface p-4">
                <label className="block">
                  <span className="text-[13px] font-semibold text-ink2">A prayer or note in your own words</span>
                  <textarea
                    value={note}
                    onChange={(e) => {
                      setNote(e.target.value)
                      persist(answers, e.target.value)
                    }}
                    rows={3}
                    maxLength={2000}
                    placeholder="Write freely…"
                    className="mt-2 w-full resize-none rounded-2xl border border-line-strong bg-surface2 px-3.5 py-3 text-[15px] leading-relaxed text-ink placeholder:text-faint focus:border-forest focus:outline-none"
                  />
                </label>
              </div>
            </div>
            <div className="mt-auto space-y-2.5 pt-6">
              <Button size="lg" fullWidth icon="arrow-right" onClick={() => setStep(4)}>
                Move to prayer
              </Button>
              <Button variant="ghost" fullWidth icon="arrow-left" onClick={() => setStep(2)}>
                Back
              </Button>
            </div>
          </div>
        )}

        {/* Step 4 — Prayer & challenge */}
        {step === 4 && (
          <div className="flex flex-1 flex-col animate-fade-up">
            <p className="text-[12px] font-semibold uppercase tracking-[0.2em] text-faint">Prayer</p>
            <h1 className="mt-1.5 font-display text-[27px] font-medium leading-tight tracking-[-0.01em] text-ink">Let us pray together</h1>
            <div className="relative mt-5 overflow-hidden rounded-[28px] bg-forest p-6 text-forest-ink shadow-card">
              <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/5" aria-hidden="true" />
              <Icon name="quote" className="h-6 w-6 text-white/40" />
              <p className="relative mt-3 font-scripture text-[18px] leading-[1.8] text-white/95">{devotional.prayer}</p>
            </div>
            <div className="mt-5 rounded-[26px] border border-clay/20 bg-clay-soft p-5">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-clay">
                <Icon name="target" className="h-3.5 w-3.5" /> Take it with you
              </div>
              <p className="mt-2 text-[15px] leading-relaxed text-ink">{devotional.challenge}</p>
            </div>
            {answeredCount > 0 && (
              <p className="mt-4 inline-flex items-center gap-1.5 text-[12px] font-medium text-muted">
                <Icon name="note" className="h-3.5 w-3.5" /> {answeredCount} reflection {answeredCount === 1 ? 'answer' : 'answers'} saved for today
              </p>
            )}
            <div className="mt-auto space-y-2.5 pt-6">
              <Button variant="gold" size="lg" fullWidth icon="check-circle" onClick={finish}>
                Complete Quiet Time
              </Button>
              <Button variant="ghost" fullWidth icon="arrow-left" onClick={() => setStep(3)}>
                Back to reflection
              </Button>
            </div>
          </div>
        )}

        {/* Step 5 — Complete */}
        {step === 5 && (
          <div className="flex flex-1 flex-col items-center justify-center py-8 text-center animate-scale-in">
            <div className="relative flex h-24 w-24 items-center justify-center rounded-full bg-forest text-forest-ink shadow-float">
              <Icon name="sunrise" className="h-10 w-10" />
            </div>
            <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.2em] text-faint">{dateLabel}</p>
            <h1 className="mt-2 font-display text-[30px] font-medium leading-tight tracking-[-0.015em] text-ink">Quiet time complete</h1>
            <p className="mt-2 max-w-[300px] text-[14.5px] leading-relaxed text-muted">
              “{devotional.excerpt}”
            </p>
            <div className="mt-6 grid w-full grid-cols-3 gap-2.5">
              <div className="rounded-2xl border border-line bg-surface p-3">
                <p className="font-display text-[22px] font-medium text-ink">{devotional.estimatedMinutes}</p>
                <p className="text-[11px] text-muted">minutes</p>
              </div>
              <div className="rounded-2xl border border-line bg-surface p-3">
                <p className="font-display text-[22px] font-medium text-ink">{answeredCount}</p>
                <p className="text-[11px] text-muted">reflections</p>
              </div>
              <div className="rounded-2xl border border-line bg-surface p-3">
                <p className="font-display text-[22px] font-medium text-ink">{devotional.challenge ? 1 : 0}</p>
                <p className="text-[11px] text-muted">challenge</p>
              </div>
            </div>
            <div className="mt-6 w-full rounded-[24px] border border-line bg-surface2 p-4 text-left">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-faint">Carry into your day</p>
              <p className="mt-1.5 text-[14px] leading-relaxed text-ink2">{devotional.challenge}</p>
            </div>
            <div className="mt-6 w-full space-y-2.5">
              <Button size="lg" fullWidth icon="home" onClick={() => navigate('/home')}>
                Return home
              </Button>
              <Button variant="secondary" fullWidth icon="heart" onClick={() => navigate('/prayer')}>
                Write in prayer journal
              </Button>
              <button type="button" onClick={() => setStep(3)} className="tap w-full py-2 text-[13px] font-semibold text-muted">
                Revisit my reflections
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
