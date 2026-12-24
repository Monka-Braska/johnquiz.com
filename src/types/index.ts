export type Testament = 'OT' | 'NT'

export type BibleVersionId = 'KJV' | 'ASV' | 'WEB' | 'BSB' | 'YLT' | 'DARBY' | 'BBE' | 'DRA'

export interface BibleVersion {
  code: BibleVersionId
  name: string
  shortName: string
  language: string
  year: string
  license: string
  licenseNote: string
  source: string
  sourceUrl: string
  books: number
  chapters: number
  verses: number
}

export interface BookMeta {
  id: string
  name: string
  abbrev: string
  testament: Testament
  order: number
  chapters: number
  verses: number
}

export interface Book extends Omit<BookMeta, 'chapters'> {
  /** chapters[chapterIndex][verseIndex] = verse text */
  chapters: string[][]
}

export interface PassageVerse {
  bookId: string
  bookName: string
  chapter: number
  verse: number
  text: string
}

export interface ResolvedPassage {
  /** Normalised display reference, e.g. "John 3:16-18" */
  label: string
  verses: PassageVerse[]
  text: string
}

export type ContentSource = 'sample' | 'production'

export type ArtVariant =
  | 'sunrise'
  | 'still-waters'
  | 'olive-branch'
  | 'lamp'
  | 'mountain-path'
  | 'dove'
  | 'open-book'
  | 'mustard-seed'
  | 'shepherd'
  | 'vine'

/* ------------------------------------------------------------------ */
/* Devotionals                                                         */
/* ------------------------------------------------------------------ */

export interface Devotional {
  id: string
  /** Position in the rotating devotional calendar (1-based). */
  day: number
  title: string
  theme: string
  scriptureRef: string
  /** References parsed & resolved from the bundled Bible text. */
  passageRefs: string[]
  art: ArtVariant
  /** Short poetic line shown on cards. */
  excerpt: string
  teaching: string[]
  explanation: string[]
  application: string[]
  reflectionQuestions: string[]
  prayer: string
  challenge: string
  estimatedMinutes: number
  source: ContentSource
}

export interface DevotionalReflection {
  /** questionIndex -> answer */
  answers: Record<number, string>
  /** free-form journal note */
  note: string
  updatedAt: string
}

export interface DevotionalCompletion {
  date: string
  devotionalId: string
  completedAt: string
}

/* ------------------------------------------------------------------ */
/* Bible reader                                                        */
/* ------------------------------------------------------------------ */

export interface Bookmark {
  id: string
  kind: 'verse' | 'devotional'
  ref: string
  bookId?: string
  chapter?: number
  verse?: number
  devotionalId?: string
  text: string
  createdAt: string
}

export type HighlightColor = 'amber' | 'sage' | 'sky' | 'rose' | 'lilac'

export interface ScriptureHighlight {
  id: string
  ref: string
  bookId: string
  chapter: number
  verse: number
  text: string
  color: HighlightColor
  createdAt: string
}

export interface PersonalNote {
  id: string
  ref: string
  bookId?: string
  chapter?: number
  verse?: number
  devotionalId?: string
  title: string
  body: string
  createdAt: string
  updatedAt: string
}

export interface RecentPassage {
  bookId: string
  chapter: number
  readAt: string
}

/* ------------------------------------------------------------------ */
/* Reading plans                                                       */
/* ------------------------------------------------------------------ */

export type PlanCategory =
  | 'full-bible'
  | 'new-testament'
  | 'old-testament'
  | 'gospels'
  | 'book'
  | 'topical'
  | 'custom'

export interface ReadingPlanDefinition {
  id: string
  title: string
  subtitle: string
  description: string
  category: PlanCategory
  days: number
  /** Ordered chapter identifiers, "bookId:chapter" (chapter 1-based). */
  chapters: string[]
  paceLabel: string
  intensity: 'gentle' | 'steady' | 'intensive'
  art: ArtVariant
  source: ContentSource
}

export interface PlanDay {
  day: number
  /** "bookId:chapter" identifiers in canonical order. */
  chapters: string[]
}

export type PlanStatus = 'active' | 'paused' | 'completed' | 'abandoned'

export interface UserPlan {
  id: string
  planId: string | null
  title: string
  category: PlanCategory
  startDate: string
  days: number
  schedule: PlanDay[]
  /** day number -> ISO completion timestamp (only set by explicit user confirmation) */
  completed: Record<number, string>
  status: PlanStatus
  createdAt: string
  updatedAt: string
  finishedAt?: string
}

export type ChapterId = `${string}:${number}`

/* ------------------------------------------------------------------ */
/* Quizzes                                                             */
/* ------------------------------------------------------------------ */

export type QuizCategoryId =
  | 'old-testament'
  | 'new-testament'
  | 'life-of-jesus'
  | 'apostles'
  | 'women'
  | 'men'
  | 'characters'
  | 'books'
  | 'events'
  | 'parables'
  | 'holy-spirit'
  | 'christian-living'
  | 'doctrines'
  | 'general'

export type QuizFormat =
  | 'multiple-choice'
  | 'true-false'
  | 'fill-blank'
  | 'scripture-id'
  | 'who-said-it'
  | 'complete-verse'
  | 'match'

