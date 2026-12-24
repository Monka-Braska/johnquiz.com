import type { Devotional, QuizQuestion, ReadingPlanDefinition } from '@/types'
import { DEVOTIONALS } from '@/data/devotionals'
import { QUIZ_QUESTIONS } from '@/data/quizzes'
import { PLAN_DEFINITIONS } from '@/data/plans'
import { isValidChapterId } from '@/lib/bible'
import { readJSON, writeJSON } from '@/lib/storage'

/**
 * Content management without app releases:
 * devotionals, quizzes and reading plans can be fetched from a JSON endpoint
 * (settings.contentUrl or VITE_CONTENT_URL) and are merged over the bundled
 * sample content. Remote items are flagged as `production` content.
 */
export interface RemoteContent {
  version?: string
  updatedAt?: string
  devotionals?: Devotional[]
  quizzes?: QuizQuestion[]
  plans?: ReadingPlanDefinition[]
}

export interface ContentCollection {
  devotionals: Devotional[]
  questions: QuizQuestion[]
  plans: ReadingPlanDefinition[]
  remoteVersion: string | null
  remoteUpdatedAt: string | null
  refreshError: string | null
}

const CACHE_KEY = 'grace:content:remote:v1'

const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string')

function sanitizeDevotional(raw: Devotional): Devotional | null {
  if (!raw || typeof raw !== 'object') return null
  if (typeof raw.id !== 'string' || typeof raw.title !== 'string' || typeof raw.scriptureRef !== 'string') return null
  if (!isStringArray(raw.passageRefs) || !isStringArray(raw.teaching) || !isStringArray(raw.explanation)) return null
  if (!isStringArray(raw.application) || !isStringArray(raw.reflectionQuestions)) return null
  if (typeof raw.prayer !== 'string' || typeof raw.challenge !== 'string') return null
  return {
    ...raw,
    day: typeof raw.day === 'number' ? raw.day : 1,
    theme: raw.theme ?? 'Devotional',
    excerpt: raw.excerpt ?? '',
    art: raw.art ?? 'sunrise',
    estimatedMinutes: raw.estimatedMinutes ?? 8,
    source: 'production',
  }
}

function sanitizeQuestion(raw: QuizQuestion): QuizQuestion | null {
  if (!raw || typeof raw !== 'object') return null
  if (typeof raw.id !== 'string' || typeof raw.prompt !== 'string') return null
  if (typeof raw.explanation !== 'string' || typeof raw.scriptureRef !== 'string') return null
  if (!['multiple-choice', 'true-false', 'fill-blank', 'scripture-id', 'who-said-it', 'complete-verse', 'match'].includes(raw.format)) return null
  if (raw.format === 'fill-blank') {
    if (typeof raw.answer !== 'string') return null
  } else if (raw.format === 'match') {
    if (!Array.isArray(raw.pairs) || raw.pairs.length < 2) return null
  } else {
    if (!isStringArray(raw.options) || typeof raw.answer !== 'number' || raw.answer < 0 || raw.answer >= raw.options.length) return null
  }
  if (!['beginner', 'intermediate', 'advanced'].includes(raw.difficulty)) return null
  return { ...raw, source: 'production' }
}

function sanitizePlan(raw: ReadingPlanDefinition): ReadingPlanDefinition | null {
  if (!raw || typeof raw !== 'object') return null
  if (typeof raw.id !== 'string' || typeof raw.title !== 'string' || !isStringArray(raw.chapters)) return null
  const chapters = raw.chapters.filter((c) => isValidChapterId(c))
  if (chapters.length === 0) return null
  const days = Math.max(1, Math.min(Number(raw.days) || chapters.length, chapters.length))
  return {
    ...raw,
    chapters,
    days,
    subtitle: raw.subtitle ?? '',
    description: raw.description ?? '',
    category: raw.category ?? 'topical',
    paceLabel: raw.paceLabel ?? `About ${Math.ceil(chapters.length / days)} chapters a day`,
    intensity: raw.intensity ?? 'steady',
    art: raw.art ?? 'sunrise',
    source: 'production',
  }
}

export function sanitizeRemoteContent(input: unknown): RemoteContent {
  if (!input || typeof input !== 'object') return {}
  const raw = input as Record<string, unknown>
  const out: RemoteContent = {}
  if (typeof raw.version === 'string') out.version = raw.version
  if (typeof raw.updatedAt === 'string') out.updatedAt = raw.updatedAt
  if (Array.isArray(raw.devotionals)) {
    out.devotionals = raw.devotionals.map((d) => sanitizeDevotional(d as Devotional)).filter((d): d is Devotional => d !== null)
  }
  if (Array.isArray(raw.quizzes)) {
    out.quizzes = raw.quizzes.map((q) => sanitizeQuestion(q as QuizQuestion)).filter((q): q is QuizQuestion => q !== null)
  }
  if (Array.isArray(raw.plans)) {
    out.plans = raw.plans.map((p) => sanitizePlan(p as ReadingPlanDefinition)).filter((p): p is ReadingPlanDefinition => p !== null)
  }
  return out
}

export function loadCachedRemoteContent(): RemoteContent | null {
  return readJSON<RemoteContent | null>(CACHE_KEY, null)
}

export function clearCachedRemoteContent(): void {
  try {
    localStorage.removeItem(CACHE_KEY)
  } catch {
    /* ignore */
  }
}

export async function fetchRemoteContent(url: string): Promise<RemoteContent> {
  const trimmed = url.trim()
  if (!/^https?:\/\//i.test(trimmed)) throw new Error('Enter a full https:// URL for the content feed.')
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 12000)
  try {
    const response = await fetch(trimmed, { headers: { Accept: 'application/json' }, signal: controller.signal })
    if (!response.ok) throw new Error(`Content server responded with ${response.status}.`)
    const json = await response.json()
    const clean = sanitizeRemoteContent(json)
    clean.updatedAt = clean.updatedAt ?? new Date().toISOString()
    writeJSON(CACHE_KEY, clean)
    return clean
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw new Error('The content server took too long to respond.')
    throw err instanceof Error ? err : new Error('Unable to load content feed.')
  } finally {
    clearTimeout(timeout)
  }
}

function mergeById<T extends { id: string }>(base: T[], extra: T[] | undefined): T[] {
  if (!extra || extra.length === 0) return base
  const map = new Map<string, T>()
  for (const item of base) map.set(item.id, item)
  for (const item of extra) map.set(item.id, item)
  return [...map.values()]
}

export function buildContentCollection(remote: RemoteContent | null, refreshError: string | null = null): ContentCollection {
  return {
    devotionals: mergeById(DEVOTIONALS, remote?.devotionals).sort((a, b) => a.day - b.day || a.id.localeCompare(b.id)),
    questions: mergeById(QUIZ_QUESTIONS, remote?.quizzes),
    plans: mergeById(PLAN_DEFINITIONS, remote?.plans),
    remoteVersion: remote?.version ?? null,
    remoteUpdatedAt: remote?.updatedAt ?? null,
    refreshError,
  }
}

export const SAMPLE_CONTENT_SUMMARY = {
  devotionals: DEVOTIONALS.length,
  questions: QUIZ_QUESTIONS.length,
  plans: PLAN_DEFINITIONS.length,
}
