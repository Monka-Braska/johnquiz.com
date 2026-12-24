import { useEffect, useState, type ReactNode } from 'react'
import { useApp } from '@/store/AppStore'
import { navigate } from '@/lib/router'
import { cx } from '@/lib/utils'
import { formatMediumDate } from '@/lib/dates'
import { FONT_SCALE_LABEL, FONT_SCALE_ORDER, FONT_SCALE_PX } from '@/lib/reading'
import { BIBLE_VERSIONS, getBibleVersion } from '@/lib/bible'
import { useSpotify } from '@/store/SpotifyStore'
import { useLocalMusic } from '@/store/LocalMusicStore'
import { VersionPickerSheet } from '@/components/bible/VersionPickerSheet'
import { isSupabaseConfigured } from '@/services/supabase'
import { ANDROID_APK_URL, APP_NAME, APP_TAGLINE, APP_VERSION } from '@/lib/share'
import { isNativeApp } from '@/lib/platform'
import type { FontScale, ThemePreference } from '@/types'
import { Icon, type IconName } from '@/components/ui/Icon'
import {
  Badge,
  Button,
  Card,
  Field,
  IconButton,
  PageHeader,
  SegmentedTabs,
  Sheet,
  Switch,
  inputClass,
  type TabOption,
} from '@/components/ui/primitives'

type SheetKind = 'password' | 'reset' | 'delete' | 'logout' | null

const THEME_OPTIONS: TabOption<ThemePreference>[] = [
  { value: 'light', label: 'Light', icon: 'sun' },
  { value: 'dark', label: 'Dark', icon: 'moon' },
  { value: 'system', label: 'System', icon: 'monitor' },
]

const SCRIPTURE_FONT_OPTIONS: TabOption<'serif' | 'sans'>[] = [
  { value: 'serif', label: 'Serif (Lora)' },
  { value: 'sans', label: 'Sans-serif' },
]

