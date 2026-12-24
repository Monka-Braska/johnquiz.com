import type {
  Difficulty,
  QuizAnswerRecord,
  QuizAttempt,
  QuizCategoryId,
  QuizMode,
  QuizQuestion,
} from '@/types'
import { toDateKey, weekKey } from './dates'
import { hashString, normalizeAnswer, seededRandom, shuffle, uid } from './utils'

export function isChoiceFormat(question: QuizQuestion): boolean {
  return question.format !== 'fill-blank' && question.format !== 'match'
}

/** Checks a user's answer against a question's verified answer key. */
export function evaluateAnswer(question: QuizQuestion, given: number | string | string[] | null | undefined): boolean {
  if (given === null || given === undefined) return false
  if (question.format === 'fill-blank') {
    if (typeof given !== 'string') return false
    const normalized = normalizeAnswer(given)
    if (!normalized) return false
    const accepted = question.accepted ?? (typeof question.answer === 'string' ? [question.answer] : [])
    return accepted.some((a) => normalizeAnswer(a) === normalized)
  }
  if (question.format === 'match') {
    if (!Array.isArray(given) || !question.pairs) return false
    return question.pairs.every((pair, i) => given[i] === pair.right)
  }
  return typeof given === 'number' && given === question.answer
}

export function pointsForQuestion(question: QuizQuestion, correct: boolean, mode: QuizMode = 'practice'): number {
  if (!correct) return 0
  const base = question.difficulty === 'beginner' ? 10 : question.difficulty === 'intermediate' ? 12 : 15
  const modeBonus = mode === 'weekly' ? 5 : mode === 'daily' ? 2 : 0
  return base + modeBonus
}

export interface PickOptions {
  categoryId: QuizCategoryId | 'mixed'
  difficulty: Difficulty | 'mixed'
  count: number
  seed?: number
}

/** Selects questions, preferring category variety when `categoryId` is mixed. */
export function pickQuestions(questions: QuizQuestion[], options: PickOptions): QuizQuestion[] {
  const rng = seededRandom(options.seed ?? Math.floor(Math.random() * 2 ** 31))
  const pool = questions.filter(
    (q) =>
      (options.categoryId === 'mixed' || q.category === options.categoryId) &&
      (options.difficulty === 'mixed' || q.difficulty === options.difficulty),
  )
  const shuffled = shuffle(pool, rng)
  if (options.categoryId !== 'mixed') return shuffled.slice(0, options.count)

  const picked: QuizQuestion[] = []
  const usedCategories = new Set<string>()
  for (const q of shuffled) {
    if (picked.length >= options.count) break
    if (!usedCategories.has(q.category)) {
      picked.push(q)
      usedCategories.add(q.category)
    }
  }
  for (const q of shuffled) {
    if (picked.length >= options.count) break
    if (!picked.includes(q)) picked.push(q)
  }
  return picked
}

export const DAILY_QUIZ_SIZE = 7
export const WEEKLY_QUIZ_SIZE = 12

export function dailyQuizSeed(dateKey: string): number {
  return hashString(`daily-quiz:${dateKey}`)
}

export function pickDailyQuiz(questions: QuizQuestion[], dateKey: string): QuizQuestion[] {
  return pickQuestions(questions, {
    categoryId: 'mixed',
    difficulty: 'mixed',
    count: DAILY_QUIZ_SIZE,
    seed: dailyQuizSeed(dateKey),
  })
}

export function weeklyQuizSeed(key: string): number {
  return hashString(`weekly-challenge:${key}`)
}

export function pickWeeklyQuiz(questions: QuizQuestion[], key: string): QuizQuestion[] {
  const challenging = questions.filter((q) => q.difficulty !== 'beginner')
  return pickQuestions(challenging.length >= WEEKLY_QUIZ_SIZE ? challenging : questions, {
    categoryId: 'mixed',
    difficulty: 'mixed',
    count: WEEKLY_QUIZ_SIZE,
    seed: weeklyQuizSeed(key),
  })
}

