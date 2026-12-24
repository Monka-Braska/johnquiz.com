import type { QuizQuestion } from '@/types'
import { QUIZ_PART_1 } from './part-1'
import { QUIZ_PART_2 } from './part-2'
import { QUIZ_PART_3 } from './part-3'

/** Bundled sample question bank: 14 categories, all seven quiz formats. */
export const QUIZ_QUESTIONS: QuizQuestion[] = [...QUIZ_PART_1, ...QUIZ_PART_2, ...QUIZ_PART_3]

export { QUIZ_CATEGORIES, QUIZ_CATEGORY_BY_ID } from './categories'
export type { QuizCategoryMeta } from './categories'
export { QUIZ_FORMAT_LABELS, DIFFICULTY_LABELS } from './helpers'
