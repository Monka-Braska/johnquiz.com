import { useEffect, useMemo, useState } from 'react'
import { useApp } from '@/store/AppStore'
import { navigate } from '@/lib/router'
import { cx } from '@/lib/utils'
import { formatTime12h, isValidTimeString } from '@/lib/dates'
import type { NotificationPreferences } from '@/types'
import {
  NOTIFICATION_CHANNELS,
  notificationCopy,
  permissionState,
  requestNotificationPermission,
  showSystemNotification,
  type NotificationChannel,
} from '@/services/notifications'
import { Icon, type IconName } from '@/components/ui/Icon'
import { Badge, Button, Card, PageHeader, Switch } from '@/components/ui/primitives'

type Permission = NotificationPermission | 'unsupported'

function withChannel(
  prefs: NotificationPreferences,
  id: NotificationChannel,
  patch: Partial<NotificationPreferences[NotificationChannel]>,
): NotificationPreferences {
  const next: NotificationPreferences = { ...prefs }
  next[id] = { ...next[id], ...patch }
  return next
}

export function NotificationsScreen() {
  const app = useApp()
  const prefs = app.data.settings.notifications
  const [permission, setPermission] = useState<Permission>(() => permissionState())
  const [requesting, setRequesting] = useState(false)

  useEffect(() => {
    setPermission(permissionState())
  }, [])

  const enabledCount = useMemo(
    () => NOTIFICATION_CHANNELS.filter((ch) => prefs[ch.id].enabled).length,
    [prefs],
  )

  const toggleMaster = (enabled: boolean) => {
    app.updateNotificationPrefs((p) => ({ ...p, masterEnabled: enabled }))
    app.pushToast({
      message: enabled ? 'Daily reminders are on' : 'All reminders paused',
      tone: enabled ? 'success' : 'default',
      icon: enabled ? 'bell' : 'bell',
    })
  }

  const toggleChannel = (id: NotificationChannel, enabled: boolean) => {
    app.updateNotificationPrefs((p) => withChannel(p, id, { enabled }))
  }

  const setChannelTime = (id: NotificationChannel, time: string) => {
    if (!isValidTimeString(time)) return
    app.updateNotificationPrefs((p) => withChannel(p, id, { time }))
  }

  const askPermission = async () => {
    setRequesting(true)
    try {
      const result = await requestNotificationPermission()
      setPermission(result)
      if (result === 'granted') {
        app.pushToast({ title: 'Notifications allowed', message: 'Girma can now show system reminders on this device.', tone: 'success', icon: 'bell' })
      } else if (result === 'denied') {
        app.pushToast({ message: 'Browser notifications were blocked. In-app reminders will still appear.', tone: 'default', icon: 'info' })
      }
    } finally {
      setRequesting(false)
    }
  }

  const sendTest = () => {
    const preferred = NOTIFICATION_CHANNELS.find((ch) => ch.id !== 'quiz' && prefs[ch.id].enabled) ?? NOTIFICATION_CHANNELS[0]
    const channel: NotificationChannel = preferred.id
    const copy = notificationCopy(channel, `${app.todayKey}:${Date.now()}`)
    showSystemNotification(copy.title, copy.body, () => navigate('/home'))
    app.pushToast({ title: copy.title, message: copy.body, tone: 'default', icon: 'bell' }, 6500)
  }

  const resetTimes = () => {
    app.updateNotificationPrefs((p) => {
      let next: NotificationPreferences = { ...p }
      for (const ch of NOTIFICATION_CHANNELS) next = withChannel(next, ch.id, { time: ch.defaultTime })
      return next
    })
    app.pushToast({ message: 'Reminder times restored to defaults', tone: 'default', icon: 'rotate' })
  }

  return (
    <div className="pb-nav">
      <PageHeader
        title="Reminders"
        subtitle="Gentle invitations to meet with God"
        onBack={() => navigate('/home')}
      />

      <main className="space-y-6 px-5 pt-3">
        {/* Master */}
        <section className="animate-fade-up">
          <div className={cx('relative overflow-hidden rounded-[28px] p-5 shadow-card transition-colors', prefs.masterEnabled ? 'bg-forest text-forest-ink' : 'border border-line bg-surface text-ink')}>
            <div className="absolute -right-8 -top-8 h-28 w-28 rounded-full bg-white/5" aria-hidden="true" />
            <div className="relative flex items-start gap-3.5">
              <span className={cx('flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl', prefs.masterEnabled ? 'bg-white/10' : 'bg-surface2 text-ink2')}>
                <Icon name="bell" className="h-6 w-6" />
              </span>
              <div className="min-w-0 flex-1">
                <p className={cx('text-[11px] font-semibold uppercase tracking-[0.16em]', prefs.masterEnabled ? 'text-white/60' : 'text-faint')}>Daily reminders</p>
                <h2 className="mt-0.5 font-display text-[22px] font-medium leading-tight">
                  {prefs.masterEnabled ? 'Reminders are on' : 'Reminders are paused'}
                </h2>
                <p className={cx('mt-1.5 text-[13px] leading-relaxed', prefs.masterEnabled ? 'text-white/75' : 'text-muted')}>
                  {prefs.masterEnabled
                    ? `${enabledCount} of ${NOTIFICATION_CHANNELS.length} reminder${enabledCount === 1 ? '' : 's'} scheduled each day.`
                    : 'Turn on reminders and choose times that fit your rhythm with God.'}
                </p>
              </div>
              <div className="shrink-0 pt-1">
                <Switch checked={prefs.masterEnabled} onChange={toggleMaster} label="Enable daily reminders" />
              </div>
            </div>
            <p className={cx('relative mt-4 border-t pt-3.5 text-xs leading-relaxed', prefs.masterEnabled ? 'border-white/15 text-white/65' : 'border-line text-faint')}>
              Reminders appear as in-app banners while Girma is open, and as system notifications when your browser or installed app allows them.
            </p>
          </div>
        </section>

        {/* Browser permission */}
        <section className="animate-fade-up">
          <Card className="p-4">
            <div className="flex items-start gap-3.5">
              <span
                className={cx(
                  'flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl',
                  permission === 'granted' ? 'bg-sage-soft text-forest dark:text-ink' : permission === 'denied' ? 'bg-rose-soft text-rose' : 'bg-gold-soft text-gold',
                )}
              >
                <Icon name={permission === 'granted' ? 'bell' : permission === 'denied' ? 'wifi-off' : 'info'} className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[14px] font-semibold text-ink">System notifications</p>
                  <Badge tone={permission === 'granted' ? 'sage' : permission === 'denied' ? 'rose' : 'gold'}>
                    {permission === 'granted'
                      ? 'Allowed'
                      : permission === 'denied'
                        ? 'Blocked'
                        : permission === 'unsupported'
                          ? 'Not supported'
                          : 'Not enabled'}
                  </Badge>
                </div>
                <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
                  {permission === 'granted'
                    ? 'Girma may show reminders as system notifications on this device.'
                    : permission === 'denied'
                      ? 'Notifications are blocked for this site. Enable them in your browser’s site settings; in-app reminders still work.'
                      : permission === 'unsupported'
                        ? 'This browser does not support system notifications. In-app reminders will still appear while Girma is open.'
                        : 'Allow notifications if you would like reminders to appear even when Girma is in the background.'}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {permission === 'default' && (
                    <Button size="sm" variant="primary" icon="bell" loading={requesting} onClick={() => void askPermission()}>
                      Allow notifications
                    </Button>
                  )}
                  <Button size="sm" variant="secondary" icon="send" onClick={sendTest}>
                    Send test reminder
                  </Button>
                </div>
              </div>
            </div>
          </Card>
        </section>

        {/* Channels */}
        <section className="animate-fade-up">
          <div className="mb-2.5 flex items-center justify-between px-1">
            <h2 className="text-[11px] font-bold uppercase tracking-[0.18em] text-faint">Reminder schedule</h2>
            <button type="button" onClick={resetTimes} className="tap text-[12px] font-semibold text-forest dark:text-sage">
              Reset times
            </button>
          </div>
          <div className={cx('space-y-3 transition-opacity', !prefs.masterEnabled && 'opacity-60')}>
            {NOTIFICATION_CHANNELS.map((ch) => {
              const pref = prefs[ch.id]
              const active = prefs.masterEnabled && pref.enabled
              return (
                <Card key={ch.id} className="p-4">
                  <div className="flex items-start gap-3.5">
                    <span className={cx('flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl', active ? 'bg-sage-soft text-forest dark:text-ink' : 'bg-surface2 text-muted')}>
                      <Icon name={ch.icon as IconName} className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] font-semibold leading-snug text-ink">{ch.label}</p>
                      <p className="mt-0.5 text-[12.5px] leading-relaxed text-muted">{ch.description}</p>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                        <label className={cx('inline-flex items-center gap-2 rounded-full border border-line-strong bg-surface2 px-3 py-1.5', !prefs.masterEnabled && 'pointer-events-none')}>
                          <Icon name="clock" className="h-4 w-4 text-muted" />
                          <input
                            type="time"
                            aria-label={`${ch.label} reminder time`}
                            value={pref.time}
                            disabled={!prefs.masterEnabled}
                            onChange={(e) => setChannelTime(ch.id, e.target.value)}
                            className="bg-transparent font-feature-numeric text-[13px] font-semibold text-ink outline-none"
                          />
                          <span className="text-[11px] text-faint">{formatTime12h(pref.time)}</span>
                        </label>
                        <Switch
                          checked={pref.enabled}
                          disabled={!prefs.masterEnabled}
                          onChange={(enabled) => toggleChannel(ch.id, enabled)}
                          label={`${ch.label} reminder`}
                        />
                      </div>
                    </div>
                  </div>
                </Card>
              )
            })}
          </div>
        </section>

        <section className="animate-fade-up">
          <div className="rounded-[24px] border border-line bg-surface2 p-4">
            <div className="flex items-start gap-2.5">
              <Icon name="info" className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
              <p className="text-xs leading-relaxed text-muted">
                Each reminder fires at most once a day, shortly after its scheduled time, while Girma is open or installed. Your times never leave this device. You can change or pause reminders at any time.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  )
}
