import type { ArtVariant, BookMeta, PlanCategory, ReadingPlanDefinition } from '@/types'
import { BOOK_BY_ID, BOOKS, allChapterIds, bookChapterIds, testamentChapterIds } from '@/lib/bible'

const FULL_BIBLE = allChapterIds()
const NEW_TESTAMENT = testamentChapterIds('NT')
const OLD_TESTAMENT = testamentChapterIds('OT')

function def(
  id: string,
  title: string,
  subtitle: string,
  description: string,
  category: PlanCategory,
  days: number,
  chapters: string[],
  intensity: ReadingPlanDefinition['intensity'],
  art: ArtVariant,
): ReadingPlanDefinition {
  const perDay = Math.ceil(chapters.length / days)
  return {
    id,
    title,
    subtitle,
    description,
    category,
    days: Math.min(days, chapters.length),
    chapters,
    paceLabel: `About ${perDay} chapter${perDay === 1 ? '' : 's'} a day`,
    intensity,
    art,
    source: 'sample',
  }
}

export const PLAN_DEFINITIONS: ReadingPlanDefinition[] = [
  def(
    'bible-365',
    'The Bible in One Year',
    'A steady, life-giving rhythm',
    'Read all 66 books from Genesis to Revelation in 365 days. Roughly three to four chapters a day keeps the whole counsel of God in view without overwhelming your quiet time.',
    'full-bible',
    365,
    FULL_BIBLE,
    'steady',
    'sunrise',
  ),
  def(
    'bible-180',
    'The Bible in 6 Months',
    'Two chapters more each day',
    'A focused six-month journey through the entire Bible, about seven chapters each day. Ideal if you have read through the Bible before and want a brisker pace.',
    'full-bible',
    180,
    FULL_BIBLE,
    'steady',
    'mountain-path',
  ),
  def(
    'bible-90',
    'The Bible in 90 Days',
    'A season of immersion',
    'Immerse yourself in Scripture for ninety days, reading roughly thirteen chapters daily. Best undertaken as an intentional season with a protected daily time slot.',
    'full-bible',
    90,
    FULL_BIBLE,
    'intensive',
    'lamp',
  ),
  def(
    'bible-30',
    'The Bible in 30 Days',
    'An intensive survey of the whole story',
    'Read the entire Bible in one month, about forty chapters each day. This plan is designed for listening or rapid reading to grasp the grand narrative from creation to new creation.',
    'full-bible',
    30,
    FULL_BIBLE,
    'intensive',
    'dove',
  ),
  def(
    'nt-90',
    'New Testament in 90 Days',
    'The story of Jesus and His church',
    'Journey through Matthew to Revelation in three months at roughly three chapters a day. A wonderful first full read of the New Testament.',
    'new-testament',
    90,
    NEW_TESTAMENT,
    'steady',
    'open-book',
  ),
  def(
    'nt-30',
    'New Testament in 30 Days',
    'A month in the Gospels and Epistles',
    'Read the whole New Testament in thirty days, around nine chapters daily. Great for a focused month of rediscovering the words of Jesus and the apostles.',
    'new-testament',
    30,
    NEW_TESTAMENT,
    'intensive',
    'lamp',
  ),
  def(
    'ot-365',
    'Old Testament in One Year',
    'Foundations, prophets and poetry',
    'Read every Old Testament book in a year, about two to three chapters a day, tracing God’s covenant faithfulness from Eden to Malachi.',
    'old-testament',
    365,
    OLD_TESTAMENT,
    'gentle',
    'olive-branch',
  ),
  def(
    'gospels-30',
    'The Gospels in 30 Days',
    'Walk where Jesus walked',
    'Read Matthew, Mark, Luke and John across thirty days. Meet the Saviour in His own words and let the fourfold witness strengthen your love for Him.',
    'gospels',
    30,
    [...bookChapterIds('matthew'), ...bookChapterIds('mark'), ...bookChapterIds('luke'), ...bookChapterIds('john')],
    'steady',
    'sunrise',
  ),
  def(
    'psalms-30',
    'Psalms in 30 Days',
    'A month of honest worship',
    'Pray through all 150 psalms in thirty days, five psalms each day. A balm for weary hearts and a school of praise.',
    'topical',
    30,
    bookChapterIds('psalms'),
    'steady',
    'still-waters',
  ),
  def(
    'proverbs-31',
    'Proverbs in 31 Days',
    'A chapter of wisdom each day',
    'One chapter of Proverbs for every day of the month. Ancient wisdom for money, words, work, friendship and the fear of the Lord.',
    'topical',
    31,
    bookChapterIds('proverbs'),
    'gentle',
    'mustard-seed',
  ),
  def(
    'john-21',
    'Journey Through John',
    'Twenty-one days with the beloved apostle',
    'One chapter of John’s Gospel each day for three weeks. Slow down and behold Jesus through seven signs, seven “I am” declarations and His final conversations.',
    'topical',
    21,
    bookChapterIds('john'),
    'gentle',
    'vine',
  ),
  def(
    'acts-28',
    'The Church on Mission: Acts',
    'Twenty-eight days in the early church',
    'One chapter of Acts each day. Watch the Spirit empower ordinary believers to carry the gospel from Jerusalem to Rome.',
    'topical',
    28,
    bookChapterIds('acts'),
    'gentle',
    'dove',
  ),
  def(
    'romans-16',
    'Romans in 16 Days',
    'The gospel explained',
    'One chapter of Romans each day. Paul’s clearest exposition of sin, grace, faith, adoption and the transformed life.',
    'topical',
    16,
    bookChapterIds('romans'),
    'gentle',
    'open-book',
  ),
  def(
    'revelation-22',
    'Revelation in 22 Days',
    'The blessed hope',
    'One chapter of Revelation each day. Read with the early church: the Lamb wins, evil is judged, and God dwells with His people forever.',
    'topical',
    22,
    bookChapterIds('revelation'),
    'steady',
    'lamp',
  ),
  def(
    'wisdom-31',
    'Wisdom Literature in 31 Days',
    'Job, Psalms, Proverbs and more',
    'Sample the Bible’s poetry and wisdom books in a month. Readings are drawn from Psalms, Proverbs, Ecclesiastes, Song of Solomon and selected chapters of Job.',
    'topical',
    31,
    [
      ...bookChapterIds('psalms', 1, 10),
      ...bookChapterIds('proverbs', 1, 10),
      ...bookChapterIds('ecclesiastes', 1, 6),
      ...bookChapterIds('song-of-solomon', 1, 4),
      ...bookChapterIds('job', 1, 7),
      ...bookChapterIds('psalms', 23, 27),
      ...bookChapterIds('proverbs', 15, 18),
      ...bookChapterIds('ecclesiastes', 7, 12),
    ],
    'steady',
    'mustard-seed',
  ),
]

