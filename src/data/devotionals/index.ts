import type { Devotional } from '@/types'
import { addDaysKey, diffDays, fromDateKey, toDateKey } from '@/lib/dates'
import { DEVOTIONALS_SET_A } from './set-a'
import { DEVOTIONALS_SET_B } from './set-b'
import { DEVOTIONALS_SET_C } from './set-c'

/** Bundled sample devotionals: a three-week rotating quiet-time calendar. */
export const DEVOTIONALS: Devotional[] = [...DEVOTIONALS_SET_A, ...DEVOTIONALS_SET_B, ...DEVOTIONALS_SET_C].sort(
  (a, b) => a.day - b.day,
)

/** The rotation started on this date; any date maps deterministically to a devotional. */
export const DEVOTIONAL_EPOCH = '2026-01-01'

export function devotionalIndexForDate(dateKey: string, count: number = DEVOTIONALS.length): number {
  if (count <= 0) return 0
  const days = diffDays(DEVOTIONAL_EPOCH, dateKey)
  return ((days % count) + count) % count
}

/** Picks the devotional for a calendar date from a (possibly updated) collection. */
export function pickDevotionalForDate(dateKey: string, devotionals: Devotional[] = DEVOTIONALS): Devotional | null {
  if (devotionals.length === 0) return null
  const sorted = [...devotionals].sort((a, b) => a.day - b.day || a.id.localeCompare(b.id))
  return sorted[devotionalIndexForDate(dateKey, sorted.length)]
}

export function devotionalDateForOffset(offset: number, todayKey: string = toDateKey()): string {
  return addDaysKey(todayKey, offset)
}

export function pickDevotionalForOffset(
  offset: number,
  todayKey: string = toDateKey(),
  devotionals: Devotional[] = DEVOTIONALS,
): { dateKey: string; devotional: Devotional | null } {
  const dateKey = devotionalDateForOffset(offset, todayKey)
  return { dateKey, devotional: pickDevotionalForDate(dateKey, devotionals) }
}

export function findDevotionalById(id: string, devotionals: Devotional[] = DEVOTIONALS): Devotional | undefined {
  return devotionals.find((d) => d.id === id)
}

/** Devotional history: the most recent `limit` days newest first. */
export function recentDevotionalDays(
  todayKey: string = toDateKey(),
  limit = 14,
  devotionals: Devotional[] = DEVOTIONALS,
): Array<{ dateKey: string; devotional: Devotional | null }> {
  const out: Array<{ dateKey: string; devotional: Devotional | null }> = []
  for (let offset = 0; offset > -limit; offset--) {
    out.push(pickDevotionalForOffset(offset, todayKey, devotionals))
  }
  return out
}

export function devotionalDateLabel(dateKey: string): string {
  return toDateKey(fromDateKey(dateKey))
}