export type Difficulty = 'beginner' | 'intermediate' | 'advanced'

export interface QuizPair {
  left: string
  right: string
}

export interface QuizQuestion {
  id: string
  category: QuizCategoryId
  difficulty: Difficulty
  format: QuizFormat
  prompt: string
  /** Options for multiple-choice / true-false / scripture-id / who-said-it / complete-verse */
  options?: string[]
  /** Index of the correct option (choice formats) or accepted string (fill-blank) */
  answer?: number | string
  /** Extra accepted answers for fill-in-the-blank */
  accepted?: string[]
  /** Matching pairs for `match` format */
  pairs?: QuizPair[]
  explanation: string
  scriptureRef: string
  source: ContentSource
}

export type QuizMode = 'daily' | 'weekly' | 'category' | 'practice'

export interface QuizAnswerRecord {
  questionId: string
  /** option index, typed text, or list of right-values matched */
  given: number | string | string[]
  correct: boolean
  timeMs: number
}

export interface QuizAttempt {
  id: string
  mode: QuizMode
  categoryId: QuizCategoryId | 'mixed'
  difficulty: Difficulty | 'mixed'
  dateKey: string
  weekKey?: string
  questionIds: string[]
  answers: QuizAnswerRecord[]
  score: number
  total: number
  points: number
  timed: boolean
  startedAt: string
  finishedAt: string
  durationSec: number
}

/* ------------------------------------------------------------------ */
/* Prayer journal                                                      */
/* ------------------------------------------------------------------ */

export type PrayerType = 'prayer' | 'request' | 'testimony'

export interface PrayerEntry {
  id: string
  type: PrayerType
  category: string
  title: string
  body: string
  date: string
  answered: boolean
  answeredAt?: string
  answerNote?: string
  createdAt: string
  updatedAt: string
  isSample?: boolean
}

/* ------------------------------------------------------------------ */
/* Growth, activity & gamification (learning-first)                    */
/* ------------------------------------------------------------------ */

export interface DayActivity {
  date: string
  devotionalCompleted?: boolean
  chaptersRead?: number
  /** Chapter IDs counted as read on this day (prevents double counting). */
  chapterIds?: string[]
  quizQuestions?: number
  quizCorrect?: number
  prayerEntries?: number
  planDaysCompleted?: number
  minutes?: number
}

export interface AchievementDef {
  id: string
  title: string
  description: string
  icon: string
  tier: 'seed' | 'root' | 'branch' | 'fruit'
  /** Evaluated against derived growth stats */
  check: (stats: GrowthStats) => boolean
}

export interface GrowthStats {
  quietTimeStreak: number
  quietTimeBest: number
  readingStreak: number
  readingBest: number
  quizStreak: number
  devotionalsCompleted: number
  chaptersRead: number
  plansCompleted: number
  quizzesAttempted: number
  quizAccuracy: number
  prayersWritten: number
  answeredPrayers: number
  totalPoints: number
  activeDays: number
}

/* ------------------------------------------------------------------ */
/* Auth, profile & settings                                            */
/* ------------------------------------------------------------------ */

export interface UserProfile {
  id: string
  email: string
  displayName: string
  bio?: string
  avatarDataUrl?: string
  avatarColor?: string
  createdAt: string
  isGuest?: boolean
  provider?: 'local' | 'supabase' | 'guest'
}

export type ThemePreference = 'light' | 'dark' | 'system'
export type FontScale = 'sm' | 'md' | 'lg' | 'xl'

export interface NotificationChannelPrefs {
  enabled: boolean
  /** 24h "HH:MM" */
  time: string
}

export interface NotificationPreferences {
  masterEnabled: boolean
  devotional: NotificationChannelPrefs
  reading: NotificationChannelPrefs
  prayer: NotificationChannelPrefs
  plan: NotificationChannelPrefs
  quiz: NotificationChannelPrefs
}

export interface UserSettings {
  translation: BibleVersionId
  theme: ThemePreference
  fontScale: FontScale
  scriptureFont: 'serif' | 'sans'
  quietTimeComfortMode: boolean
  notifications: NotificationPreferences
  contentUrl: string
  /** Auto-download the active plan's books for offline use */
  offlineActivePlan: boolean
  weeklyGoalDays: number
}

export interface UserData {
  version: number
  settings: UserSettings
  /** date (YYYY-MM-DD) -> devotional completion */
  devotionalCompletions: Record<string, DevotionalCompletion>
  devotionalBookmarks: string[]
  reflections: Record<string, DevotionalReflection>
  bookmarks: Bookmark[]
  highlights: ScriptureHighlight[]
  notes: PersonalNote[]
  recentPassages: RecentPassage[]
  readerPosition: { bookId: string; chapter: number } | null
  plans: UserPlan[]
  quizAttempts: QuizAttempt[]
  dailyQuiz: Record<string, string>
  weeklyChallenge: Record<string, string>
  prayers: PrayerEntry[]
  activity: Record<string, DayActivity>
  achievements: Record<string, string>
  unlockedCategories: string[]
  lastSyncAt?: string
}

export interface AuthSession {
  userId: string
  isGuest: boolean
}
