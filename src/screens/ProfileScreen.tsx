import { useMemo, useRef, useState } from 'react'
import { useApp } from '@/store/AppStore'
import { navigate } from '@/lib/router'
import { cx } from '@/lib/utils'
import { computeGrowthStats } from '@/lib/growth'
import { formatMediumDate } from '@/lib/dates'
import { APP_NAME, APP_TAGLINE, APP_VERSION } from '@/lib/share'
import { Icon, type IconName } from '@/components/ui/Icon'
import { Badge, Button, Card, Field, IconButton, PageHeader, Sheet, inputClass } from '@/components/ui/primitives'

const AVATAR_COLORS = ['#1f3d32', '#2c5645', '#bd7354', '#b98d3e', '#5c8299', '#8a5a6b', '#6c7a4c', '#3d4a5c']

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'S'
  return (parts[0][0] + (parts[1]?.[0] ?? '')).toUpperCase()
}

async function resizeAvatar(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Could not read that image.'))
    reader.readAsDataURL(file)
  })
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image()
      image.onload = () => resolve(image)
      image.onerror = () => reject(new Error('Could not load that image.'))
      image.src = dataUrl
    })
    const size = 256
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')
    if (!ctx) return dataUrl
    const scale = Math.max(size / img.width, size / img.height)
    const w = img.width * scale
    const h = img.height * scale
    ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h)
    return canvas.toDataURL('image/jpeg', 0.82)
  } catch {
    return dataUrl
  }
}

