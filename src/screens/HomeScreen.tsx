import { useMemo } from 'react'
import { useApp } from '@/store/AppStore'
import { navigate } from '@/lib/router'
import { cx, hashString, truncate } from '@/lib/utils'
import { addDaysKey, diffDays, formatLongDate, formatShortDate, fromDateKey, greetingForHour, toDateKey } from '@/lib/dates'
import { pickDevotionalForDate } from '@/data/devotionals'
import { dailyVerseForDate } from '@/data/dailyVerses'
import { computeGrowthStats, hasAnyActivity } from '@/lib/growth'
import { getNextIncompleteDay, getPlanProgress, summarizePlanDay } from '@/lib/plans'
import { dailyQuizSeed, pickDailyQuiz } from '@/lib/quiz'
import { usePassage } from '@/lib/usePassage'
import { formatReferenceLabel, getBibleVersion, parseReference } from '@/lib/bible'
import { useSpotify } from '@/store/SpotifyStore'
import { useLocalMusic } from '@/store/LocalMusicStore'
import { shareContent } from '@/lib/share'
import { SacredArt } from '@/components/art/SacredArt'
import { Icon, type IconName } from '@/components/ui/Icon'
import { Badge, Button, Card, ProgressBar, ProgressRing, SectionHeader } from '@/components/ui/primitives'

const INSPIRATIONS = [
  { title: 'You are not what you do; you are who God says you are.', body: 'Let your identity rest in His love today, not in your performance.' },
  { title: 'Small and faithful is still holy.', body: 'A few quiet minutes with God can steady an entire day.' },
  { title: 'God’s mercies are new every morning.', body: 'Whatever yesterday held, today begins with fresh grace.' },
  { title: 'You do not walk alone.', body: 'The Shepherd goes before you and makes a way in the wilderness.' },
  { title: 'Let the Word dwell in you richly.', body: 'Read slowly. Listen carefully. Obey joyfully.' },
  { title: 'Prayer is simply coming home.', body: 'You never need to tidy your heart before bringing it to God.' },
  { title: 'The race is run one step at a time.', body: 'Fix your eyes on Jesus and keep walking with Him today.' },
]

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'S'
  return (parts[0][0] + (parts[1]?.[0] ?? '')).toUpperCase()
}