export const PLAN_BY_ID = new Map(PLAN_DEFINITIONS.map((p) => [p.id, p]))

/** Suggested number of days for an individual book plan. */
export function defaultDaysForBook(book: BookMeta): number {
  const special: Record<string, number> = {
    genesis: 30,
    exodus: 30,
    leviticus: 27,
    numbers: 30,
    deuteronomy: 30,
    job: 21,
    psalms: 30,
    isaiah: 40,
    jeremiah: 40,
    ezekiel: 40,
  }
  if (special[book.id]) return Math.min(special[book.id], book.chapters)
  if (book.chapters <= 31) return book.chapters
  return Math.max(28, Math.round(book.chapters / 2))
}

/** Presets highlighted in the "By book" tab, mirroring popular reading rhythms. */
export const FEATURED_BOOK_PLANS: Array<{ bookId: string; days: number; tag: string }> = [
  { bookId: 'genesis', days: 30, tag: 'Beginnings' },
  { bookId: 'psalms', days: 30, tag: 'Worship' },
  { bookId: 'proverbs', days: 31, tag: 'Wisdom' },
  { bookId: 'matthew', days: 28, tag: 'The King' },
  { bookId: 'john', days: 21, tag: 'Beloved' },
  { bookId: 'romans', days: 16, tag: 'The Gospel' },
  { bookId: 'revelation', days: 22, tag: 'Hope' },
]

export function bookPlanTitle(book: BookMeta, days: number): string {
  return `${book.name} in ${days} Day${days === 1 ? '' : 's'}`
}

export function buildBookPlanDefinition(bookId: string, days: number): ReadingPlanDefinition | null {
  const book = BOOK_BY_ID.get(bookId)
  if (!book) return null
  const safeDays = Math.max(1, Math.min(Math.floor(days) || 1, book.chapters))
  const chapters = bookChapterIds(bookId)
  const perDay = Math.ceil(chapters.length / safeDays)
  return {
    id: `book-${bookId}-${safeDays}`,
    title: bookPlanTitle(book, safeDays),
    subtitle: `${book.chapters} chapter${book.chapters === 1 ? '' : 's'} · ${book.testament === 'OT' ? 'Old Testament' : 'New Testament'}`,
    description: `Read every chapter of ${book.name} in ${safeDays} day${safeDays === 1 ? '' : 's'}, about ${perDay} chapter${perDay === 1 ? '' : 's'} each day. Each day’s reading is planned for you; you confirm completion as you go.`,
    category: 'book',
    days: safeDays,
    chapters,
    paceLabel: `About ${perDay} chapter${perDay === 1 ? '' : 's'} a day`,
    intensity: safeDays >= book.chapters ? 'gentle' : safeDays <= Math.ceil(book.chapters / 4) ? 'intensive' : 'steady',
    art: ['sunrise', 'olive-branch', 'open-book', 'lamp', 'still-waters', 'mountain-path', 'vine', 'mustard-seed'][book.order % 8] as ArtVariant,
    source: 'sample',
  }
}

export const PLAN_CATEGORY_LABELS: Record<PlanCategory, string> = {
  'full-bible': 'Whole Bible',
  'new-testament': 'New Testament',
  'old-testament': 'Old Testament',
  gospels: 'Gospels',
  book: 'Single Book',
  topical: 'Topical',
  custom: 'Custom',
}

export function planCoverageNote(plan: ReadingPlanDefinition): string {
  const unique = new Set(plan.chapters)
  return `${unique.size} chapter${unique.size === 1 ? '' : 's'} · ${plan.days} day${plan.days === 1 ? '' : 's'}`
}

export const BIBLE_BOOK_COUNT = BOOKS.length
