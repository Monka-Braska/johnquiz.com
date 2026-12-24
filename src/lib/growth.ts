import type { DayActivity, GrowthStats, UserData } from '@/types'
import { addDaysKey, lastNDaysKeys, toDateKey } from './dates'

export function hasAnyActivity(day: DayActivity | undefined): boolean {
  if (!day) return false
  return Boolean(
    day.devotionalCompleted ||
      (day.chaptersRead ?? 0) > 0 ||
      (day.quizQuestions ?? 0) > 0 ||
      (day.prayerEntries ?? 0) > 0 ||
      (day.planDaysCompleted ?? 0) > 0,
  )
}

/**
 * Current consecutive-day streak. Today may still be in progress, so a streak
 * that includes yesterday but not yet today is kept alive until the day ends.
 */
export function currentStreak(activeDates: Iterable<string>, todayKey: string = toDateKey()): number {
  const set = activeDates instanceof Set ? (activeDates as Set<string>) : new Set(activeDates)
  if (set.size === 0) return 0
  let cursor = set.has(todayKey) ? todayKey : addDaysKey(todayKey, -1)
  if (!set.has(cursor)) return 0
  let streak = 0
  while (set.has(cursor)) {
    streak += 1
    cursor = addDaysKey(cursor, -1)
  }
  return streak
}

export function bestStreak(activeDates: Iterable<string>): number {
  const sorted = [...new Set(activeDates)].sort()
  let best = 0
  let run = 0
  let prev: string | null = null
  for (const key of sorted) {
    if (prev && addDaysKey(prev, 1) === key) run += 1
    else run = 1
    prev = key
    if (run > best) best = run
  }
  return best
}

export function quietTimeDates(activity: Record<string, DayActivity>): Set<string> {
  return new Set(Object.values(activity).filter((d) => d.devotionalCompleted).map((d) => d.date))
}

export function readingDates(activity: Record<string, DayActivity>): Set<string> {
  return new Set(
    Object.values(activity)
      .filter((d) => (d.chaptersRead ?? 0) > 0 || (d.planDaysCompleted ?? 0) > 0)
      .map((d) => d.date),
  )
}

export function quizDates(activity: Record<string, DayActivity>): Set<string> {
  return new Set(Object.values(activity).filter((d) => (d.quizQuestions ?? 0) > 0).map((d) => d.date))
}

export function computeGrowthStats(data: UserData, todayKey: string = toDateKey()): GrowthStats {
  const activity = data.activity ?? {}
  const quizQuestions = Object.values(activity).reduce((s, d) => s + (d.quizQuestions ?? 0), 0)
  const quizCorrect = Object.values(activity).reduce((s, d) => s + (d.quizCorrect ?? 0), 0)
  const chaptersRead = Object.values(activity).reduce((s, d) => s + (d.chaptersRead ?? 0), 0)
  const totalPoints = data.quizAttempts.reduce((s, a) => s + a.points, 0)
  // Seeded sample entries are demos; they should never unlock achievements or count as the user's own prayers.
  const ownPrayers = (data.prayers ?? []).filter((p) => !p.isSample)
  return {
    quietTimeStreak: currentStreak(quietTimeDates(activity), todayKey),
    quietTimeBest: bestStreak(quietTimeDates(activity)),
    readingStreak: currentStreak(readingDates(activity), todayKey),
    readingBest: bestStreak(readingDates(activity)),
    quizStreak: currentStreak(quizDates(activity), todayKey),
    devotionalsCompleted: Object.keys(data.devotionalCompletions ?? {}).length,
    chaptersRead,
    plansCompleted: (data.plans ?? []).filter((p) => p.status === 'completed').length,
    quizzesAttempted: (data.quizAttempts ?? []).length,
    quizAccuracy: quizQuestions ? Math.round((quizCorrect / quizQuestions) * 100) : 0,
    prayersWritten: ownPrayers.length,
    answeredPrayers: ownPrayers.filter((p) => p.answered).length,
    totalPoints,
    activeDays: Object.values(activity).filter(hasAnyActivity).length,
  }
}

export type ActivityMetric = 'devotional' | 'reading' | 'quiz' | 'prayer' | 'overall'

export interface ActivityPoint {
  date: string
  value: number
}

export function activityValue(day: DayActivity | undefined, metric: ActivityMetric): number {
  if (!day) return 0
  switch (metric) {
    case 'devotional':
      return day.devotionalCompleted ? 1 : 0
    case 'reading':
      return (day.chaptersRead ?? 0)
    case 'quiz':
      return day.quizQuestions ?? 0
    case 'prayer':
      return day.prayerEntries ?? 0
    case 'overall':
      return hasAnyActivity(day) ? 1 : 0
  }
}

export function activitySeries(activity: Record<string, DayActivity>, days: number, metric: ActivityMetric, end: Date = new Date()): ActivityPoint[] {
  return lastNDaysKeys(days, end).map((date) => ({ date, value: activityValue(activity[date], metric) }))
}

/** Completes a missing day entry. */
export function emptyDay(date: string): DayActivity {
  return { date }
}
