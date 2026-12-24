import type { PlanCategory, PlanDay, PlanStatus, UserPlan } from '@/types'
import { addDaysKey, diffDays, toDateKey } from './dates'
import { uid } from './utils'
import { isValidChapterId, parseChapterId, summarizeChapterIds } from './bible'

/**
 * Evenly distributes an ordered list of chapters across `days` days.
 * Earlier days absorb the remainder, chapters stay in canonical order, and
 * every chapter appears exactly once.
 */
export function generateSchedule(chapters: string[], days: number): PlanDay[] {
  const total = chapters.length
  const dayCount = Math.max(1, Math.min(Math.floor(days), total))
  const base = Math.floor(total / dayCount)
  const remainder = total % dayCount
  const schedule: PlanDay[] = []
  let cursor = 0
  for (let day = 1; day <= dayCount; day++) {
    const count = base + (day <= remainder ? 1 : 0)
    schedule.push({ day, chapters: chapters.slice(cursor, cursor + count) })
    cursor += count
  }
  return schedule
}

export interface CreateUserPlanInput {
  planId?: string | null
  title: string
  category: PlanCategory
  startDate: string
  days: number
  chapters: string[]
}

export function createUserPlan(input: CreateUserPlanInput): UserPlan {
  const invalid = input.chapters.find((c) => !isValidChapterId(c))
  if (invalid) throw new Error(`Invalid chapter in plan: ${invalid}`)
  if (new Set(input.chapters).size !== input.chapters.length) {
    throw new Error('A reading plan cannot contain duplicate chapters.')
  }
  if (input.chapters.length === 0) throw new Error('Choose at least one chapter to read.')
  const days = Math.max(1, Math.min(Math.floor(input.days), input.chapters.length))
  const schedule = generateSchedule(input.chapters, days)
  const now = new Date().toISOString()
  return {
    id: uid('plan'),
    planId: input.planId ?? null,
    title: input.title,
    category: input.category,
    startDate: input.startDate,
    days,
    schedule,
    completed: {},
    status: 'active',
    createdAt: now,
    updatedAt: now,
  }
}

export function planDayDate(startDate: string, day: number): string {
  return addDaysKey(startDate, day - 1)
}

export interface PlanProgress {
  totalDays: number
  completedDays: number
  percent: number
  /** First day that is not yet completed; null when the whole plan is done. */
  currentDay: number | null
  remainingDays: number
  chaptersTotal: number
  chaptersCompleted: number
  chaptersPercent: number
  /** Calendar day number for today (1-based, clamped to the plan length). */
  todayDay: number
  /** Positive when the reader is ahead of the calendar, negative when behind. */
  daysAhead: number
  isComplete: boolean
}

export function getPlanProgress(plan: UserPlan, todayKey: string = toDateKey()): PlanProgress {
  const totalDays = plan.schedule.length
  const isDoneDay = (d: PlanDay) => Boolean(plan.completed[d.day])
  const completedDays = plan.schedule.filter(isDoneDay).length
  const chaptersTotal = plan.schedule.reduce((sum, d) => sum + d.chapters.length, 0)
  const chaptersCompleted = plan.schedule.filter(isDoneDay).reduce((sum, d) => sum + d.chapters.length, 0)
  const nextDay = plan.schedule.find((d) => !plan.completed[d.day])?.day ?? null
  const rawToday = diffDays(plan.startDate, todayKey) + 1
  const todayDay = Math.max(1, Math.min(totalDays, rawToday))
  const expectedByToday = Math.max(0, Math.min(totalDays, rawToday))
  const isComplete = completedDays >= totalDays
  return {
    totalDays,
    completedDays,
    percent: totalDays ? Math.round((completedDays / totalDays) * 100) : 0,
    currentDay: nextDay,
    remainingDays: totalDays - completedDays,
    chaptersTotal,
    chaptersCompleted,
    chaptersPercent: chaptersTotal ? Math.round((chaptersCompleted / chaptersTotal) * 100) : 0,
    todayDay,
    daysAhead: completedDays - expectedByToday,
    isComplete,
  }
}

/** Reading assignment(s) due today according to the calendar. */
export function getTodayAssignment(plan: UserPlan, todayKey: string = toDateKey()): PlanDay | null {
  const dayNumber = diffDays(plan.startDate, todayKey) + 1
  if (dayNumber < 1 || dayNumber > plan.schedule.length) return null
  return plan.schedule[dayNumber - 1] ?? null
}

export function getNextIncompleteDay(plan: UserPlan): PlanDay | null {
  return plan.schedule.find((d) => !plan.completed[d.day]) ?? null
}

/** Marks a day complete. This is only ever called after explicit user action. */
export function completePlanDay(plan: UserPlan, day: number, now: Date = new Date()): UserPlan {
  if (!plan.schedule.some((d) => d.day === day)) return plan
  const completed = { ...plan.completed, [day]: now.toISOString() }
  const allDone = plan.schedule.every((d) => completed[d.day])
  return {
    ...plan,
    completed,
    status: allDone ? 'completed' : plan.status === 'paused' ? 'paused' : 'active',
    finishedAt: allDone ? now.toISOString() : plan.finishedAt,
    updatedAt: now.toISOString(),
  }
}

export function uncompletePlanDay(plan: UserPlan, day: number, now: Date = new Date()): UserPlan {
  if (!plan.completed[day]) return plan
  const completed = { ...plan.completed }
  delete completed[day]
  return {
    ...plan,
    completed,
    status: plan.status === 'completed' ? 'active' : plan.status,
    finishedAt: undefined,
    updatedAt: now.toISOString(),
  }
}

export function setPlanStatus(plan: UserPlan, status: PlanStatus, now: Date = new Date()): UserPlan {
  if (status === 'completed' && Object.keys(plan.completed).length < plan.schedule.length) return plan
  return { ...plan, status, finishedAt: status === 'completed' ? now.toISOString() : undefined, updatedAt: now.toISOString() }
}

export function restartPlan(plan: UserPlan, startDate: string = toDateKey(), now: Date = new Date()): UserPlan {
  return {
    ...plan,
    startDate,
    completed: {},
    status: 'active',
    finishedAt: undefined,
    updatedAt: now.toISOString(),
  }
}

export function summarizePlanDay(day: PlanDay): string {
  return summarizeChapterIds(day.chapters)
}

export function planDayMinutes(day: PlanDay): number {
  // Average adult reads roughly 200 wpm; a Bible chapter averages ~850 words.
  return Math.max(2, Math.round(day.chapters.length * 4.2))
}

export function canCompletePlan(plan: UserPlan, day: number): boolean {
  return plan.schedule.some((d) => d.day === day) && !plan.completed[day]
}

/** Human readable "6 months" style duration label for a deadline difference. */
export function describeDuration(days: number): string {
  if (days % 365 === 0) return days === 365 ? '1 year' : `${days / 365} years`
  if (days % 30 === 0) return `${days / 30} month${days === 30 ? '' : 's'}`
  if (days >= 60) return `${Math.round(days / 30)} months`
  return `${days} day${days === 1 ? '' : 's'}`
}

export function chapterCountFor(ids: string[]): number {
  return ids.filter((id) => parseChapterId(id) !== null).length
}
