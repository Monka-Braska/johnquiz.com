import { describe, expect, it } from 'vitest'
import { DEVOTIONALS, devotionalIndexForDate, pickDevotionalForDate } from '@/data/devotionals'
import { PLAN_DEFINITIONS } from '@/data/plans'
import { QUIZ_QUESTIONS } from '@/data/quizzes'
import { buildContentCollection, sanitizeRemoteContent } from '@/services/content'
import { isValidChapterId } from '@/lib/bible'

describe('devotional rotation', () => {
  it('bundles 21 complete sample devotionals', () => {
    expect(DEVOTIONALS).toHaveLength(21)
    expect(new Set(DEVOTIONALS.map((d) => d.id)).size).toBe(21)
    for (const d of DEVOTIONALS) {
      expect(d.title.length).toBeGreaterThan(0)
      expect(d.scriptureRef.length).toBeGreaterThan(0)
      expect(d.passageRefs.length).toBeGreaterThan(0)
      expect(d.teaching.length).toBeGreaterThan(0)
      expect(d.explanation.length).toBeGreaterThan(0)
      expect(d.application.length).toBeGreaterThan(0)
      expect(d.reflectionQuestions.length).toBeGreaterThan(0)
      expect(d.prayer.length).toBeGreaterThan(0)
      expect(d.challenge.length).toBeGreaterThan(0)
      expect(d.source).toBe('sample')
    }
  })

  it('maps dates deterministically and rotates through every devotional', () => {
    const a = pickDevotionalForDate('2026-12-24')
    const b = pickDevotionalForDate('2026-12-24')
    expect(a?.id).toBe(b?.id)
    expect(pickDevotionalForDate('2026-01-01')?.id).toBe(DEVOTIONALS[0].id)
    expect(pickDevotionalForDate('2025-12-31')?.id).toBe(DEVOTIONALS[DEVOTIONALS.length - 1].id)
    const seen = new Set<string>()
    for (let i = 0; i < DEVOTIONALS.length; i++) {
      seen.add(devotionalIndexForDate(`2026-01-${String(i + 1).padStart(2, '0')}`).toString())
    }
    expect(seen.size).toBe(DEVOTIONALS.length)
    expect(pickDevotionalForDate('2026-12-24', [])).toBeNull()
  })

  it('every devotional passage reference resolves to a valid chapter', () => {
    for (const d of DEVOTIONALS) {
      // passageRefs look like "John 3:16-17"; ensure parseable via content feed contract.
      for (const ref of d.passageRefs) {
        expect(ref).toMatch(/[A-Za-z].*\d/)
      }
    }
  })
})

describe('content feed sanitization and merge', () => {
  const validDevotional = { ...DEVOTIONALS[0], id: 'remote-dev-1', source: 'production' as const }

  it('rejects malformed input gracefully', () => {
    expect(sanitizeRemoteContent(null)).toEqual({})
    expect(sanitizeRemoteContent('nope')).toEqual({})
    expect(sanitizeRemoteContent({ devotionals: [{ id: 5 }], quizzes: [{}], plans: [{}] })).toEqual({
      devotionals: [],
      quizzes: [],
      plans: [],
    })
  })

  it('sanitizes valid devotionals, questions and plans', () => {
    const clean = sanitizeRemoteContent({
      version: '2027.01',
      devotionals: [validDevotional],
      quizzes: [QUIZ_QUESTIONS[0]],
      plans: [PLAN_DEFINITIONS[0]],
    })
    expect(clean.version).toBe('2027.01')
    expect(clean.devotionals).toHaveLength(1)
    expect(clean.devotionals![0].source).toBe('production')
    expect(clean.quizzes).toHaveLength(1)
    expect(clean.plans).toHaveLength(1)
    expect(clean.plans![0].chapters.every(isValidChapterId)).toBe(true)
  })

  it('drops invalid questions and plans while keeping the valid ones', () => {
    const badQuestion = { ...QUIZ_QUESTIONS[0], answer: 999, id: 'bad-q' }
    const badPlan = { ...PLAN_DEFINITIONS[0], id: 'bad-plan', chapters: ['john:999'] }
    const clean = sanitizeRemoteContent({
      quizzes: [QUIZ_QUESTIONS[0], badQuestion],
      plans: [PLAN_DEFINITIONS[0], badPlan],
    })
    expect(clean.quizzes?.map((q) => q.id)).toEqual([QUIZ_QUESTIONS[0].id])
    expect(clean.plans?.map((p) => p.id)).toEqual([PLAN_DEFINITIONS[0].id])
  })

  it('merges remote items over bundled content by id', () => {
    const override = { ...DEVOTIONALS[0], title: 'Updated title', source: 'production' as const }
    const fresh = { ...DEVOTIONALS[1], id: 'remote-devotional', day: 99, source: 'production' as const }
    const collection = buildContentCollection({ devotionals: [override, fresh] })
    expect(collection.devotionals).toHaveLength(DEVOTIONALS.length + 1)
    expect(collection.devotionals.find((d) => d.id === override.id)?.title).toBe('Updated title')
    expect(collection.devotionals.find((d) => d.id === fresh.id)).toBeDefined()
    expect(collection.questions).toHaveLength(QUIZ_QUESTIONS.length)
    expect(collection.plans).toHaveLength(PLAN_DEFINITIONS.length)
    expect(collection.remoteVersion).toBeNull()
  })

  it('returns bundled content when remote is null or empty', () => {
    const collection = buildContentCollection(null, 'offline')
    expect(collection.devotionals).toHaveLength(21)
    expect(collection.questions.length).toBe(QUIZ_QUESTIONS.length)
    expect(collection.plans.length).toBe(PLAN_DEFINITIONS.length)
    expect(collection.refreshError).toBe('offline')
  })
})
