import { describe, expect, it } from 'vitest'
import { PLAN_DEFINITIONS, buildBookPlanDefinition } from '@/data/plans'
import { allChapterIds, isValidChapterId, testamentChapterIds } from '@/lib/bible'
import {
  canCompletePlan,
  completePlanDay,
  createUserPlan,
  generateSchedule,
  getPlanProgress,
  getTodayAssignment,
  planDayDate,
  restartPlan,
  setPlanStatus,
  uncompletePlanDay,
} from '@/lib/plans'

const plan = (id: string) => {
  const found = PLAN_DEFINITIONS.find((p) => p.id === id)
  if (!found) throw new Error(`missing plan ${id}`)
  return found
}

describe('reading plan definitions', () => {
  it('whole-Bible plans cover every chapter exactly once', () => {
    for (const id of ['bible-30', 'bible-90', 'bible-180', 'bible-365']) {
      const p = plan(id)
      expect(p.chapters).toHaveLength(1189)
      expect(new Set(p.chapters).size).toBe(1189)
      expect(p.chapters).toEqual(allChapterIds())
      expect(p.category).toBe('full-bible')
      expect(p.days).toBe(Number(id.split('-')[1]))
    }
  })

  it('Testament plans cover their testament exactly once', () => {
    for (const id of ['nt-30', 'nt-90']) {
      const p = plan(id)
      expect(p.chapters).toEqual(testamentChapterIds('NT'))
      expect(p.chapters).toHaveLength(260)
    }
    const ot = plan('ot-365')
    expect(ot.chapters).toEqual(testamentChapterIds('OT'))
    expect(ot.chapters).toHaveLength(929)
  })

  it('has unique plan ids and valid chapter lists everywhere', () => {
    const ids = PLAN_DEFINITIONS.map((p) => p.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const p of PLAN_DEFINITIONS) {
      expect(p.days).toBeGreaterThan(0)
      expect(p.days).toBeLessThanOrEqual(p.chapters.length)
      expect(p.chapters.length).toBeGreaterThan(0)
      expect(new Set(p.chapters).size, `duplicate chapter in ${p.id}`).toBe(p.chapters.length)
      expect(p.chapters.every(isValidChapterId), `invalid chapter in ${p.id}`).toBe(true)
      expect(p.title.length).toBeGreaterThan(0)
      expect(p.source).toBe('sample')
    }
  })

  it('covers the requested curated library of 15 plans', () => {
    expect(PLAN_DEFINITIONS.length).toBeGreaterThanOrEqual(15)
    for (const id of ['gospels-30', 'psalms-30', 'proverbs-31', 'john-21', 'acts-28', 'romans-16', 'revelation-22', 'wisdom-31']) {
      expect(PLAN_DEFINITIONS.some((p) => p.id === id)).toBe(true)
    }
  })

  it('builds per-book plans with arbitrary duration', () => {
    const john = buildBookPlanDefinition('john', 21)!
    expect(john.chapters).toHaveLength(21)
    expect(john.days).toBe(21)
    expect(john.category).toBe('book')
    const psalms = buildBookPlanDefinition('psalms', 30)!
    expect(psalms.chapters).toHaveLength(150)
    expect(psalms.days).toBe(30)
    // Duration is clamped to the number of chapters available.
    const jude = buildBookPlanDefinition('jude', 5)!
    expect(jude.days).toBe(1)
    expect(buildBookPlanDefinition('unknown', 10)).toBeNull()
  })
})

describe('schedule generation', () => {
  it('distributes chapters evenly in canonical order with no loss or duplication', () => {
    const chapters = allChapterIds()
    for (const days of [30, 90, 180, 365]) {
      const schedule = generateSchedule(chapters, days)
      expect(schedule).toHaveLength(days)
      const flat = schedule.flatMap((d) => d.chapters)
      expect(flat).toEqual(chapters)
      const sizes = schedule.map((d) => d.chapters.length)
      expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1)
      expect(schedule.map((d) => d.day)).toEqual(Array.from({ length: days }, (_, i) => i + 1))
    }
  })

  it('clamps days to the chapter count and handles a single chapter', () => {
    const schedule = generateSchedule(['john:1', 'john:2', 'john:3'], 10)
    expect(schedule).toHaveLength(3)
    expect(schedule.every((d) => d.chapters.length === 1)).toBe(true)
    expect(generateSchedule(['jude:1'], 5)).toEqual([{ day: 1, chapters: ['jude:1'] }])
  })
})