export function ProfileScreen() {
  const app = useApp()
  const { profile, data, isGuest, todayKey } = app
  const stats = useMemo(() => computeGrowthStats(data, todayKey), [data, todayKey])

  const [editOpen, setEditOpen] = useState(false)
  const [signOutOpen, setSignOutOpen] = useState(false)
  const [name, setName] = useState(profile?.displayName ?? '')
  const [bio, setBio] = useState(profile?.bio ?? '')
  const [avatarColor, setAvatarColor] = useState(profile?.avatarColor ?? AVATAR_COLORS[0])
  const [avatarDataUrl, setAvatarDataUrl] = useState<string | undefined>(profile?.avatarDataUrl)
  const [editError, setEditError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  if (!profile) return null

  const activePlans = data.plans.filter((p) => p.status === 'active' || p.status === 'paused').length
  const savedCount = data.bookmarks.length + data.highlights.length + data.notes.length

  const openEdit = () => {
    setName(profile.displayName ?? '')
    setBio(profile.bio ?? '')
    setAvatarColor(profile.avatarColor ?? AVATAR_COLORS[0])
    setAvatarDataUrl(profile.avatarDataUrl)
    setEditError(null)
    setEditOpen(true)
  }

  const onPickPhoto = async (file: File | undefined) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setEditError('Please choose an image file.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setEditError('Please choose an image smaller than 5 MB.')
      return
    }
    try {
      const resized = await resizeAvatar(file)
      setAvatarDataUrl(resized)
      setEditError(null)
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Could not read that image.')
    }
  }

  const saveProfile = () => {
    const trimmed = name.trim()
    if (trimmed.length < 2) {
      setEditError('Please enter a name with at least 2 characters.')
      return
    }
    app.updateProfile({
      displayName: trimmed,
      bio: bio.trim(),
      avatarColor,
      avatarDataUrl,
    })
    app.pushToast({ title: 'Profile updated', message: 'Your details have been saved.', tone: 'success', icon: 'check-circle' })
    setEditOpen(false)
  }

  const confirmSignOut = async () => {
    setBusy(true)
    try {
      await app.logout()
    } finally {
      setBusy(false)
      setSignOutOpen(false)
    }
  }

  const providerLabel =
    profile.provider === 'supabase'
      ? 'Cloud account · synced with Supabase'
      : profile.provider === 'guest'
        ? 'Guest mode · saved on this device only'
        : 'Local account · saved on this device'

  const menu: Array<{ icon: IconName; label: string; sub: string; to: string; tone: string }> = [
    {
      icon: 'trophy',
      label: 'Growth & achievements',
      sub: `${stats.activeDays} active ${stats.activeDays === 1 ? 'day' : 'days'} · ${Object.keys(data.achievements).length} unlocked`,
      to: '/growth',
      tone: 'bg-gold-soft text-gold',
    },
    {
      icon: 'heart',
      label: 'Prayer journal',
      sub: `${data.prayers.length} ${data.prayers.length === 1 ? 'entry' : 'entries'} · ${stats.answeredPrayers} answered`,
      to: '/prayer',
      tone: 'bg-rose-soft text-rose',
    },
    {
      icon: 'bookmark',
      label: 'Saved verses, highlights & notes',
      sub: `${savedCount} ${savedCount === 1 ? 'item' : 'items'} saved`,
      to: '/bible?tab=saved',
      tone: 'bg-sage-soft text-forest dark:text-ink',
    },
    {
      icon: 'calendar',
      label: 'Devotional history',
      sub: `${stats.devotionalsCompleted} quiet ${stats.devotionalsCompleted === 1 ? 'time' : 'times'} completed`,
      to: '/history',
      tone: 'bg-clay-soft text-clay',
    },
    {
      icon: 'help',
      label: 'Quiz history',
      sub: `${stats.quizzesAttempted} ${stats.quizzesAttempted === 1 ? 'quiz' : 'quizzes'} · ${stats.quizAccuracy}% accuracy`,
      to: '/quizzes/history',
      tone: 'bg-sky-soft text-sky',
    },
    {
      icon: 'map',
      label: 'Reading plans',
      sub: activePlans > 0 ? `${activePlans} in progress` : 'Browse plans and start a journey',
      to: '/plans',
      tone: 'bg-sage-soft text-forest dark:text-ink',
    },
    {
      icon: 'bell',
      label: 'Reminders & notifications',
      sub: data.settings.notifications.masterEnabled ? 'Daily reminders are on' : 'Daily reminders are off',
      to: '/notifications',
      tone: 'bg-gold-soft text-gold',
    },
    {
      icon: 'settings',
      label: 'Settings',
      sub: 'Appearance, reading, content & account',
      to: '/settings',
      tone: 'bg-surface2 text-ink2',
    },
  ]

  return (
    <div className="pb-nav">
      <PageHeader
        title="Profile"
        subtitle="Your quiet place and journey"
        right={<IconButton name="settings" label="Settings" variant="soft" onClick={() => navigate('/settings')} />}
      />

      <main className="space-y-6 px-5 pt-3">
        {/* Profile card */}
        <section className="animate-fade-up">
          <Card className="relative overflow-hidden p-5">
            <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-sage-soft/70" aria-hidden="true" />
            <div className="relative flex items-start gap-4">
              <button
                type="button"
                onClick={openEdit}
                aria-label="Edit profile photo"
                className="tap relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-full border-2 border-surface shadow-card"
                style={{ backgroundColor: profile.avatarDataUrl ? undefined : avatarColor }}
              >
                {profile.avatarDataUrl ? (
                  <img src={profile.avatarDataUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  <span className="flex h-full w-full items-center justify-center font-display text-[26px] font-medium text-white">
                    {initials(profile.displayName)}
                  </span>
                )}
                <span className="absolute bottom-0 right-0 flex h-6 w-6 items-center justify-center rounded-full border-2 border-surface bg-forest text-forest-ink">
                  <Icon name="edit" className="h-3 w-3" />
                </span>
              </button>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate font-display text-[24px] font-medium leading-tight tracking-[-0.01em] text-ink">{profile.displayName}</h2>
                  {isGuest && <Badge tone="gold">Guest</Badge>}
                </div>
                {profile.bio ? (
                  <p className="mt-1.5 text-sm leading-relaxed text-ink2">{profile.bio}</p>
                ) : (
                  <p className="mt-1.5 text-sm leading-relaxed text-muted">A child of God, walking one day at a time.</p>
                )}
                <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-muted">
                  <Icon name={profile.provider === 'supabase' ? 'cloud-check' : isGuest ? 'compass' : 'shield'} className="h-3.5 w-3.5" />
                  {providerLabel}
                </p>
              </div>
            </div>
            <div className="relative mt-4 flex items-center justify-between gap-3 border-t border-line pt-4">
              <div className="min-w-0">
                <p className="truncate text-[13px] font-medium text-ink2">{profile.email || 'No email — guest session'}</p>
                <p className="text-xs text-faint">With Girma since {formatMediumDate(profile.createdAt)}</p>
              </div>
              <Button size="sm" variant="secondary" icon="edit" onClick={openEdit}>
                Edit
              </Button>
            </div>
          </Card>
        </section>

        {/* Stats */}
        <section className="animate-fade-up">
          <div className="grid grid-cols-2 gap-3">
            <StatTile label="Quiet time streak" value={`${stats.quietTimeStreak}d`} sub={`Best ${stats.quietTimeBest} day${stats.quietTimeBest === 1 ? '' : 's'}`} icon="flame" tile="bg-clay-soft text-clay" onClick={() => navigate('/growth')} />
            <StatTile label="Chapters read" value={String(stats.chaptersRead)} sub={`${stats.plansCompleted} plans completed`} icon="book-open" tile="bg-sage-soft text-forest dark:text-ink" onClick={() => navigate('/growth')} />
            <StatTile label="Learning points" value={String(stats.totalPoints)} sub={`${stats.quizAccuracy}% quiz accuracy`} icon="sparkles" tile="bg-gold-soft text-gold" onClick={() => navigate('/quizzes/history')} />
            <StatTile label="Prayers recorded" value={String(stats.prayersWritten)} sub={`${stats.answeredPrayers} answered`} icon="heart" tile="bg-rose-soft text-rose" onClick={() => navigate('/prayer')} />
          </div>
        </section>

        {/* Guest CTA */}
        {isGuest && (
          <section className="animate-fade-up">
            <div className="rounded-[26px] border border-gold/25 bg-gold-soft p-5">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gold text-[#241a08]">
                  <Icon name="shield" className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="font-display text-[19px] font-medium leading-tight text-ink">Keep your journey safe</h3>
                  <p className="mt-1 text-[13px] leading-relaxed text-muted">
                    You are browsing as a guest. Your progress lives only on this device. Create a free account to keep your quiet times, notes and prayers protected.
                  </p>
                  <Button
                    className="mt-3"
                    size="sm"
                    variant="primary"
                    icon="log-in"
                    onClick={() => setSignOutOpen(true)}
                  >
                    Sign in or create account
                  </Button>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Menu */}
        <section className="animate-fade-up">
          <div className="overflow-hidden rounded-[26px] border border-line bg-surface shadow-card">
            {menu.map((item, i) => (
              <button
                key={item.to + item.label}
                type="button"
                onClick={() => navigate(item.to)}
                className={cx(
                  'tap flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-surface2 active:bg-surface3',
                  i > 0 && 'border-t border-line',
                )}
              >
                <span className={cx('flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl', item.tone)}>
                  <Icon name={item.icon} className="h-[18px] w-[18px]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-semibold text-ink">{item.label}</span>
                  <span className="mt-0.5 block truncate text-xs text-muted">{item.sub}</span>
                </span>
                <Icon name="chevron-right" className="h-4 w-4 shrink-0 text-faint" />
              </button>
            ))}
          </div>
        </section>

        {/* Sign out */}
        <section className="animate-fade-up">
          <Button variant="secondary" fullWidth icon="log-out" onClick={() => setSignOutOpen(true)}>
            {isGuest ? 'Exit guest mode' : 'Sign out'}
          </Button>
          <p className="mt-4 text-center font-scripture text-[13px] italic text-faint">
            {APP_NAME} · {APP_TAGLINE}
          </p>
          <p className="mt-1 text-center text-[11px] text-faint">Version {APP_VERSION}</p>
        </section>
      </main>

      {/* Edit profile sheet */}
      <Sheet
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit profile"
        subtitle="These details stay on your device and sync when cloud sync is enabled."
        footer={
          <div className="flex gap-2.5">
            <Button variant="secondary" className="flex-1" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button className="flex-1" icon="check" onClick={saveProfile}>
              Save changes
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-col items-center gap-3">
            <div
              className="relative h-24 w-24 overflow-hidden rounded-full border-2 border-surface shadow-card"
              style={{ backgroundColor: avatarDataUrl ? undefined : avatarColor }}
            >
              {avatarDataUrl ? (
                <img src={avatarDataUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="flex h-full w-full items-center justify-center font-display text-[34px] font-medium text-white">
                  {initials(name || profile.displayName)}
                </span>
              )}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                void onPickPhoto(e.target.files?.[0])
                e.target.value = ''
              }}
            />
            <div className="flex items-center gap-2">
              <Button size="sm" variant="soft" icon="download" onClick={() => fileRef.current?.click()}>
                {avatarDataUrl ? 'Change photo' : 'Upload photo'}
              </Button>
              {avatarDataUrl && (
                <Button size="sm" variant="ghost" icon="trash" onClick={() => setAvatarDataUrl(undefined)}>
                  Remove
                </Button>
              )}
            </div>
          </div>

          {!avatarDataUrl && (
            <div>
              <p className="mb-2 text-[13px] font-semibold text-ink2">Avatar color</p>
              <div className="flex flex-wrap gap-2.5">
                {AVATAR_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    aria-label={`Choose color ${color}`}
                    aria-pressed={avatarColor === color}
                    onClick={() => setAvatarColor(color)}
                    className={cx(
                      'tap flex h-9 w-9 items-center justify-center rounded-full transition-transform active:scale-90',
                      avatarColor === color && 'ring-2 ring-forest ring-offset-2 ring-offset-surface',
                    )}
                    style={{ backgroundColor: color }}
                  >
                    {avatarColor === color && <Icon name="check" className="h-4 w-4 text-white" strokeWidth={2.5} />}
                  </button>
                ))}
              </div>
            </div>
          )}

          <Field label="Display name" hint={`${name.trim().length}/60`}>
            <input
              className={inputClass}
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                setEditError(null)
              }}
              placeholder="e.g. Grace Mensah"
              maxLength={60}
              autoComplete="name"
            />
          </Field>

          <Field label="Short bio" hint={`${bio.length}/160`}>
            <textarea
              className={cx(inputClass, 'min-h-[88px] resize-none')}
              value={bio}
              onChange={(e) => setBio(e.target.value.slice(0, 160))}
              placeholder="A verse, a hope, or a line about your walk with God…"
              maxLength={160}
              rows={3}
            />
          </Field>

          {editError && (
            <div role="alert" className="flex items-start gap-2 rounded-2xl bg-rose-soft px-4 py-3 text-[13px] text-rose">
              <Icon name="alert-circle" className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{editError}</span>
            </div>
          )}
        </div>
      </Sheet>

      {/* Sign out confirm */}
      <Sheet
        open={signOutOpen}
        onClose={() => setSignOutOpen(false)}
        title={isGuest ? 'Exit guest mode?' : 'Sign out of Girma?'}
        subtitle={
          isGuest
            ? 'You will return to the welcome screen. Your guest progress stays on this device and will be here if you continue as guest again.'
            : 'Your progress is saved on this device. Sign in again anytime to pick up where you left off.'
        }
        footer={
          <div className="flex gap-2.5">
            <Button variant="secondary" className="flex-1" onClick={() => setSignOutOpen(false)}>
              Stay
            </Button>
            <Button variant={isGuest ? 'primary' : 'clay'} className="flex-1" loading={busy} onClick={() => void confirmSignOut()}>
              {isGuest ? 'Exit' : 'Sign out'}
            </Button>
          </div>
        }
      >
        <div className="flex items-center gap-3 rounded-2xl bg-surface2 p-4">
          <span
            className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full text-white"
            style={{ backgroundColor: profile.avatarDataUrl ? undefined : avatarColor }}
          >
            {profile.avatarDataUrl ? (
              <img src={profile.avatarDataUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <span className="text-sm font-bold">{initials(profile.displayName)}</span>
            )}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ink">{profile.displayName}</p>
            <p className="truncate text-xs text-muted">{profile.email || 'Guest session on this device'}</p>
          </div>
        </div>
      </Sheet>
    </div>
  )
}

function StatTile({
  label,
  value,
  sub,
  icon,
  tile,
  onClick,
}: {
  label: string
  value: string
  sub: string
  icon: IconName
  tile: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="tap rounded-[24px] border border-line bg-surface p-4 text-left shadow-card transition-transform active:scale-[0.97]"
    >
      <span className={cx('flex h-9 w-9 items-center justify-center rounded-2xl', tile)}>
        <Icon name={icon} className="h-[18px] w-[18px]" />
      </span>
      <span className="mt-2.5 block font-display text-[26px] font-medium leading-none text-ink">{value}</span>
      <span className="mt-1 block text-[12px] font-semibold text-ink2">{label}</span>
      <span className="mt-0.5 block text-[11px] text-faint">{sub}</span>
    </button>
  )
}