export function HomeScreen() {
  const app = useApp()
  const spotify = useSpotify()
  const localMusic = useLocalMusic()
  const { profile, todayKey, data } = app
  const version = getBibleVersion(data.settings.translation)
  const now = useMemo(() => new Date(), [todayKey])
  const greeting = greetingForHour(now.getHours())

  const devotional = useMemo(() => pickDevotionalForDate(todayKey, app.content.devotionals), [app.content.devotionals, todayKey])
  const completedToday = Boolean(data.devotionalCompletions[todayKey])
  const stats = useMemo(() => computeGrowthStats(data, todayKey), [data, todayKey])

  const seedVerse = dailyVerseForDate(todayKey)
  const { passage: versePassage } = usePassage(seedVerse.ref)

  const plans = data.plans
  const focusPlan = plans.find((p) => p.status === 'active') ?? plans.find((p) => p.status === 'paused') ?? null
  const focusProgress = focusPlan ? getPlanProgress(focusPlan, todayKey) : null
  const focusNextDay = focusPlan ? getNextIncompleteDay(focusPlan) : null

  const continueTarget = data.readerPosition
    ? { bookId: data.readerPosition.bookId, chapter: data.readerPosition.chapter }
    : data.recentPassages[0]
      ? { bookId: data.recentPassages[0].bookId, chapter: data.recentPassages[0].chapter }
      : { bookId: 'john', chapter: 1 }
  const continueRef = formatReferenceLabel({ bookId: continueTarget.bookId, chapter: continueTarget.chapter })

  const dailyQuestions = useMemo(() => pickDailyQuiz(app.content.questions, todayKey), [app.content.questions, todayKey])
  const dailyAttempt = data.dailyQuiz[todayKey] ? data.quizAttempts.find((a) => a.id === data.dailyQuiz[todayKey]) : undefined

  const weekDots = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const key = addDaysKey(todayKey, i - 6)
      return {
        key,
        label: formatShortDate(fromDateKey(key)).split(' ')[0][0],
        active: hasAnyActivity(data.activity[key]),
        isToday: key === todayKey,
      }
    })
  }, [data.activity, todayKey])

  const inspiration = INSPIRATIONS[hashString(todayKey) % INSPIRATIONS.length]
  const journalCount = data.prayers.length
  const answeredCount = data.prayers.filter((p) => p.answered).length

  const shareVerse = async () => {
    if (!versePassage) return
    const result = await shareContent(versePassage.label, `“${versePassage.text}” — ${versePassage.label} (${version.code})`)
    app.pushToast({
      message: result === 'copied' ? 'Verse copied to clipboard' : result === 'shared' ? 'Verse shared' : 'Sharing is not available',
      tone: result === 'failed' ? 'error' : 'success',
      icon: 'share',
    })
  }

  const openDailyQuiz = () => {
    navigate(dailyAttempt ? `/quizzes/result/${dailyAttempt.id}` : '/quizzes/play?mode=daily')
  }

  return (
    <div className="pb-nav">
      {/* Header */}
      <header className="safe-top px-5 pb-2 pt-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-forest text-forest-ink">
              <Icon name="leaf" className="h-4 w-4" />
            </span>
            <span className="text-[12px] font-bold uppercase tracking-[0.28em] text-ink2">Girma</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/growth')}
              className="tap inline-flex h-10 items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-[13px] font-bold text-ink shadow-card"
              aria-label={`Reading streak: ${stats.readingStreak} days`}
            >
              <Icon name="flame" className="h-4 w-4 text-clay" filled />
              <span className="font-feature-numeric">{stats.readingStreak}</span>
            </button>
            <button type="button" onClick={() => navigate('/notifications')} aria-label="Reminders" className="tap flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink2 shadow-card">
              <Icon name="bell" className="h-[18px] w-[18px]" />
            </button>
            <button type="button" onClick={() => navigate('/profile')} aria-label="Your profile" className="tap h-10 w-10 overflow-hidden rounded-full border border-line bg-forest text-forest-ink shadow-card">
              {profile?.avatarDataUrl ? (
                <img src={profile.avatarDataUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="flex h-full w-full items-center justify-center text-[13px] font-bold">{initials(profile?.displayName ?? 'S')}</span>
              )}
            </button>
          </div>
        </div>

        <div className="mt-5 animate-fade-up">
          <p className="text-[15px] font-medium text-muted">{greeting},</p>
          <h1 className="mt-0.5 font-display text-[32px] font-medium leading-[1.08] tracking-[-0.02em] text-ink">Child of God.</h1>
          <p className="mt-2 text-[12px] font-semibold uppercase tracking-[0.16em] text-faint">{formatLongDate(now)}</p>
        </div>
      </header>

      <main className="space-y-7 px-5 pt-4">
        {/* Daily devotional hero */}
        {devotional && (
          <section className="animate-fade-up">
            <div className="relative overflow-hidden rounded-[30px] bg-forest shadow-float">
              <SacredArt variant={devotional.art} className="absolute inset-0 h-full w-full" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0f211b] via-[#0f211b]/55 to-transparent" />
              <div className="relative flex min-h-[318px] flex-col justify-end p-5 text-white">
                <div className="mb-auto flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-black/20 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] backdrop-blur-md">
                    <Icon name="sunrise" className="h-3.5 w-3.5" /> Today’s Devotional
                  </span>
                  {completedToday && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-3 py-1.5 text-[11px] font-bold text-forest">
                      <Icon name="check" className="h-3.5 w-3.5" strokeWidth={2.5} /> Completed
                    </span>
                  )}
                </div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/75">{devotional.theme}</p>
                <h2 className="mt-1.5 font-display text-[29px] font-medium leading-[1.08] tracking-[-0.01em] text-balance">{devotional.title}</h2>
                <p className="mt-2 font-scripture text-[15px] italic leading-relaxed text-white/85">“{truncate(devotional.excerpt, 96)}”</p>
                <div className="mt-4 flex items-center gap-2">
                  <Button
                    variant="gold"
                    size="lg"
                    className="flex-1"
                    icon={completedToday ? 'book-open' : 'play'}
                    onClick={() => navigate(`/devotional/quiet?date=${todayKey}`)}
                  >
                    {completedToday ? 'Revisit Quiet Time' : 'Start Your Quiet Time'}
                  </Button>
                  <button
                    type="button"
                    onClick={() => navigate(`/devotional?date=${todayKey}`)}
                    aria-label="Read devotional details"
                    className="tap flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full border border-white/25 bg-white/15 text-white backdrop-blur-md active:scale-95"
                  >
                    <Icon name="arrow-right" className="h-5 w-5" />
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Streak & rhythm */}
        <section className="animate-fade-up">
          <Card className="p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-faint">Your week with God</p>
                <p className="mt-0.5 font-display text-[19px] font-medium text-ink">
                  {stats.quietTimeStreak > 0 ? `${stats.quietTimeStreak}-day quiet time streak` : 'Begin again today'}
                </p>
              </div>
              <div className="text-right">
                <p className="font-display text-[24px] font-medium leading-none text-forest dark:text-sage">{stats.activeDays}</p>
                <p className="text-[11px] text-muted">active days</p>
              </div>
            </div>
            <div className="mt-3.5 flex items-center justify-between gap-1.5">
              {weekDots.map((d) => (
                <div key={d.key} className="flex flex-1 flex-col items-center gap-1">
                  <span className={cx('flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-bold', d.active ? 'bg-forest text-forest-ink' : 'bg-surface2 text-faint', d.isToday && !d.active && 'ring-2 ring-forest/30')}>
                    {d.active ? <Icon name="check" className="h-3.5 w-3.5" strokeWidth={2.5} /> : d.label}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </section>

        {/* Verse of the day */}
        <section className="animate-fade-up">
          <SectionHeader title="Today’s Verse" subtitle="A word to carry with you" actionLabel="Share" onAction={shareVerse} />
          <div className="relative overflow-hidden rounded-[26px] border border-line bg-surface2 p-5">
            <div className="absolute -right-6 -top-6 h-28 w-28 rounded-full bg-sage-soft" aria-hidden="true" />
            <div className="relative">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-olive dark:text-sage">
                  <Icon name="quote" className="h-4 w-4" /> {seedVerse.theme}
                </span>
                <Badge tone="outline">{version.code}</Badge>
              </div>
              {versePassage ? (
                <blockquote className="mt-3 font-scripture text-[19px] leading-[1.7] text-ink">“{versePassage.text}”</blockquote>
              ) : (
                <div className="mt-3 space-y-2">
                  <div className="h-4 w-11/12 animate-pulse rounded-full bg-surface3" />
                  <div className="h-4 w-3/4 animate-pulse rounded-full bg-surface3" />
                </div>
              )}
              <div className="mt-4 flex items-center justify-between">
                <span className="font-display text-[15px] font-medium text-forest dark:text-sage">{versePassage?.label ?? seedVerse.ref}</span>
                <button
                  type="button"
                  onClick={() => {
                    const parsed = parseReference(seedVerse.ref)
                    if (parsed) navigate(`/bible/read/${parsed.bookId}/${parsed.chapter}${parsed.verseStart ? `?verse=${parsed.verseStart}` : ''}`)
                  }}
                  className="tap inline-flex items-center gap-1 text-[13px] font-semibold text-forest dark:text-sage"
                >
                  Read in Bible <Icon name="chevron-right" className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Continue reading */}
        <section className="animate-fade-up">
          <SectionHeader title="Continue Reading" actionLabel="Open Bible" onAction={() => navigate('/bible')} />
          <Card className="flex items-center gap-3.5 p-4" onClick={() => navigate(`/bible/read/${continueTarget.bookId}/${continueTarget.chapter}`)}>
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-forest text-forest-ink">
              <Icon name="book" className="h-6 w-6" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">{data.readerPosition || data.recentPassages.length > 0 ? 'Pick up where you left off' : 'A good place to begin'}</p>
              <p className="mt-0.5 truncate font-display text-[20px] font-medium text-ink">{continueRef}</p>
              <p className="text-[13px] text-muted">{data.readerPosition ? 'Saved reading position' : data.recentPassages.length > 0 ? `Last read ${formatShortDate(data.recentPassages[0].readAt)}` : 'The Gospel of John, chapter 1'}</p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface2 text-forest dark:text-sage">
              <Icon name="arrow-right" className="h-[18px] w-[18px]" />
            </span>
          </Card>
        </section>

        {/* Active plan */}
        <section className="animate-fade-up">
          <SectionHeader title="Reading Plan" actionLabel={focusPlan ? 'All plans' : 'Find a plan'} onAction={() => navigate('/plans')} />
          {focusPlan && focusProgress ? (
            <Card className="p-4" onClick={() => navigate(`/plans/active/${focusPlan.id}`)}>
              <div className="flex items-center gap-4">
                <ProgressRing value={focusProgress.percent} size={70} stroke={6} className="text-forest dark:text-sage">
                  <span className="font-display text-[19px] font-medium text-ink">{focusProgress.percent}%</span>
                </ProgressRing>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate font-display text-[19px] font-medium leading-tight text-ink">{focusPlan.title}</p>
                    {focusPlan.status === 'paused' && <Badge tone="gold">Paused</Badge>}
                  </div>
                  <p className="mt-0.5 text-[13px] text-muted">
                    {focusNextDay ? `Next: Day ${focusNextDay.day} · ${truncate(summarizePlanDay(focusNextDay), 42)}` : 'All readings complete'}
                  </p>
                  <div className="mt-2">
                    <ProgressBar value={focusProgress.percent} />
                  </div>
                </div>
              </div>
              <div className="mt-3.5 flex items-center justify-between border-t border-line pt-3">
                <span className="text-[12px] font-medium text-muted">
                  Day {focusProgress.completedDays} of {focusProgress.totalDays} complete
                </span>
                <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-forest dark:text-sage">
                  {focusPlan.status === 'paused' ? 'View plan' : 'Continue plan'} <Icon name="chevron-right" className="h-3.5 w-3.5" />
                </span>
              </div>
            </Card>
          ) : (
            <Card className="flex items-center gap-4 p-4" onClick={() => navigate('/plans')}>
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-clay-soft text-clay">
                <Icon name="map" className="h-6 w-6" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-display text-[19px] font-medium leading-tight text-ink">Start a reading journey</p>
                <p className="mt-0.5 text-[13px] leading-relaxed text-muted">From Genesis to Revelation, or one book at a time — a plan for every season.</p>
              </div>
              <Icon name="chevron-right" className="h-5 w-5 shrink-0 text-faint" />
            </Card>
          )}
        </section>

        {/* Daily quiz */}
        <section className="animate-fade-up">
          <SectionHeader title="Daily Quiz" actionLabel="All quizzes" onAction={() => navigate('/quizzes')} />
          <div className="relative overflow-hidden rounded-[26px] bg-forest p-5 text-forest-ink shadow-card">
            <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full bg-white/5" aria-hidden="true" />
            <div className="absolute -bottom-14 -left-8 h-36 w-36 rounded-full bg-white/5" aria-hidden="true" />
            <div className="relative flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10">
                <Icon name="help" className="h-6 w-6" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/60">{dailyQuestions.length} questions · Mixed</p>
                <p className="mt-0.5 font-display text-[21px] font-medium leading-tight">{dailyAttempt ? 'Today’s quiz complete' : 'Today’s Bible Quiz'}</p>
                <p className="mt-1 text-[13px] leading-relaxed text-white/75">
                  {dailyAttempt
                    ? `You scored ${dailyAttempt.score} of ${dailyAttempt.total}. ${dailyAttempt.score === dailyAttempt.total ? 'A perfect score!' : 'Review what you learned.'}`
                    : 'Answer a few questions and discover the story behind each answer.'}
                </p>
                <button
                  type="button"
                  onClick={openDailyQuiz}
                  className="tap mt-3.5 inline-flex h-10 items-center gap-2 rounded-full bg-[#F3E7CF] px-4 text-[13px] font-bold text-forest active:scale-[0.98]"
                >
                  {dailyAttempt ? 'See your results' : 'Start daily quiz'}
                  <Icon name="arrow-right" className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Spiritual challenge */}
        {devotional && (
          <section className="animate-fade-up">
            <SectionHeader title="Today’s Challenge" subtitle="One small step of obedience" />
            <div className="rounded-[26px] border border-clay/20 bg-clay-soft p-5">
              <div className="flex items-start gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-clay text-white">
                  <Icon name="target" className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-medium leading-relaxed text-ink">{devotional.challenge}</p>
                  <button
                    type="button"
                    onClick={() => navigate(`/devotional?date=${todayKey}`)}
                    className="tap mt-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-clay"
                  >
                    {completedToday ? 'Completed with today’s devotional' : 'Open today’s devotional'}
                    <Icon name={completedToday ? 'check-circle' : 'chevron-right'} className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Quick access */}
        <section className="animate-fade-up">
          <SectionHeader title="Quick Access" />
          <div className="grid grid-cols-3 gap-3">
            <QuickTile icon="heart" label="Prayer Journal" sub={`${journalCount} ${journalCount === 1 ? 'entry' : 'entries'}`} tone="rose" onClick={() => navigate('/prayer')} />
            <QuickTile icon="trophy" label="My Growth" sub={`${stats.chaptersRead} chapters`} tone="gold" onClick={() => navigate('/growth')} />
            <QuickTile icon="bookmark" label="Saved" sub={`${data.bookmarks.length + data.highlights.length + data.notes.length} items`} tone="sage" onClick={() => navigate('/bible?tab=saved')} />
          </div>
          <button
            type="button"
            onClick={() => navigate('/music')}
            className="tap mt-3 flex w-full items-center gap-3 rounded-[22px] border border-line bg-surface px-4 py-3.5 text-left shadow-card transition-colors hover:bg-surface2"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sage-soft text-forest dark:text-ink">
              <Icon name={localMusic.isPlaying ? 'headphone' : 'music'} className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] font-semibold text-ink">Music</span>
              <span className="block truncate text-[12px] text-muted">
                {localMusic.currentTrack && (localMusic.isPlaying || !(spotify.status === 'connected' && spotify.product === 'premium' && !spotify.isPaused))
                  ? `${localMusic.currentTrack.title} · On device`
                  : spotify.status === 'connected' && spotify.product === 'premium'
                    ? spotify.track
                      ? `${spotify.track.name} · ${spotify.track.artists}`
                      : 'Spotify connected · open player'
                    : localMusic.tracks.length > 0
                      ? `${localMusic.tracks.length} local ${localMusic.tracks.length === 1 ? 'song' : 'songs'} · or Spotify`
                      : 'Play local songs from your device or Spotify'}
              </span>
            </span>
            <Icon name="chevron-right" className="h-4 w-4 shrink-0 text-faint" />
          </button>
          {answeredCount > 0 && (
            <p className="mt-3 inline-flex items-center gap-1.5 text-[12px] font-medium text-muted">
              <Icon name="check-circle" className="h-3.5 w-3.5 text-forest dark:text-sage" /> {answeredCount} answered {answeredCount === 1 ? 'prayer' : 'prayers'} recorded — Ebenezer!
            </p>
          )}
        </section>

        {/* Inspiration */}
        <section className="animate-fade-up">
          <div className="rounded-[26px] border border-line bg-surface2 p-5">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-faint">
              <Icon name="sparkles" className="h-3.5 w-3.5" /> A word for your heart
            </div>
            <p className="mt-2.5 font-display text-[21px] font-medium leading-snug tracking-[-0.01em] text-ink text-balance">{inspiration.title}</p>
            <p className="mt-2 text-sm leading-relaxed text-muted">{inspiration.body}</p>
          </div>
        </section>

        <p className="pb-2 text-center font-scripture text-[13px] italic text-faint">“O taste and see that the LORD is good.” — Psalm 34:8</p>
      </main>
    </div>
  )
}

function QuickTile({
  icon,
  label,
  sub,
  tone,
  onClick,
}: {
  icon: IconName
  label: string
  sub: string
  tone: 'rose' | 'gold' | 'sage'
  onClick: () => void
}) {
  const tones = {
    rose: 'bg-rose-soft text-rose',
    gold: 'bg-gold-soft text-gold',
    sage: 'bg-sage-soft text-forest dark:text-ink',
  }
  return (
    <button
      type="button"
      onClick={onClick}
      className="tap flex flex-col items-start gap-2.5 rounded-[22px] border border-line bg-surface p-3.5 text-left shadow-card transition-transform active:scale-[0.97]"
    >
      <span className={cx('flex h-10 w-10 items-center justify-center rounded-2xl', tones[tone])}>
        <Icon name={icon} className="h-5 w-5" />
      </span>
      <span>
        <span className="block text-[13px] font-semibold leading-tight text-ink">{label}</span>
        <span className="mt-0.5 block text-[11px] text-faint">{sub}</span>
      </span>
    </button>
  )
}

/** Used by the home header's date and elsewhere. */
export function todayLabel(dateKey: string = toDateKey()): string {
  return formatLongDate(dateKey)
}

export function daysUntil(dateKey: string, fromKey: string = toDateKey()): number {
  return diffDays(fromKey, dateKey)
}
