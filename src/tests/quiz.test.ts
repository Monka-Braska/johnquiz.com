import { describe, expect, it } from 'vitest'
import { QUIZ_CATEGORIES, QUIZ_QUESTIONS } from '@/data/quizzes'
import {
  DAILY_QUIZ_SIZE,
  WEEKLY_QUIZ_SIZE,
  attemptPercent,
  bestAttemptPercent,
  buildAttempt,
  categoryProgress,
  dailyQuizSeed,
  evaluateAnswer,
  isChoiceFormat,
  performanceMessage,
  pickDailyQuiz,
  pickQuestions,
  pickWeeklyQuiz,
  pointsForQuestion,
  shuffledRights,
} from '@/lib/quiz'
import type { QuizAnswerRecord, QuizCategoryId, QuizQuestion } from '@/types'

const mcQuestion = QUIZ_QUESTIONS.find((q) => q.format === 'multiple-choice' && q.options)!

describe('quiz bank', () => {
  it('has 14 categories and at least 126 questions', () => {
    expect(QUIZ_CATEGORIES).toHaveLength(14)
    expect(new Set(QUIZ_CATEGORIES.map((c) => c.id)).size).toBe(14)
    expect(QUIZ_QUESTIONS.length).toBeGreaterThanOrEqual(126)
  })

  it('has unique ids across all questions', () => {
    const ids = QUIZ_QUESTIONS.map((q) => q.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('only references known categories', () => {
    const known = new Set(QUIZ_CATEGORIES.map((c) => c.id))
    for (const q of QUIZ_QUESTIONS) {
      expect(known.has(q.category), `unknown category on ${q.id}`).toBe(true)
    }
  })

  it('covers all seven formats, three difficulties and every category', () => {
    expect(new Set(QUIZ_QUESTIONS.map((q) => q.format))).toEqual(
      new Set(['multiple-choice', 'true-false', 'fill-blank', 'scripture-id', 'who-said-it', 'complete-verse', 'match']),
    )
    expect(new Set(QUIZ_QUESTIONS.map((q) => q.difficulty))).toEqual(new Set(['beginner', 'intermediate', 'advanced']))
    const counts = new Map<QuizCategoryId, number>()
    for (const q of QUIZ_QUESTIONS) counts.set(q.category, (counts.get(q.category) ?? 0) + 1)
    for (const c of QUIZ_CATEGORIES) {
      expect(counts.get(c.id) ?? 0, `no questions in ${c.id}`).toBeGreaterThanOrEqual(6)
    }
  })

  it('every question has a valid answer key, explanation and scripture reference', () => {
    for (const q of QUIZ_QUESTIONS) {
      expect(q.prompt.trim().length, `empty prompt on ${q.id}`).toBeGreaterThan(0)
      expect(q.explanation.trim().length, `missing explanation on ${q.id}`).toBeGreaterThan(0)
      expect(q.scriptureRef.trim().length, `missing scriptureRef on ${q.id}`).toBeGreaterThan(0)
      expect(q.scriptureRef, `scriptureRef should look like a reference on ${q.id}`).toMatch(/[A-Za-z].*\d/)
      expect(q.source).toBe('sample')
      if (q.format === 'fill-blank') {
        expect(typeof q.answer).toBe('string')
        expect((q.answer as string).trim().length).toBeGreaterThan(0)
        expect(q.accepted?.length ?? 0).toBeGreaterThan(0)
      } else if (q.format === 'match') {
        expect(Array.isArray(q.pairs)).toBe(true)
        expect(q.pairs!.length).toBeGreaterThanOrEqual(2)
        for (const pair of q.pairs!) {
          expect(pair.left.trim().length).toBeGreaterThan(0)
          expect(pair.right.trim().length).toBeGreaterThan(0)
        }
        expect(new Set(q.pairs!.map((p) => p.right)).size, `duplicate match answers on ${q.id}`).toBe(q.pairs!.length)
      } else {
        expect(Array.isArray(q.options)).toBe(true)
        expect(q.options!.length).toBeGreaterThanOrEqual(2)
        expect(new Set(q.options!).size, `duplicate options on ${q.id}`).toBe(q.options!.length)
        expect(typeof q.answer).toBe('number')
        expect(q.answer as number).toBeGreaterThanOrEqual(0)
        expect(q.answer as number).toBeLessThan(q.options!.length)
        if (q.format === 'true-false') expect(q.options).toEqual(['True', 'False'])
      }
    }
  })
})

describe('evaluateAnswer', () => {
  const fibQuestion = QUIZ_QUESTIONS.find((q) => q.format === 'fill-blank')!
  const matchQuestion = QUIZ_QUESTIONS.find((q) => q.format === 'match')!

  it('grades choice questions by index', () => {
    expect(isChoiceFormat(mcQuestion)).toBe(true)
    expect(evaluateAnswer(mcQuestion, mcQuestion.answer as number)).toBe(true)
    const wrong = ((mcQuestion.answer as number) + 1) % mcQuestion.options!.length
    expect(evaluateAnswer(mcQuestion, wrong)).toBe(false)
    expect(evaluateAnswer(mcQuestion, null)).toBe(false)
    expect(evaluateAnswer(mcQuestion, undefined)).toBe(false)
    expect(evaluateAnswer(mcQuestion, '0')).toBe(false)
  })

  it('grades fill-in-the-blank case-insensitively with normalization and accepted answers', () => {
    expect(isChoiceFormat(fibQuestion)).toBe(false)
    const answer = fibQuestion.answer as string
    expect(evaluateAnswer(fibQuestion, answer)).toBe(true)
    expect(evaluateAnswer(fibQuestion, answer.toUpperCase())).toBe(true)
    expect(evaluateAnswer(fibQuestion, `  ${answer.toLowerCase()}  `)).toBe(true)
    for (const accepted of fibQuestion.accepted ?? []) {
      expect(evaluateAnswer(fibQuestion, accepted)).toBe(true)
    }
    expect(evaluateAnswer(fibQuestion, 'definitely-not-the-answer-xyz')).toBe(false)
    expect(evaluateAnswer(fibQuestion, '')).toBe(false)
    expect(evaluateAnswer(fibQuestion, null)).toBe(false)
    expect(evaluateAnswer(fibQuestion, 42)).toBe(false)
  })

  it('grades match questions by ordered right-hand pairs', () => {
    expect(isChoiceFormat(matchQuestion)).toBe(false)
    const correct = matchQuestion.pairs!.map((p) => p.right)
    expect(evaluateAnswer(matchQuestion, correct)).toBe(true)
    expect(evaluateAnswer(matchQuestion, [...correct].reverse())).toBe(false)
    expect(evaluateAnswer(matchQuestion, correct.slice(0, 1))).toBe(false)
    expect(evaluateAnswer(matchQuestion, 'nope')).toBe(false)
  })

  it('shuffles match answers deterministically for a seed', () => {
    const a = shuffledRights(matchQuestion, 123)
    const b = shuffledRights(matchQuestion, 123)
    expect(a).toEqual(b)
    expect([...a].sort()).toEqual(matchQuestion.pairs!.map((p) => p.right).sort())
    expect(shuffledRights(mcQuestion, 1)).toEqual([])
  })
})

describe('quiz selection and scoring', () => {
  it('picks the requested number of questions for a category', () => {
    const picked = pickQuestions(QUIZ_QUESTIONS, {
      categoryId: 'life-of-jesus',
      difficulty: 'mixed',
      count: 5,
      seed: 7,
    })
    expect(picked).toHaveLength(5)
    expect(picked.every((q) => q.category === 'life-of-jesus')).toBe(true)
    expect(new Set(picked.map((q) => q.id)).size).toBe(5)
  })

  it('respects difficulty filters', () => {
    const picked = pickQuestions(QUIZ_QUESTIONS, {
      categoryId: 'mixed',
      difficulty: 'advanced',
      count: 10,
      seed: 11,
    })
    expect(picked.every((q) => q.difficulty === 'advanced')).toBe(true)
  })

  it('mixes categories when categoryId is mixed and is deterministic per seed', () => {
    const a = pickQuestions(QUIZ_QUESTIONS, { categoryId: 'mixed', difficulty: 'mixed', count: 12, seed: 99 })
    const b = pickQuestions(QUIZ_QUESTIONS, { categoryId: 'mixed', difficulty: 'mixed', count: 12, seed: 99 })
    expect(a.map((q) => q.id)).toEqual(b.map((q) => q.id))
    expect(a).toHaveLength(12)
    expect(new Set(a.map((q) => q.category)).size).toBeGreaterThanOrEqual(8)
    expect(new Set(a.map((q) => q.id)).size).toBe(12)
  })

  it('builds deterministic daily and weekly quizzes', () => {
    const daily = pickDailyQuiz(QUIZ_QUESTIONS, '2026-12-24')
    expect(daily).toHaveLength(DAILY_QUIZ_SIZE)
    expect(pickDailyQuiz(QUIZ_QUESTIONS, '2026-12-24').map((q) => q.id)).toEqual(daily.map((q) => q.id))
    expect(pickDailyQuiz(QUIZ_QUESTIONS, '2026-12-25').map((q) => q.id)).not.toEqual(daily.map((q) => q.id))
    expect(dailyQuizSeed('2026-12-24')).toBe(dailyQuizSeed('2026-12-24'))

    const weekly = pickWeeklyQuiz(QUIZ_QUESTIONS, '2026-W52')
    expect(weekly).toHaveLength(WEEKLY_QUIZ_SIZE)
    expect(weekly.every((q) => q.difficulty !== 'beginner')).toBe(true)
    expect(new Set(weekly.map((q) => q.id)).size).toBe(WEEKLY_QUIZ_SIZE)
    expect(pickWeeklyQuiz(QUIZ_QUESTIONS, '2026-W52').map((q) => q.id)).toEqual(weekly.map((q) => q.id))
  })

  it('awards points by difficulty and mode', () => {
    const make = (difficulty: QuizQuestion['difficulty']) => ({ ...mcQuestion, difficulty })
    expect(pointsForQuestion(make('beginner'), false, 'daily')).toBe(0)
    expect(pointsForQuestion(make('beginner'), true, 'practice')).toBe(10)
    expect(pointsForQuestion(make('intermediate'), true, 'daily')).toBe(14)
    expect(pointsForQuestion(make('advanced'), true, 'weekly')).toBe(20)
  })

  it('builds an attempt summary with score, points and duration', () => {
    const questions = QUIZ_QUESTIONS.slice(0, 4)
    const answers: QuizAnswerRecord[] = questions.map((q, i) => ({
      questionId: q.id,
      given: i === 0 ? '' : typeof q.answer === 'number' ? q.answer : (q.answer as string),
      correct: i < 3,
      timeMs: 1200,
    }))
    const attempt = buildAttempt({
      mode: 'category',
      categoryId: questions[0].category,
      difficulty: 'mixed',
      questions,
      answers,
      timed: true,
      startedAt: '2026-12-24T10:00:00.000Z',
      finishedAt: '2026-12-24T10:01:30.000Z',
    })
    expect(attempt.score).toBe(3)
    expect(attempt.total).toBe(4)
    expect(attempt.durationSec).toBe(90)
    expect(attempt.timed).toBe(true)
    expect(attempt.points).toBe(
      questions.reduce((s, q, i) => s + pointsForQuestion(q, i < 3, 'practice'), 0),
    )
    expect(attemptPercent(attempt)).toBe(75)
    expect(performanceMessage(75).title).toBe('Growing stronger')
    expect(performanceMessage(100).title).toBe('Excellent work!')
  })

  it('computes category progress and best percentages from attempts', () => {
    const q1 = QUIZ_QUESTIONS[0]
    const q2 = QUIZ_QUESTIONS.find((q) => q.category !== q1.category)!
    const attempt = buildAttempt({
      mode: 'category',
      categoryId: q1.category,
      difficulty: 'mixed',
      questions: [q1, q2],
      answers: [
        { questionId: q1.id, given: q1.answer as number, correct: true, timeMs: 1000 },
        { questionId: q2.id, given: '', correct: false, timeMs: 1000 },
      ],
      timed: false,
      startedAt: '2026-12-24T10:00:00.000Z',
      finishedAt: '2026-12-24T10:00:20.000Z',
    })
    const progress = categoryProgress([attempt], QUIZ_QUESTIONS)
    const p1 = progress.find((p) => p.categoryId === q1.category)!
    const p2 = progress.find((p) => p.categoryId === q2.category)!
    expect(p1).toMatchObject({ attempted: 1, correct: 1, accuracy: 100 })
    expect(p2).toMatchObject({ attempted: 1, correct: 0, accuracy: 0 })
    expect(bestAttemptPercent([attempt])).toBe(50)
    expect(bestAttemptPercent([attempt], q1.category)).toBe(50)
    expect(bestAttemptPercent([attempt], 'old-testament')).toBeGreaterThanOrEqual(0)
  })
})
