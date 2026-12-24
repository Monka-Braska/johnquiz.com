import type { Difficulty, QuizCategoryId, QuizFormat, QuizPair, QuizQuestion } from '@/types'

type ChoiceFormat = Exclude<QuizFormat, 'fill-blank' | 'match'>

export const QUIZ_FORMAT_LABELS: Record<QuizFormat, string> = {
  'multiple-choice': 'Multiple choice',
  'true-false': 'True or false',
  'fill-blank': 'Fill in the blank',
  'scripture-id': 'Scripture identification',
  'who-said-it': 'Who said it?',
  'complete-verse': 'Complete the verse',
  match: 'Match',
}

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
}

function choice(
  format: ChoiceFormat,
  id: string,
  category: QuizCategoryId,
  difficulty: Difficulty,
  prompt: string,
  options: string[],
  answer: number,
  explanation: string,
  scriptureRef: string,
): QuizQuestion {
  return { id, category, difficulty, format, prompt, options, answer, explanation, scriptureRef, source: 'sample' }
}

export const mc = (
  id: string,
  category: QuizCategoryId,
  difficulty: Difficulty,
  prompt: string,
  options: string[],
  answer: number,
  explanation: string,
  scriptureRef: string,
) => choice('multiple-choice', id, category, difficulty, prompt, options, answer, explanation, scriptureRef)

export const tf = (
  id: string,
  category: QuizCategoryId,
  difficulty: Difficulty,
  prompt: string,
  answer: boolean,
  explanation: string,
  scriptureRef: string,
) => choice('true-false', id, category, difficulty, prompt, ['True', 'False'], answer ? 0 : 1, explanation, scriptureRef)

export const whoSaid = (
  id: string,
  category: QuizCategoryId,
  difficulty: Difficulty,
  prompt: string,
  options: string[],
  answer: number,
  explanation: string,
  scriptureRef: string,
) => choice('who-said-it', id, category, difficulty, prompt, options, answer, explanation, scriptureRef)

export const completeVerse = (
  id: string,
  category: QuizCategoryId,
  difficulty: Difficulty,
  prompt: string,
  options: string[],
  answer: number,
  explanation: string,
  scriptureRef: string,
) => choice('complete-verse', id, category, difficulty, prompt, options, answer, explanation, scriptureRef)

export const scriptureId = (
  id: string,
  category: QuizCategoryId,
  difficulty: Difficulty,
  prompt: string,
  options: string[],
  answer: number,
  explanation: string,
  scriptureRef: string,
) => choice('scripture-id', id, category, difficulty, prompt, options, answer, explanation, scriptureRef)

export const fib = (
  id: string,
  category: QuizCategoryId,
  difficulty: Difficulty,
  prompt: string,
  answer: string,
  accepted: string[],
  explanation: string,
  scriptureRef: string,
): QuizQuestion => ({
  id,
  category,
  difficulty,
  format: 'fill-blank',
  prompt,
  answer,
  accepted: [answer, ...accepted],
  explanation,
  scriptureRef,
  source: 'sample',
})

export const match = (
  id: string,
  category: QuizCategoryId,
  difficulty: Difficulty,
  prompt: string,
  pairs: QuizPair[],
  explanation: string,
  scriptureRef: string,
): QuizQuestion => ({
  id,
  category,
  difficulty,
  format: 'match',
  prompt,
  pairs,
  explanation,
  scriptureRef,
  source: 'sample',
})