describe('user plans', () => {
  const input = {
    title: 'John in 5 days',
    category: 'custom' as const,
    startDate: '2026-12-24',
    days: 5,
    chapters: ['john:1', 'john:2', 'john:3', 'john:4', 'john:5'],
  }

  it('creates a plan with a generated schedule and active status', () => {
    const userPlan = createUserPlan(input)
    expect(userPlan.status).toBe('active')
    expect(userPlan.schedule).toHaveLength(5)
    expect(userPlan.completed).toEqual({})
    expect(userPlan.id).toMatch(/^plan_/)
  })

  it('rejects invalid, duplicate, or empty chapter lists', () => {
    expect(() => createUserPlan({ ...input, chapters: [] })).toThrow(/at least one/i)
    expect(() => createUserPlan({ ...input, chapters: ['john:99'] })).toThrow(/invalid chapter/i)
    expect(() => createUserPlan({ ...input, chapters: ['john:1', 'john:1'] })).toThrow(/duplicate/i)
  })

  it('requires explicit completion of each day and tracks progress', () => {
    const userPlan = createUserPlan(input)
    const progressBefore = getPlanProgress(userPlan, '2026-12-24')
    expect(progressBefore.completedDays).toBe(0)
    expect(progressBefore.percent).toBe(0)
    expect(progressBefore.currentDay).toBe(1)
    expect(progressBefore.todayDay).toBe(1)
    expect(getTodayAssignment(userPlan, '2026-12-24')?.day).toBe(1)
    expect(canCompletePlan(userPlan, 1)).toBe(true)

    // Completing day 1 does not auto-complete later days.
    const day1 = completePlanDay(userPlan, 1, new Date('2026-12-24T08:00:00Z'))
    expect(Object.keys(day1.completed)).toEqual(['1'])
    expect(getPlanProgress(day1, '2026-12-24').daysAhead).toBe(0)
    const progress = getPlanProgress(day1, '2026-12-25')
    expect(progress.completedDays).toBe(1)
    expect(progress.percent).toBe(20)
    expect(progress.currentDay).toBe(2)
    expect(progress.todayDay).toBe(2)
    expect(progress.daysAhead).toBe(-1)
    expect(progress.chaptersCompleted).toBe(1)
    expect(progress.isComplete).toBe(false)
    expect(canCompletePlan(day1, 1)).toBe(false)

    // Invalid day is a no-op.
    expect(completePlanDay(day1, 99)).toBe(day1)
  })

  it('completes the plan only when every day is checked off', () => {
    let p = createUserPlan(input)
    for (let day = 1; day <= 5; day++) p = completePlanDay(p, day, new Date('2026-12-24T08:00:00Z'))
    expect(p.status).toBe('completed')
    expect(p.finishedAt).toBeTruthy()
    const progress = getPlanProgress(p, '2026-12-24')
    expect(progress.isComplete).toBe(true)
    expect(progress.percent).toBe(100)
    expect(progress.currentDay).toBeNull()
    expect(getTodayAssignment(p, '2026-12-24')?.day).toBe(1)
    expect(getTodayAssignment(p, '2026-12-30')).toBeNull()
    expect(planDayDate('2026-12-24', 3)).toBe('2026-12-26')
  })

  it('uncompleting a day reopens a completed plan', () => {
    let p = createUserPlan(input)
    for (let day = 1; day <= 5; day++) p = completePlanDay(p, day)
    expect(p.status).toBe('completed')
    const reopened = uncompletePlanDay(p, 3)
    expect(reopened.status).toBe('active')
    expect(reopened.finishedAt).toBeUndefined()
    expect(Object.keys(reopened.completed).sort()).toEqual(['1', '2', '4', '5'])
    expect(uncompletePlanDay(reopened, 3)).toBe(reopened)
  })

  it('supports pause, resume, restart and manual status changes', () => {
    let p = createUserPlan(input)
    p = completePlanDay(p, 1)
    const paused = setPlanStatus(p, 'paused')
    expect(paused.status).toBe('paused')
    // Paused plans stay paused when a day is completed.
    expect(completePlanDay(paused, 2).status).toBe('paused')
    // Cannot mark an unfinished plan completed manually.
    expect(setPlanStatus(p, 'completed')).toBe(p)
    const restarted = restartPlan(p, '2027-01-01')
    expect(restarted.status).toBe('active')
    expect(restarted.completed).toEqual({})
    expect(restarted.startDate).toBe('2027-01-01')
    expect(restarted.finishedAt).toBeUndefined()
  })
})
