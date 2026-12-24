import type { DayActivity } from '@/types'

export type ActivityMap = Record<string, DayActivity>

export function updateDay(activity: ActivityMap, dateKey: string, updater: (day: DayActivity) => DayActivity): ActivityMap {
  const current: DayActivity = activity[dateKey] ?? { date: dateKey }
  const next = updater({ ...current, date: dateKey })
  return { ...activity, [dateKey]: next }
}

export interface DayDelta {
  devotionalCompleted?: boolean
  quizQuestions?: number
  quizCorrect?: number
  prayerEntries?: number
  minutes?: number
  planDaysCompleted?: number
}

export function applyDayDelta(activity: ActivityMap, dateKey: string, delta: DayDelta): ActivityMap {
  return updateDay(activity, dateKey, (day) => ({
    ...day,
    devotionalCompleted: delta.devotionalCompleted ?? day.devotionalCompleted,
    quizQuestions: Math.max(0, (day.quizQuestions ?? 0) + (delta.quizQuestions ?? 0)),
    quizCorrect: Math.max(0, (day.quizCorrect ?? 0) + (delta.quizCorrect ?? 0)),
    prayerEntries: Math.max(0, (day.prayerEntries ?? 0) + (delta.prayerEntries ?? 0)),
    planDaysCompleted: Math.max(0, (day.planDaysCompleted ?? 0) + (delta.planDaysCompleted ?? 0)),
    minutes: Math.max(0, (day.minutes ?? 0) + (delta.minutes ?? 0)),
  }))
}

/** Adds chapter reads to a day, ignoring chapters already counted that day. */
export function addChapters(activity: ActivityMap, dateKey: string, chapterIds: string[], minutesPerChapter = 4): ActivityMap {
  return updateDay(activity, dateKey, (day) => {
    const existing = new Set(day.chapterIds ?? [])
    const fresh = chapterIds.filter((id) => !existing.has(id))
    if (fresh.length === 0) return day
    return {
      ...day,
      chapterIds: [...existing, ...fresh],
      chaptersRead: (day.chaptersRead ?? 0) + fresh.length,
      minutes: (day.minutes ?? 0) + fresh.length * minutesPerChapter,
    }
  })
}

/** Reverses chapter reads that were counted on a given day (keeps counters non-negative). */
export function removeChapters(activity: ActivityMap, dateKey: string, chapterIds: string[]): ActivityMap {
  const day = activity[dateKey]
  if (!day) return activity
  const toRemove = new Set(chapterIds)
  const remaining = (day.chapterIds ?? []).filter((id) => !toRemove.has(id))
  const removedCount = (day.chapterIds ?? []).length - remaining.length
  return updateDay(activity, dateKey, (d) => ({
    ...d,
    chapterIds: remaining,
    chaptersRead: Math.max(0, (d.chaptersRead ?? 0) - removedCount),
    minutes: Math.max(0, (d.minutes ?? 0) - removedCount * 4),
  }))
}

export function countChaptersOnDay(activity: ActivityMap, dateKey: string): number {
  return activity[dateKey]?.chaptersRead ?? 0
}