export function SettingsScreen() {
  const app = useApp()
  const spotify = useSpotify()
  const localMusic = useLocalMusic()
  const { data, profile, isGuest, content, syncing, lastSyncedAt } = app
  const settings = data.settings
  const activeVersion = getBibleVersion(settings.translation)
  const [versionPickerOpen, setVersionPickerOpen] = useState(false)

  const [contentUrl, setContentUrl] = useState(settings.contentUrl)
  const [refreshing, setRefreshing] = useState(false)
  const [contentMessage, setContentMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [sheet, setSheet] = useState<SheetKind>(null)
  const [busy, setBusy] = useState(false)

  // Password / delete state
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [deletePassword, setDeletePassword] = useState('')
  const [sheetError, setSheetError] = useState<string | null>(null)

  useEffect(() => {
    setContentUrl(settings.contentUrl)
  }, [settings.contentUrl])

  if (!profile) return null

  const openSheet = (kind: SheetKind) => {
    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')
    setDeletePassword('')
    setSheetError(null)
    setSheet(kind)
  }

  const closeSheet = () => {
    if (busy) return
    setSheet(null)
    setSheetError(null)
  }

  const refreshFeed = async () => {
    const url = contentUrl.trim()
    if (!url) {
      setContentMessage({ ok: false, text: 'Enter the full https:// URL of a JSON content feed first.' })
      return
    }
    setRefreshing(true)
    setContentMessage(null)
    try {
      const res = await app.refreshContent(url)
      setContentMessage({ ok: res.ok, text: res.message })
      app.pushToast({
        title: res.ok ? 'Content updated' : 'Refresh failed',
        message: res.message,
        tone: res.ok ? 'success' : 'error',
        icon: res.ok ? 'cloud-check' : 'alert-circle',
      })
    } finally {
      setRefreshing(false)
    }
  }

  const useBundled = () => {
    app.useBundledContent()
    setContentUrl('')
    setContentMessage({ ok: true, text: 'Using the bundled sample content again. Remote items are hidden until you refresh a feed.' })
    app.pushToast({ message: 'Switched to bundled sample content', tone: 'default', icon: 'book' })
  }

  const submitPasswordChange = async () => {
    setSheetError(null)
    if (!currentPassword) return setSheetError('Enter your current password.')
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      return setSheetError('New password must be at least 8 characters and include a letter and a number.')
    }
    if (newPassword !== confirmPassword) return setSheetError('The two new passwords do not match.')
    if (newPassword === currentPassword) return setSheetError('Choose a new password different from your current one.')
    setBusy(true)
    try {
      const res = await app.changePassword(currentPassword, newPassword)
      if (!res.ok) {
        setSheetError(res.error ?? 'Unable to change password.')
        return
      }
      app.pushToast({ title: 'Password changed', message: res.message ?? 'Your password has been updated.', tone: 'success', icon: 'key' })
      setSheet(null)
    } finally {
      setBusy(false)
    }
  }

  const confirmReset = () => {
    app.resetAllProgress()
    app.pushToast({
      title: 'Progress reset',
      message: 'Your devotionals, plans, quizzes, prayers and notes are fresh. Settings were kept.',
      tone: 'success',
      icon: 'rotate',
    })
    setSheet(null)
  }

  const confirmDelete = async () => {
    setSheetError(null)
    if (!deletePassword) return setSheetError('Enter your password to confirm.')
    setBusy(true)
    try {
      const res = await app.deleteAccount(deletePassword)
      if (!res.ok) {
        setSheetError(res.error ?? 'Unable to delete the account.')
        return
      }
      setSheet(null)
    } finally {
      setBusy(false)
    }
  }

  const confirmLogout = async () => {
    setBusy(true)
    try {
      await app.logout()
      setSheet(null)
    } finally {
      setBusy(false)
    }
  }

  const submitSync = async () => {
    const res = await app.syncNow()
    app.pushToast({
      title: res.ok ? 'Sync' : 'Sync failed',
      message: res.message,
      tone: res.ok ? 'success' : 'error',
      icon: res.ok ? 'cloud-check' : 'wifi-off',
    })
  }

  const remoteActive = Boolean(content.remoteVersion || content.remoteUpdatedAt)
  const localAccount = profile.provider === 'local' && !isGuest

  return (
    <div className="pb-nav">
      <PageHeader title="Settings" subtitle="Make Girma your own" onBack={() => navigate('/profile')} />

      <main className="space-y-7 px-5 pt-3">
        {/* Appearance */}
        <section className="animate-fade-up">
          <h2 className="mb-2.5 px-1 text-[11px] font-bold uppercase tracking-[0.18em] text-faint">Appearance</h2>
          <Card className="divide-y divide-line p-0">
            <SettingRow icon="sun" title="Theme" description="Choose light, dark, or match your device.">
              <div className="mt-3">
                <SegmentedTabs options={THEME_OPTIONS} value={settings.theme} onChange={(theme) => app.updateSettings({ theme })} />
              </div>
            </SettingRow>

            <SettingRow icon="type" title="Reading text size" description="Sets the default Scripture text size in the Bible reader.">
              <div className="mt-3 grid grid-cols-4 gap-2">
                {FONT_SCALE_ORDER.map((scale: FontScale) => {
                  const active = settings.fontScale === scale
                  return (
                    <button
                      key={scale}
                      type="button"
                      aria-pressed={active}
                      onClick={() => app.updateSettings({ fontScale: scale })}
                      className={cx(
                        'tap flex flex-col items-center gap-0.5 rounded-2xl border px-2 py-3 transition-colors',
                        active ? 'border-forest bg-forest text-forest-ink' : 'border-line bg-surface2 text-ink2 hover:bg-surface3',
                      )}
                    >
                      <span className="flex h-7 items-center font-scripture leading-none" style={{ fontSize: Math.round(FONT_SCALE_PX[scale] * 0.72) }}>
                        Aa
                      </span>
                      <span className="mt-1 text-center text-[10.5px] font-semibold leading-tight">{FONT_SCALE_LABEL[scale]}</span>
                    </button>
                  )
                })}
              </div>
            </SettingRow>

            <SettingRow icon="book-open" title="Scripture typeface" description="The font family used for Bible passages and verses.">
              <div className="mt-3">
                <SegmentedTabs
                  options={SCRIPTURE_FONT_OPTIONS}
                  value={settings.scriptureFont}
                  onChange={(scriptureFont) => app.updateSettings({ scriptureFont })}
                />
              </div>
            </SettingRow>

            <SettingRow
              icon="flower"
              title="Quiet Time comfort mode"
              description="A calmer, spacious layout with gentle pacing during your quiet time."
              control={
                <Switch
                  checked={settings.quietTimeComfortMode}
                  onChange={(quietTimeComfortMode) => app.updateSettings({ quietTimeComfortMode })}
                  label="Quiet Time comfort mode"
                />
              }
            />
          </Card>
        </section>

        {/* Reading & goals */}
        <section className="animate-fade-up">
          <h2 className="mb-2.5 px-1 text-[11px] font-bold uppercase tracking-[0.18em] text-faint">Reading &amp; goals</h2>
          <Card className="divide-y divide-line p-0">
            <SettingRow
              icon="globe"
              title="Bible translation"
              description={`${activeVersion.name} — offline, public domain. ${BIBLE_VERSIONS.length} versions bundled.`}
              control={<Badge tone="sage">{activeVersion.code}</Badge>}
              action={
                <Button size="sm" variant="secondary" onClick={() => setVersionPickerOpen(true)}>
                  Change
                </Button>
              }
            />

            <SettingRow
              icon="library"
              title="About / Bible versions"
              description="Name, source and licence note for every bundled version, including the UK note for the KJV."
              action={
                <Button size="sm" variant="secondary" onClick={() => navigate('/bible/versions')}>
                  View
                </Button>
              }
            />

            <SettingRow
              icon="target"
              title="Weekly time-with-God goal"
              description="How many days each week you aim to meet with God. Shown on your Growth page."
            >
              <div className="mt-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {Array.from({ length: 7 }, (_, i) => (
                    <span
                      key={i}
                      className={cx(
                        'h-2.5 w-2.5 rounded-full transition-colors',
                        i < settings.weeklyGoalDays ? 'bg-forest dark:bg-sage' : 'bg-surface3',
                      )}
                      aria-hidden="true"
                    />
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <IconButton
                    name="minus"
                    label="Decrease weekly goal"
                    variant="surface"
                    size="sm"
                    disabled={settings.weeklyGoalDays <= 1}
                    onClick={() => app.updateSettings({ weeklyGoalDays: Math.max(1, settings.weeklyGoalDays - 1) })}
                  />
                  <span className="w-12 text-center font-display text-[18px] font-medium text-ink">
                    {settings.weeklyGoalDays} <span className="font-sans text-[11px] font-medium text-muted">days</span>
                  </span>
                  <IconButton
                    name="plus"
                    label="Increase weekly goal"
                    variant="surface"
                    size="sm"
                    disabled={settings.weeklyGoalDays >= 7}
                    onClick={() => app.updateSettings({ weeklyGoalDays: Math.min(7, settings.weeklyGoalDays + 1) })}
                  />
                </div>
              </div>
            </SettingRow>

            <SettingRow
              icon="download"
              title="Offline active plan"
              description="Automatically download the books in your active reading plan so you can read without a connection."
              control={
                <Switch
                  checked={settings.offlineActivePlan}
                  onChange={(offlineActivePlan) => app.updateSettings({ offlineActivePlan })}
                  label="Offline active plan"
                />
              }
            />
          </Card>
        </section>

        {/* Music */}
        <section className="animate-fade-up">
          <h2 className="mb-2.5 px-1 text-[11px] font-bold uppercase tracking-[0.18em] text-faint">Music</h2>
          <Card className="divide-y divide-line p-0">
            <SettingRow
              icon="headphone"
              title="Local music"
              description={
                localMusic.tracks.length > 0
                  ? `${localMusic.tracks.length} ${localMusic.tracks.length === 1 ? 'song' : 'songs'} saved on this device for offline listening.`
                  : 'Add audio files from your phone to play offline inside Girma.'
              }
              action={
                <Button size="sm" variant="secondary" onClick={() => navigate('/music?tab=local')}>
                  {localMusic.tracks.length > 0 ? 'Open' : 'Add'}
                </Button>
              }
            />
            <SettingRow
              icon="music"
              title="Spotify music"
              description={
                !spotify.configured
                  ? 'Not set up in this build. Open to see the setup steps.'
                  : spotify.status === 'connected' && spotify.profile
                    ? spotify.product === 'premium'
                      ? `Connected as ${spotify.profile.displayName} · Premium. Music plays while you read.`
                      : `Connected as ${spotify.profile.displayName}. Music playback needs Spotify Premium.`
                    : 'Connect Spotify to play music during devotions. In-app playback needs Spotify Premium.'
              }
              action={
                <Button size="sm" variant="secondary" onClick={() => navigate('/music?tab=spotify')}>
                  {spotify.status === 'connected' ? 'Open' : spotify.configured ? 'Connect' : 'Set up'}
                </Button>
              }
            />
          </Card>
        </section>

        {/* Content */}
        <section className="animate-fade-up">
          <h2 className="mb-2.5 px-1 text-[11px] font-bold uppercase tracking-[0.18em] text-faint">Content</h2>
          <Card className="space-y-4 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-display text-[19px] font-medium leading-tight text-ink">
                    {remoteActive ? 'Updated content active' : 'Bundled sample content'}
                  </p>
                  <Badge tone={remoteActive ? 'sage' : 'gold'}>{remoteActive ? 'Remote' : 'Sample'}</Badge>
                </div>
                <p className="mt-1 text-[13px] leading-relaxed text-muted">
                  {remoteActive
                    ? `Feed version ${content.remoteVersion ?? 'unversioned'}${content.remoteUpdatedAt ? ` · updated ${formatMediumDate(content.remoteUpdatedAt)}` : ''}. Cached for offline use.`
                    : 'Devotionals, quizzes and plans shipped with the app are clearly marked Sample. Connect a JSON feed to publish real content without an app update.'}
                </p>
              </div>
              <span className={cx('flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl', remoteActive ? 'bg-sage-soft text-forest dark:text-ink' : 'bg-gold-soft text-gold')}>
                <Icon name={remoteActive ? 'cloud-check' : 'inbox'} className="h-5 w-5" />
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <CountTile label="Devotionals" value={content.devotionals.length} />
              <CountTile label="Questions" value={content.questions.length} />
              <CountTile label="Plans" value={content.plans.length} />
            </div>

            <Field label="Content feed URL" hint="HTTPS JSON">
              <input
                className={inputClass}
                type="url"
                inputMode="url"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                value={contentUrl}
                onChange={(e) => {
                  setContentUrl(e.target.value)
                  setContentMessage(null)
                }}
                placeholder="https://example.com/girma-content.json"
              />
            </Field>

            <div className="flex flex-wrap items-center gap-2.5">
              <Button icon="cloud-check" loading={refreshing} disabled={!contentUrl.trim()} onClick={() => void refreshFeed()}>
                Save &amp; refresh
              </Button>
              {(remoteActive || settings.contentUrl) && (
                <Button variant="secondary" icon="rotate" onClick={useBundled}>
                  Use bundled content
                </Button>
              )}
            </div>

            {contentMessage && (
              <div
                role="status"
                className={cx(
                  'flex items-start gap-2 rounded-2xl px-4 py-3 text-[13px] leading-relaxed',
                  contentMessage.ok ? 'bg-sage-soft text-forest dark:text-ink' : 'bg-rose-soft text-rose',
                )}
              >
                <Icon name={contentMessage.ok ? 'check-circle' : 'alert-circle'} className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{contentMessage.text}</span>
              </div>
            )}

            <p className="text-xs leading-relaxed text-faint">
              The feed is a JSON file with optional <code className="rounded bg-surface2 px-1 py-0.5 text-[11px] text-ink2">devotionals</code>,{' '}
              <code className="rounded bg-surface2 px-1 py-0.5 text-[11px] text-ink2">quizzes</code> and{' '}
              <code className="rounded bg-surface2 px-1 py-0.5 text-[11px] text-ink2">plans</code> arrays. Items with the same id replace the sample item; new ids are added. The server must allow cross-origin (CORS) requests.
            </p>
          </Card>
        </section>

        {/* Account & data */}
        <section className="animate-fade-up">
          <h2 className="mb-2.5 px-1 text-[11px] font-bold uppercase tracking-[0.18em] text-faint">Account &amp; data</h2>
          <Card className="divide-y divide-line p-0">
            <SettingRow
              icon={profile.provider === 'supabase' ? 'cloud' : isGuest ? 'compass' : 'shield'}
              title={profile.displayName}
              description={profile.email || 'Guest session — progress is kept only on this device.'}
              control={<Badge tone={profile.provider === 'supabase' ? 'sage' : isGuest ? 'gold' : 'neutral'}>{profile.provider === 'supabase' ? 'Cloud' : isGuest ? 'Guest' : 'Local'}</Badge>}
            >
              {profile.provider === 'supabase' ? (
                <div className="mt-3 space-y-2">
                  <Button size="sm" variant="secondary" icon="cloud-check" loading={syncing} onClick={() => void submitSync()}>
                    Sync now
                  </Button>
                  <p className="text-xs text-faint">
                    {isSupabaseConfigured
                      ? lastSyncedAt
                        ? `Last synced ${formatMediumDate(lastSyncedAt)} at ${new Date(lastSyncedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.`
                        : 'Changes sync to your Supabase account automatically.'
                      : 'Supabase is not configured in this build, so sync is unavailable.'}
                  </p>
                </div>
              ) : (
                <p className="mt-2 text-xs leading-relaxed text-faint">
                  {isSupabaseConfigured
                    ? 'Sign in with a cloud account to sync across devices.'
                    : 'Cloud sync is optional. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to enable it; until then everything is saved privately on this device.'}
                </p>
              )}
            </SettingRow>

            {localAccount ? (
              <SettingRow
                icon="key"
                title="Change password"
                description="Update the password for your local account on this device."
                action={
                  <Button size="sm" variant="secondary" onClick={() => openSheet('password')}>
                    Change
                  </Button>
                }
              />
            ) : profile.provider === 'supabase' ? (
              <SettingRow
                icon="key"
                title="Change password"
                description="Cloud passwords are changed through a secure reset link from the sign-in screen (Forgot password)."
              />
            ) : null}

            <SettingRow
              icon="rotate"
              title="Reset all progress"
              description="Clears devotionals, plans, quizzes, prayers, bookmarks, notes and stats. Keeps your settings and account."
              action={
                <Button size="sm" variant="danger" onClick={() => openSheet('reset')}>
                  Reset
                </Button>
              }
            />

            {localAccount ? (
              <SettingRow
                icon="trash"
                title="Delete account"
                description="Permanently removes your local account and all of its data from this device."
                action={
                  <Button size="sm" variant="danger" onClick={() => openSheet('delete')}>
                    Delete
                  </Button>
                }
              />
            ) : profile.provider === 'supabase' ? (
              <SettingRow
                icon="trash"
                title="Delete account"
                description="For cloud accounts, delete your account from your Supabase authentication provider, then sign out here."
              />
            ) : (
              <SettingRow
                icon="trash"
                title="Clear guest data"
                description="Guest sessions have no account to delete. Use “Reset all progress” to clear everything saved in guest mode."
              />
            )}

            <SettingRow
              icon="log-out"
              title={isGuest ? 'Exit guest mode' : 'Sign out'}
              description={isGuest ? 'Return to the welcome screen.' : 'Sign out on this device. Your saved progress stays here.'}
              action={
                <Button size="sm" variant="secondary" onClick={() => openSheet('logout')}>
                  {isGuest ? 'Exit' : 'Sign out'}
                </Button>
              }
            />
          </Card>
        </section>

        {/* About */}
        <section className="animate-fade-up">
          <h2 className="mb-2.5 px-1 text-[11px] font-bold uppercase tracking-[0.18em] text-faint">About</h2>
          <Card className="p-4">
            <div className="flex items-center gap-3.5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-forest text-forest-ink">
                <Icon name="leaf" className="h-6 w-6" />
              </span>
              <div className="min-w-0">
                <p className="font-display text-[21px] font-medium leading-tight text-ink">{APP_NAME}</p>
                <p className="text-[13px] text-muted">{APP_TAGLINE}</p>
              </div>
              <Badge tone="outline" className="ml-auto shrink-0">
                v{APP_VERSION}
              </Badge>
            </div>
            <ul className="mt-4 space-y-2 border-t border-line pt-4 text-[13px] leading-relaxed text-ink2">
              <AboutLine icon="book">Holy Bible: {BIBLE_VERSIONS.length} public-domain versions bundled offline — see About / Bible versions.</AboutLine>
              <AboutLine icon="wifi-off">Works offline: the full Bible, devotionals, plans and quizzes are stored on your device.</AboutLine>
              <AboutLine icon="lock">Private by design: no ads, no tracking, and no third-party analytics.</AboutLine>
              <AboutLine icon="shield">Passwords for local accounts are hashed with PBKDF2 and never stored in plain text.</AboutLine>
            </ul>
            {!isNativeApp() && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-semibold text-ink">Android app (APK)</p>
                  <p className="text-[12px] leading-relaxed text-muted">Install Girma directly on Android with offline Bible and local music.</p>
                </div>
                <a
                  href={ANDROID_APK_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tap inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full bg-forest px-3.5 text-[13px] font-semibold tracking-[-0.01em] text-forest-ink shadow-[0_10px_24px_-12px_rgba(31,61,50,0.7)] transition-all duration-200 hover:bg-forest2 active:scale-[0.98]"
                >
                  <Icon name="download" className="h-4 w-4" />
                  Download APK
                </a>
              </div>
            )}
          </Card>
        </section>

        <p className="pb-2 text-center font-scripture text-[13px] italic text-faint">“Let the word of Christ dwell in you richly.” — Colossians 3:16</p>
      </main>

      {/* Change password */}
      <Sheet
        open={sheet === 'password'}
        onClose={closeSheet}
        title="Change password"
        subtitle="Choose a new password with at least 8 characters, including a letter and a number."
        footer={
          <div className="flex gap-2.5">
            <Button variant="secondary" className="flex-1" onClick={closeSheet}>
              Cancel
            </Button>
            <Button className="flex-1" loading={busy} icon="key" onClick={() => void submitPasswordChange()}>
              Update password
            </Button>
          </div>
        }
      >
        <div className="space-y-3.5">
          <Field label="Current password">
            <input
              className={inputClass}
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => {
                setCurrentPassword(e.target.value)
                setSheetError(null)
              }}
              placeholder="••••••••"
            />
          </Field>
          <Field label="New password">
            <input
              className={inputClass}
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value)
                setSheetError(null)
              }}
              placeholder="At least 8 characters"
            />
          </Field>
          <Field label="Confirm new password">
            <input
              className={inputClass}
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value)
                setSheetError(null)
              }}
              placeholder="Repeat new password"
            />
          </Field>
          {sheetError && (
            <div role="alert" className="flex items-start gap-2 rounded-2xl bg-rose-soft px-4 py-3 text-[13px] text-rose">
              <Icon name="alert-circle" className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{sheetError}</span>
            </div>
          )}
        </div>
      </Sheet>

      {/* Reset progress */}
      <Sheet
        open={sheet === 'reset'}
        onClose={closeSheet}
        title="Reset all progress?"
        subtitle="This cannot be undone. Your quiet times, reading plans, quiz history, prayers, saved verses, notes and achievements will be cleared."
        footer={
          <div className="flex gap-2.5">
            <Button variant="secondary" className="flex-1" onClick={closeSheet}>
              Keep my progress
            </Button>
            <Button variant="clay" className="flex-1" icon="rotate" onClick={confirmReset}>
              Reset everything
            </Button>
          </div>
        }
      >
        <div className="flex items-start gap-3 rounded-2xl bg-gold-soft p-4 text-[13px] leading-relaxed text-ink2">
          <Icon name="info" className="mt-0.5 h-5 w-5 shrink-0 text-gold" />
          <p>
            Your settings — theme, font size, reminders and content feed — and your account will be kept. Sample prayers will be restored.
            {profile.provider === 'supabase' && ' The reset will also sync to your other devices.'}
          </p>
        </div>
      </Sheet>

      {/* Delete account */}
      <Sheet
        open={sheet === 'delete'}
        onClose={closeSheet}
        title="Delete your account?"
        subtitle="This permanently removes your local account and every bit of its data from this device. This cannot be undone."
        footer={
          <div className="flex gap-2.5">
            <Button variant="secondary" className="flex-1" onClick={closeSheet}>
              Cancel
            </Button>
            <Button variant="clay" className="flex-1" loading={busy} icon="trash" onClick={() => void confirmDelete()}>
              Delete account
            </Button>
          </div>
        }
      >
        <div className="space-y-3.5">
          <Field label="Confirm your password" hint={profile.email}>
            <input
              className={inputClass}
              type="password"
              autoComplete="current-password"
              value={deletePassword}
              onChange={(e) => {
                setDeletePassword(e.target.value)
                setSheetError(null)
              }}
              placeholder="Enter your password"
            />
          </Field>
          {sheetError && (
            <div role="alert" className="flex items-start gap-2 rounded-2xl bg-rose-soft px-4 py-3 text-[13px] text-rose">
              <Icon name="alert-circle" className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{sheetError}</span>
            </div>
          )}
        </div>
      </Sheet>

      {/* Sign out */}
      <Sheet
        open={sheet === 'logout'}
        onClose={closeSheet}
        title={isGuest ? 'Exit guest mode?' : 'Sign out?'}
        subtitle={
          isGuest
            ? 'You will return to the welcome screen. Your guest progress remains on this device.'
            : 'Your progress is saved on this device. Sign in again anytime to continue.'
        }
        footer={
          <div className="flex gap-2.5">
            <Button variant="secondary" className="flex-1" onClick={closeSheet}>
              Stay
            </Button>
            <Button variant="clay" className="flex-1" loading={busy} icon="log-out" onClick={() => void confirmLogout()}>
              {isGuest ? 'Exit' : 'Sign out'}
            </Button>
          </div>
        }
      >
        <p className="text-sm leading-relaxed text-muted">Signed in as {profile.email || profile.displayName}.</p>
      </Sheet>

      <VersionPickerSheet
        open={versionPickerOpen}
        onClose={() => setVersionPickerOpen(false)}
        current={settings.translation}
        onSelect={(code) => {
          app.updateSettings({ translation: code })
          app.pushToast({
            title: 'Bible version changed',
            message: `${getBibleVersion(code).name} is now your reading and search version.`,
            tone: 'success',
            icon: 'book-open',
          })
        }}
        onAbout={() => navigate('/bible/versions')}
      />
    </div>
  )
}

function SettingRow({
  icon,
  title,
  description,
  control,
  action,
  children,
}: {
  icon: IconName
  title: string
  description?: string
  control?: ReactNode
  action?: ReactNode
  children?: ReactNode
}) {
  return (
    <div className="p-4">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-surface2 text-ink2">
          <Icon name={icon} className="h-[18px] w-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-semibold leading-snug text-ink">{title}</p>
          {description && <p className="mt-0.5 text-[12.5px] leading-relaxed text-muted">{description}</p>}
        </div>
        {control && <div className="shrink-0 pt-0.5">{control}</div>}
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {children}
    </div>
  )
}

function CountTile({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl bg-surface2 px-3 py-2.5 text-center">
      <p className="font-display text-[21px] font-medium leading-none text-ink">{value}</p>
      <p className="mt-1 text-[11px] font-medium text-muted">{label}</p>
    </div>
  )
}

function AboutLine({ icon, children }: { icon: IconName; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2.5">
      <Icon name={icon} className="mt-0.5 h-4 w-4 shrink-0 text-forest dark:text-sage" />
      <span>{children}</span>
    </li>
  )
}