export interface BuildAttemptInput {
  mode: QuizMode
  categoryId: QuizCategoryId | 'mixed'
  difficulty: Difficulty | 'mixed'
  questions: QuizQuestion[]
  answers: QuizAnswerRecord[]
  timed: boolean
  startedAt: string
  finishedAt: string
  dateKey?: string
  week?: string
}

export function buildAttempt(input: BuildAttemptInput): QuizAttempt {
  const score = input.answers.filter((a) => a.correct).length
  const byId = new Map(input.questions.map((q) => [q.id, q]))
  const points = input.answers.reduce((sum, a) => {
    const q = byId.get(a.questionId)
    return sum + (q ? pointsForQuestion(q, a.correct, input.mode) : 0)
  }, 0)
  const started = new Date(input.startedAt).getTime()
  const finished = new Date(input.finishedAt).getTime()
  return {
    id: uid('quiz'),
    mode: input.mode,
    categoryId: input.categoryId,
    difficulty: input.difficulty,
    dateKey: input.dateKey ?? toDateKey(new Date(input.finishedAt)),
    weekKey: input.week,
    questionIds: input.questions.map((q) => q.id),
    answers: input.answers,
    score,
    total: input.questions.length,
    points,
    timed: input.timed,
    startedAt: input.startedAt,
    finishedAt: input.finishedAt,
    durationSec: Math.max(1, Math.round((finished - started) / 1000)),
  }
}

export function attemptPercent(attempt: QuizAttempt): number {
  return attempt.total ? Math.round((attempt.score / attempt.total) * 100) : 0
}

export function performanceMessage(percent: number): { title: string; message: string } {
  if (percent === 100) {
    return { title: 'Excellent work!', message: 'A perfect score — let your heart rejoice in what you have learned and give thanks to God.' }
  }
  if (percent >= 80) {
    return { title: 'Well done!', message: 'You know this ground well. Review the explanations to make it your own.' }
  }
  if (percent >= 60) {
    return { title: 'Growing stronger', message: 'A good effort. Look again at the questions you missed — that is where learning happens.' }
  }
  if (percent >= 40) {
    return { title: 'A faithful start', message: 'Every question you review is a seed planted. Take your time with the explanations and try again.' }
  }
  return { title: 'Keep seeking', message: 'Learning Scripture is a lifelong joy. Read the explanations and the verses, then return with fresh courage.' }
}

export interface CategoryProgress {
  categoryId: QuizCategoryId
  attempted: number
  correct: number
  accuracy: number
}

/** Accuracy by category, computed from every answered question across attempts. */
export function categoryProgress(attempts: QuizAttempt[], questions: QuizQuestion[]): CategoryProgress[] {
  const questionById = new Map(questions.map((q) => [q.id, q]))
  const totals = new Map<QuizCategoryId, { attempted: number; correct: number }>()
  for (const attempt of attempts) {
    for (const answer of attempt.answers) {
      const q = questionById.get(answer.questionId)
      if (!q) continue
      const current = totals.get(q.category) ?? { attempted: 0, correct: 0 }
      current.attempted += 1
      if (answer.correct) current.correct += 1
      totals.set(q.category, current)
    }
  }
  return [...totals.entries()].map(([categoryId, t]) => ({
    categoryId,
    attempted: t.attempted,
    correct: t.correct,
    accuracy: t.attempted ? Math.round((t.correct / t.attempted) * 100) : 0,
  }))
}

export function bestAttemptPercent(attempts: QuizAttempt[], categoryId?: QuizCategoryId | 'mixed'): number {
  const relevant = categoryId
    ? attempts.filter((a) => (categoryId === 'mixed' ? a.mode !== 'category' : a.categoryId === categoryId))
    : attempts
  return relevant.reduce((best, a) => Math.max(best, attemptPercent(a)), 0)
}

export function weekKeyNow(date: Date = new Date()): string {
  return weekKey(date)
}

/** Deterministic shuffling of options for match questions. */
export function shuffledRights(question: QuizQuestion, seed: number): string[] {
  if (!question.pairs) return []
  return shuffle(question.pairs.map((p) => p.right), seededRandom(seed))
}
