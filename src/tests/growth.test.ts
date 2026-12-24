import { describe, expect, it } from 'vitest'
import { addChapters, applyDayDelta, removeChapters, updateDay } from '@/lib/activity'
import { addDaysKey, diffDays, formatTime12h, greetingForHour, isValidTimeString, lastNDaysKeys, toDateKey, weekKey } from '@/lib/dates'
import {
  activitySeries,
  activityValue,
  bestStreak,
  computeGrowthStats,
  currentStreak,
  hasAnyActivity,
  quietTimeDates,
  readingDates,
} from '@/lib/growth'
import type { DayActivity, UserData } from '@/types'

describe('date helpers', () => {
  it('formats and manipulates local date keys', () => {
    expect(toDateKey(new Date(2026, 11, 24))).toBe('2026-12-24')
    expect(addDaysKey('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDaysKey('2026-03-01', -1)).toBe('2026-02-28')
    expect(diffDays('2026-12-24', '2026-12-31')).toBe(7)
    expect(diffDays('2026-12-31', '2026-12-24')).toBe(-7)
    expect(diffDays('2026-12-24', '2026-12-24')).toBe(0)
    expect(lastNDaysKeys(3, new Date(2026, 11, 24))).toEqual(['2026-12-22', '2026-12-23', '2026-12-24'])
  })

  it('computes Monday-based week keys', () => {
    expect(weekKey(new Date(2026, 11, 21))).toMatch(/^2026-W\d{2}$/)
    expect(weekKey(new Date(2026, 11, 21))).toBe(weekKey(new Date(2026, 11, 27)))
    expect(weekKey(new Date(2026, 11, 21))).not.toBe(weekKey(new Date(2026, 11, 28)))
  })

  it('formats times and validates time strings', () => {
    expect(formatTime12h('07:05')).toBe('7:05 AM')
    expect(formatTime12h('00:00')).toBe('12:00 AM')
    expect(formatTime12h('12:30')).toBe('12:30 PM')
    expect(formatTime12h('21:45')).toBe('9:45 PM')
    expect(isValidTimeString('07:00')).toBe(true)
    expect(isValidTimeString('23:59')).toBe(true)
    expect(isValidTimeString('24:00')).toBe(false)
    expect(isValidTimeString('7:00')).toBe(false)
    expect(greetingForHour(8)).toBe('Good morning')
    expect(greetingForHour(14)).toBe('Good afternoon')
    expect(greetingForHour(19)).toBe('Good evening')
    expect(greetingForHour(23)).toBe('Peaceful night')
  })
})

describe('streaks', () => {
  it('counts a consecutive streak ending today', () => {
    const dates = ['2026-12-22', '2026-12-23', '2026-12-24']
    expect(currentStreak(dates, '2026-12-24')).toBe(3)
  })

  it('keeps yesterday’s streak alive while today is still in progress', () => {
    const dates = ['2026-12-22', '2026-12-23']
    expect(currentStreak(dates, '2026-12-24')).toBe(2)
    expect(currentStreak(dates, '2026-12-25')).toBe(0)
    expect(currentStreak([], '2026-12-24')).toBe(0)
  })

  it('handles gaps and month boundaries', () => {
    expect(currentStreak(['2026-12-24', '2026-12-22'], '2026-12-24')).toBe(1)
    expect(currentStreak(['2026-01-30', '2026-01-31', '2026-02-01'], '2026-02-01')).toBe(3)
  })

  it('finds the best historical streak independent of order and duplicates', () => {
    const dates = ['2026-12-10', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-02', '2026-12-08', '2026-12-09']
    expect(bestStreak(dates)).toBe(3)
    expect(bestStreak([])).toBe(0)
  })
})

describe('activity tracking', () => {
  it('adds chapters once per day and removes them cleanly', () => {
    let activity: Record<string, DayActivity> = {}
    activity = addChapters(activity, '2026-12-24', ['john:1', 'john:2'])
    activity = addChapters(activity, '2026-12-24', ['john:2', 'john:3'])
    expect(activity['2026-12-24'].chaptersRead).toBe(3)
    expect(activity['2026-12-24'].chapterIds).toEqual(['john:1', 'john:2', 'john:3'])
    activity = removeChapters(activity, '2026-12-24', ['john:2'])
    expect(activity['2026-12-24'].chaptersRead).toBe(2)
    expect(activity['2026-12-24'].chapterIds).toEqual(['john:1', 'john:3'])
    expect(removeChapters(activity, '2026-12-25', ['john:1'])).toBe(activity)
  })

  it('applies non-negative daily deltas', () => {
    let activity = applyDayDelta({}, '2026-12-24', { devotionalCompleted: true, minutes: 10 })
    activity = applyDayDelta(activity, '2026-12-24', { quizQuestions: 5, quizCorrect: 4 })
    activity = applyDayDelta(activity, '2026-12-24', { quizQuestions: -99 })
    expect(activity['2026-12-24'].quizQuestions).toBe(0)
    expect(activity['2026-12-24'].devotionalCompleted).toBe(true)
    expect(activity['2026-12-24'].minutes).toBe(10)
    const updated = updateDay(activity, '2026-12-24', (d) => ({ ...d, prayerEntries: 2 }))
    expect(updated['2026-12-24'].prayerEntries).toBe(2)
  })

  it('computes growth stats from user data', () => {
    const today = '2026-12-24'
    const data = {
      activity: {
        '2026-12-22': { date: '2026-12-22', devotionalCompleted: true, chaptersRead: 2, quizQuestions: 5, quizCorrect: 4, prayerEntries: 1 },
        '2026-12-23': { date: '2026-12-23', devotionalCompleted: true, chaptersRead: 1, quizQuestions: 5, quizCorrect: 5 },
        '2026-12-24': { date: '2026-12-24', devotionalCompleted: true, chaptersRead: 3 },
      },
      quizAttempts: [
        {
          id: 'a1',
          mode: 'daily',
          categoryId: 'mixed',
          difficulty: 'mixed',
          dateKey: '2026-12-22',
          questionIds: [],
          answers: [],
          score: 4,
          total: 5,
          points: 50,
          timed: true,
          startedAt: '2026-12-22T08:00:00Z',
          finishedAt: '2026-12-22T08:02:00Z',
          durationSec: 120,
        },
      ],
      prayers: [
        { id: 'p1', type: 'prayer', category: 'Morning', title: 'a', body: 'b', date: today, answered: false, createdAt: today, updatedAt: today },
        { id: 'p2', type: 'prayer', category: 'Morning', title: 'c', body: 'd', date: today, answered: true, createdAt: today, updatedAt: today },
        { id: 'sample', type: 'prayer', category: 'Morning', title: 's', body: 's', date: today, answered: true, createdAt: today, updatedAt: today, isSample: true },
        { id: 'sample2', type: 'prayer', category: 'Morning', title: 's', body: 's', date: today, answered: false, createdAt: today, updatedAt: today, isSample: true },
      ],
      devotionalCompletions: {},
      plans: [],
    } as unknown as UserData
    const stats = computeGrowthStats(data, today)
    expect(stats.quietTimeStreak).toBe(3)
    expect(stats.quietTimeBest).toBe(3)
    expect(stats.readingStreak).toBe(3)
    expect(stats.quizStreak).toBe(2) // yesterday and the day before; today's quiz is still pending
    expect(stats.devotionalsCompleted).toBe(0)
    expect(stats.chaptersRead).toBe(6)
    expect(stats.quizzesAttempted).toBe(1)
    expect(stats.quizAccuracy).toBe(90)
    expect(stats.prayersWritten).toBe(2)
    expect(stats.answeredPrayers).toBe(1)
    expect(stats.totalPoints).toBe(50)
    expect(stats.activeDays).toBe(3)
  })
})

describe('activity charts', () => {
  it('exposes metric values and series over time', () => {
    const day: DayActivity = { date: '2026-12-24', devotionalCompleted: true, chaptersRead: 2, quizQuestions: 0, prayerEntries: 1 }
    expect(hasAnyActivity(day)).toBe(true)
    expect(hasAnyActivity({ date: '2026-12-24' })).toBe(false)
    expect(hasAnyActivity(undefined)).toBe(false)
    expect(activityValue(day, 'devotional')).toBe(1)
    expect(activityValue(day, 'reading')).toBe(2)
    expect(activityValue(day, 'quiz')).toBe(0)
    expect(activityValue(day, 'prayer')).toBe(1)
    expect(activityValue(day, 'overall')).toBe(1)
    expect(activityValue(undefined, 'overall')).toBe(0)

    const activity = { '2026-12-24': day, '2026-12-22': { date: '2026-12-22', chaptersRead: 1 } }
    const series = activitySeries(activity, 4, 'reading', new Date(2026, 11, 24))
    expect(series.map((p) => p.date)).toEqual(['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24'])
    expect(series.map((p) => p.value)).toEqual([0, 1, 0, 2])
  })

  it('extracts quiet time and reading date sets', () => {
    const activity = {
      '2026-12-23': { date: '2026-12-23', devotionalCompleted: true },
      '2026-12-24': { date: '2026-12-24', chaptersRead: 2 },
    }
    expect([...quietTimeDates(activity)]).toEqual(['2026-12-23'])
    expect([...readingDates(activity)]).toEqual(['2026-12-24'])
  })
})
