import { pad2 } from './utils'

/** Local-time date key: YYYY-MM-DD */
export function toDateKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

export function fromDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  next.setDate(next.getDate() + days)
  return next
}

export function addDaysKey(key: string, days: number): string {
  return toDateKey(addDays(fromDateKey(key), days))
}

/** Whole days from a to b (b - a), calendar based. */
export function diffDays(aKey: string, bKey: string): number {
  const a = fromDateKey(aKey)
  const b = fromDateKey(bKey)
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())
  return Math.round((utcB - utcA) / 86400000)
}

/** Monday-based start of week. */
export function startOfWeek(date: Date = new Date()): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const day = d.getDay() // 0 Sun .. 6 Sat
  const offset = day === 0 ? -6 : 1 - day
  d.setDate(d.getDate() + offset)
  return d
}

/** ISO-ish week key, e.g. 2026-W52 (weeks start Monday). */
export function weekKey(date: Date = new Date()): string {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  d.setDate(d.getDate() + 4 - (d.getDay() || 7))
  const yearStart = new Date(d.getFullYear(), 0, 1)
  const week = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7)
  return `${d.getFullYear()}-W${pad2(week)}`
}

const LONG_DATE = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
})

const MEDIUM_DATE = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  day: 'numeric',
  year: 'numeric',
})

const SHORT_DATE = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
})

const WEEKDAY = new Intl.DateTimeFormat('en-US', { weekday: 'short' })

export function formatLongDate(date: Date | string): string {
  const d = typeof date === 'string' ? fromDateKey(date.length === 10 ? date : date.slice(0, 10)) : date
  return LONG_DATE.format(d)
}

export function formatMediumDate(date: Date | string): string {
  const d = typeof date === 'string' ? parseAnyDate(date) : date
  return MEDIUM_DATE.format(d)
}

export function formatShortDate(date: Date | string): string {
  const d = typeof date === 'string' ? parseAnyDate(date) : date
  return SHORT_DATE.format(d)
}

export function formatWeekday(date: Date | string): string {
  const d = typeof date === 'string' ? parseAnyDate(date) : date
  return WEEKDAY.format(d)
}

function parseAnyDate(value: string): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return fromDateKey(value)
  return new Date(value)
}

export function formatTime12h(time: string): string {
  const [hRaw, mRaw] = time.split(':').map(Number)
  const h = Number.isFinite(hRaw) ? hRaw : 7
  const m = Number.isFinite(mRaw) ? mRaw : 0
  const suffix = h >= 12 ? 'PM' : 'AM'
  const hour12 = h % 12 === 0 ? 12 : h % 12
  return `${hour12}:${pad2(m)} ${suffix}`
}

export function greetingForHour(hour: number): string {
  if (hour < 5) return 'Still of the night'
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  if (hour < 21) return 'Good evening'
  return 'Peaceful night'
}

export function relativeTime(iso: string, now: Date = new Date()): string {
  const then = new Date(iso)
  const diff = Math.max(0, now.getTime() - then.getTime())
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return formatShortDate(then)
}

export function lastNDaysKeys(n: number, end: Date = new Date()): string[] {
  const keys: string[] = []
  for (let i = n - 1; i >= 0; i--) keys.push(toDateKey(addDays(end, -i)))
  return keys
}

export function isValidTimeString(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
}
