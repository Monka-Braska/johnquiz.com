import type { NotificationPreferences } from '@/types'
import { pad2, seededRandom } from '@/lib/utils'
import { toDateKey } from '@/lib/dates'
import { readJSON, writeJSON } from '@/lib/storage'

export type NotificationChannel = 'devotional' | 'reading' | 'prayer' | 'plan' | 'quiz'

export const NOTIFICATION_CHANNELS: Array<{
  id: NotificationChannel
  label: string
  description: string
  icon: string
  defaultTime: string
}> = [
  { id: 'devotional', label: 'Daily devotional', description: 'A gentle morning invitation to your quiet time.', icon: 'sunrise', defaultTime: '07:00' },
  { id: 'reading', label: 'Bible reading', description: 'A midday nudge to keep reading the Word.', icon: 'open-book', defaultTime: '12:30' },
  { id: 'prayer', label: 'Prayer', description: 'An evening call to bring your requests before God.', icon: 'heart', defaultTime: '21:00' },
  { id: 'plan', label: 'Reading plan', description: 'A reminder for the day’s assignment in your active plan.', icon: 'map', defaultTime: '08:00' },
  { id: 'quiz', label: 'Daily quiz', description: 'A short invitation to learn and grow.', icon: 'help', defaultTime: '18:00' },
]

const MESSAGES: Record<NotificationChannel, string[]> = {
  devotional: [
    'Your quiet time is waiting. Spend a few moments in God’s Word today.',
    'Today’s devotional is ready. Come and sit with the Father for a little while.',
    'Before the day fills up, let the Word fill you. Your quiet time is ready.',
  ],
  reading: [
    'One chapter at a time. Continue your Bible reading journey.',
    'The Scriptures are open to you today. A few minutes in the Word can steady the whole day.',
    'A lamp to your feet is waiting. Open the Bible and read a little today.',
  ],
  prayer: [
    'You are invited to cast every care upon Him, for He cares for you.',
    'Before the day ends, bring your heart to God in prayer.',
    'He listens. Take a moment to pour out your heart to your Father.',
  ],
  plan: [
    'Your reading plan has a portion for today. Keep walking through the Word.',
    'The next step on your reading journey is ready. One day at a time.',
    'A chapter awaits. Continue the plan God has placed in your hands.',
  ],
  quiz: [
    'A new Bible quiz is ready. Learn something new from Scripture today.',
    'Test your knowledge and grow in understanding. Today’s quiz is waiting.',
    'A few questions, a little more light. Try today’s Bible quiz.',
  ],
}

export function notificationCopy(channel: NotificationChannel, seed: string = toDateKey()): { title: string; body: string } {
  const titles: Record<NotificationChannel, string> = {
    devotional: 'Your quiet time',
    reading: 'A moment in the Word',
    prayer: 'A call to prayer',
    plan: 'Your reading plan',
    quiz: 'Today’s Bible quiz',
  }
  const list = MESSAGES[channel]
  const rng = seededRandom(`${channel}:${seed}`.split('').reduce((a, c) => a + c.charCodeAt(0), 0))
  const body = list[Math.floor(rng() * list.length) % list.length]
  return { title: titles[channel], body }
}

export function permissionState(): NotificationPermission | 'unsupported' {
  if (typeof Notification === 'undefined') return 'unsupported'
  return Notification.permission
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof Notification === 'undefined') return 'unsupported'
  try {
    return await Notification.requestPermission()
  } catch {
    return Notification.permission
  }
}

function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number)
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0)
}

function minutesNow(now: Date): number {
  return now.getHours() * 60 + now.getMinutes()
}

/** Channels whose reminder window is open (scheduled time passed within 20 minutes). */
export function dueChannels(prefs: NotificationPreferences, now: Date = new Date()): NotificationChannel[] {
  if (!prefs.masterEnabled) return []
  const nowMinutes = minutesNow(now)
  return NOTIFICATION_CHANNELS.filter((ch) => {
    const pref = prefs[ch.id]
    if (!pref?.enabled) return false
    const scheduled = timeToMinutes(pref.time)
    return nowMinutes >= scheduled && nowMinutes <= scheduled + 20
  }).map((ch) => ch.id)
}

const FIRED_KEY = 'grace:notifications:fired'

function readFired(): Record<string, true> {
  return readJSON<Record<string, true>>(FIRED_KEY, {})
}

function markFired(key: string): void {
  const fired = readFired()
  const today = toDateKey()
  // prune previous days
  for (const k of Object.keys(fired)) {
    if (!k.startsWith(`${today}|`)) delete fired[k]
  }
  fired[key] = true
  writeJSON(FIRED_KEY, fired)
}

export function clearFiredToday(): void {
  const today = toDateKey()
  const fired = readFired()
  for (const k of Object.keys(fired)) {
    if (k.startsWith(`${today}|`)) delete fired[k]
  }
  writeJSON(FIRED_KEY, fired)
}

export function hasFiredToday(channel: NotificationChannel, now: Date = new Date()): boolean {
  return Boolean(readFired()[`${toDateKey(now)}|${channel}`])
}

export function showSystemNotification(title: string, body: string, onClick?: () => void): void {
  try {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      const n = new Notification(title, { body, icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', tag: title })
      if (onClick) n.onclick = () => { window.focus(); onClick(); n.close() }
      return
    }
  } catch {
    /* Some browsers only allow notifications from a service worker. Fall back to in-app banner. */
  }
  if (onClick) onClick()
}

/**
 * Checks reminders every 20 seconds while the app is open. In-app banners are
 * always emitted; system notifications are shown when the user has granted
 * permission. A service worker handles offline shell caching separately.
 */
export function startReminderScheduler(
  getPrefs: () => NotificationPreferences,
  onReminder: (channel: NotificationChannel, copy: { title: string; body: string }) => void,
): () => void {
  const tick = () => {
    const now = new Date()
    const today = toDateKey(now)
    const due = dueChannels(getPrefs(), now)
    for (const channel of due) {
      const key = `${today}|${channel}`
      if (readFired()[key]) continue
      markFired(key)
      const copy = notificationCopy(channel, `${today}:${pad2(now.getHours())}:${pad2(now.getMinutes())}`)
      onReminder(channel, copy)
      showSystemNotification(copy.title, copy.body)
    }
  }
  const timer = window.setInterval(tick, 20000)
  const initial = window.setTimeout(tick, 2500)
  return () => {
    window.clearInterval(timer)
    window.clearTimeout(initial)
  }
}
