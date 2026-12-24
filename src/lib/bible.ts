import metaJson from '@/data/bible/meta.json'
import versionsJson from '@/data/bible/versions.json'
import type { BibleVersion, BibleVersionId, Book, BookMeta, PassageVerse, ResolvedPassage, Testament } from '@/types'
import { clamp } from './utils'

export const BIBLE_META = metaJson as {
  translation: string
  translationName: string
  license: string
  books: BookMeta[]
}

export const BIBLE_VERSIONS = (versionsJson as { versions: BibleVersion[] }).versions
export const BIBLE_VERSION_BY_CODE = new Map(BIBLE_VERSIONS.map((v) => [v.code, v]))
export const DEFAULT_BIBLE_VERSION: BibleVersionId = 'KJV'

export function isBibleVersionId(value: unknown): value is BibleVersionId {
  return typeof value === 'string' && BIBLE_VERSION_BY_CODE.has(value as BibleVersionId)
}

export function getBibleVersion(code: string | null | undefined): BibleVersion {
  const match = code ? BIBLE_VERSION_BY_CODE.get(code as BibleVersionId) : undefined
  return match ?? BIBLE_VERSION_BY_CODE.get(DEFAULT_BIBLE_VERSION) ?? BIBLE_VERSIONS[0]
}

export const BOOKS: BookMeta[] = BIBLE_META.books
export const BOOK_BY_ID = new Map(BOOKS.map((b) => [b.id, b]))
export const OLD_TESTAMENT = BOOKS.filter((b) => b.testament === 'OT')
export const NEW_TESTAMENT = BOOKS.filter((b) => b.testament === 'NT')

const kjvBookModules = import.meta.glob<{ default: Book }>('../data/bible/books/*.json')
const versionBookModules = import.meta.glob<{ default: Book }>('../data/bible/versions/*/*.json')

const cache = new Map<string, Book>()
const pending = new Map<string, Promise<Book>>()
const cacheKey = (version: BibleVersionId, bookId: string) => `${version}:${bookId}`

export function getLoadedBook(bookId: string, version: BibleVersionId = DEFAULT_BIBLE_VERSION): Book | undefined {
  return cache.get(cacheKey(getBibleVersion(version).code, bookId))
}

export async function loadBook(bookId: string, version: BibleVersionId = DEFAULT_BIBLE_VERSION): Promise<Book> {
  const resolved = getBibleVersion(version).code
  const key = cacheKey(resolved, bookId)
  const cached = cache.get(key)
  if (cached) return cached
  const meta = BOOK_BY_ID.get(bookId)
  if (!meta) throw new Error(`Unknown book: ${bookId}`)
  const inflight = pending.get(key)
  if (inflight) return inflight
  const loader =
    resolved === 'KJV'
      ? kjvBookModules[`../data/bible/books/${bookId}.json`]
      : versionBookModules[`../data/bible/versions/${resolved}/${bookId}.json`]
  if (!loader) throw new Error(`Bible book module missing: ${bookId} (${resolved})`)
  const promise = loader().then((mod) => {
    cache.set(key, mod.default)
    pending.delete(key)
    return mod.default
  })
  pending.set(key, promise)
  return promise
}

export async function loadBooks(bookIds: string[], version: BibleVersionId = DEFAULT_BIBLE_VERSION): Promise<Book[]> {
  const unique = [...new Set(bookIds)].filter((id) => BOOK_BY_ID.has(id))
  return Promise.all(unique.map((id) => loadBook(id, version)))
}

const allBooksPromises = new Map<BibleVersionId, Promise<Book[]>>()

export function loadAllBooks(
  onProgress?: (loaded: number, total: number) => void,
  version: BibleVersionId = DEFAULT_BIBLE_VERSION,
): Promise<Book[]> {
  const resolved = getBibleVersion(version).code
  const total = BOOKS.length
  let loaded = 0
  const tasks = BOOKS.map((meta) =>
    loadBook(meta.id, resolved).then((book) => {
      loaded += 1
      onProgress?.(loaded, total)
      return book
    }),
  )
  // Keep the promise shared only for the same progress callback-less use.
  if (!onProgress) {
    const existing = allBooksPromises.get(resolved)
    if (existing) return existing
    const promise = Promise.all(tasks)
    allBooksPromises.set(resolved, promise)
    return promise
  }
  return Promise.all(tasks)
}

/* ------------------------------------------------------------------ */
/* Reference parsing                                                   */
/* ------------------------------------------------------------------ */

const EXTRA_ALIASES: Record<string, string[]> = {
  genesis: ['gen', 'ge', 'gn'],
  exodus: ['exo', 'ex', 'exod'],
  leviticus: ['lev', 'le', 'lv'],
  numbers: ['num', 'nu', 'nm', 'nb'],
  deuteronomy: ['deut', 'dt', 'de'],
  joshua: ['josh', 'jos', 'jsh'],
  judges: ['judg', 'jdg', 'jg', 'jud'],
  ruth: ['ru', 'rth'],
  '1-samuel': ['1sam', '1sa', '1sm', 'firstsamuel'],
  '2-samuel': ['2sam', '2sa', '2sm', 'secondsamuel'],
  '1-kings': ['1kgs', '1ki', '1k', 'firstkings'],
  '2-kings': ['2kgs', '2ki', '2k', 'secondkings'],
  '1-chronicles': ['1chr', '1ch', 'firstchronicles'],
  '2-chronicles': ['2chr', '2ch', 'secondchronicles'],
  ezra: ['ezr', 'ez'],
  nehemiah: ['neh', 'ne'],
  esther: ['esth', 'est', 'es'],
  job: ['jb'],
  psalms: ['ps', 'psa', 'psalm', 'pslm', 'psm'],
  proverbs: ['prov', 'pro', 'pr', 'prv'],
  ecclesiastes: ['eccl', 'ecc', 'ec', 'eccles'],
  'song-of-solomon': ['song', 'sos', 'songofsongs', 'canticles', 'ss', 'so'],
  isaiah: ['isa', 'is'],
  jeremiah: ['jer', 'je'],
  lamentations: ['lam', 'la'],
  ezekiel: ['ezek', 'eze', 'ezk'],
  daniel: ['dan', 'da', 'dn'],
  hosea: ['hos', 'ho'],
  joel: ['jl'],
  amos: ['amo', 'am'],
  obadiah: ['obad', 'ob'],
  jonah: ['jon', 'jnh'],
  micah: ['mic', 'mi'],
  nahum: ['nah', 'na'],
  habakkuk: ['hab', 'hb'],
  zephaniah: ['zeph', 'zep', 'zp'],
  haggai: ['hag', 'hg'],
  zechariah: ['zech', 'zec', 'zc'],
  malachi: ['mal', 'ml'],
  matthew: ['matt', 'mt', 'mat'],
  mark: ['mrk', 'mk', 'mar'],
  luke: ['luk', 'lk'],
  john: ['jhn', 'jn', 'joh'],
  acts: ['act', 'ac'],
  romans: ['rom', 'ro', 'rm'],
  '1-corinthians': ['1cor', '1co', 'firstcorinthians'],
  '2-corinthians': ['2cor', '2co', 'secondcorinthians'],
  galatians: ['gal'],
  ephesians: ['eph'],
  philippians: ['phil', 'php'],
  colossians: ['col'],
  '1-thessalonians': ['1thess', '1th', 'firstthessalonians'],
  '2-thessalonians': ['2thess', '2th', 'secondthessalonians'],
  '1-timothy': ['1tim', '1ti', 'firsttimothy'],
  '2-timothy': ['2tim', '2ti', 'secondtimothy'],
  titus: ['tit'],
  philemon: ['phlm', 'phm', 'philem'],
  hebrews: ['heb'],
  james: ['jas', 'jam'],
  '1-peter': ['1pet', '1pe', 'firstpeter'],
  '2-peter': ['2pet', '2pe', 'secondpeter'],
  '1-john': ['1jn', '1jhn', 'firstjohn'],
  '2-john': ['2jn', '2jhn', 'secondjohn'],
  '3-john': ['3jn', '3jhn', 'thirdjohn'],
  jude: ['jde'],
  revelation: ['rev', 're', 'revelations', 'apocalypse'],
}

function compact(input: string): string {
  return input
    .toLowerCase()
    .replace(/[.’']/g, '')
    .replace(/^first\s+/i, '1 ')
    .replace(/^second\s+/i, '2 ')
    .replace(/^third\s+/i, '3 ')
    .replace(/^i\s+/i, '1 ')
    .replace(/^ii\s+/i, '2 ')
    .replace(/^iii\s+/i, '3 ')
    .replace(/[^a-z0-9]/g, '')
}

const ALIAS_INDEX = new Map<string, string>()

for (const book of BOOKS) {
  const names = [book.id, book.name, book.abbrev, ...(EXTRA_ALIASES[book.id] ?? [])]
  for (const name of names) {
    const key = compact(name)
    if (key && !ALIAS_INDEX.has(key)) ALIAS_INDEX.set(key, book.id)
  }
}

export function findBook(input: string): BookMeta | undefined {
  const id = ALIAS_INDEX.get(compact(input))
  return id ? BOOK_BY_ID.get(id) : undefined
}

export interface ParsedReference {
  bookId: string
  chapter: number
  verseStart?: number
  verseEnd?: number
}

const REF_PATTERN = /^((?:[1-3]|I{1,3})\s*)?([A-Za-z][A-Za-z.'’\s]*?)\s*(\d+)(?:\s*[:.]\s*(\d+)(?:\s*[-–—]\s*(\d+))?)?$/

export function parseReference(input: string): ParsedReference | null {
  const cleaned = input.replace(/\s+/g, ' ').trim()
  const match = REF_PATTERN.exec(cleaned)
  if (!match) return null
  const [, prefix, name, chapterRaw, verseRaw, verseEndRaw] = match
  const book = findBook(`${prefix ?? ''}${name}`)
  if (!book) return null
  let chapter = Number(chapterRaw)
  let verseStart = verseRaw ? Number(verseRaw) : undefined
  let verseEnd = verseEndRaw ? Number(verseEndRaw) : undefined

  // Single-chapter books: "Jude 24" means Jude 1:24.
  if (book.chapters === 1 && chapter > 1 && verseStart === undefined) {
    verseStart = chapter
    chapter = 1
  }
  if (chapter < 1 || chapter > book.chapters) return null
  if (verseStart !== undefined) {
    if (verseStart < 1) return null
    if (verseEnd !== undefined && verseEnd < verseStart) [verseStart, verseEnd] = [verseEnd, verseStart]
  }
  return { bookId: book.id, chapter, verseStart, verseEnd }
}

export function displayBookName(bookId: string, withChapter = false): string {
  const book = BOOK_BY_ID.get(bookId)
  if (!book) return bookId
  if (withChapter && bookId === 'psalms') return 'Psalm'
  return book.name
}

export function formatReferenceLabel(ref: ParsedReference): string {
  const meta = BOOK_BY_ID.get(ref.bookId)
  if (!meta) return ''
  const name = displayBookName(ref.bookId, true)
  if (ref.verseStart === undefined) return `${name} ${ref.chapter}`
  const start = `${name} ${ref.chapter}:${ref.verseStart}`
  if (ref.verseEnd && ref.verseEnd !== ref.verseStart) return `${start}-${ref.verseEnd}`
  return start
}

export function normalizeReferenceLabel(input: string): string {
  const parsed = parseReference(input)
  return parsed ? formatReferenceLabel(parsed) : input
}

/** Resolve a reference such as "John 3:16-18" or "Psalm 23" into verses. */
export async function resolvePassage(reference: string, version: BibleVersionId = DEFAULT_BIBLE_VERSION): Promise<ResolvedPassage> {
  const parsed = parseReference(reference)
  if (!parsed) throw new Error(`Invalid Scripture reference: ${reference}`)
  const book = await loadBook(parsed.bookId, version)
  const chapterVerses = book.chapters[parsed.chapter - 1] ?? []
  const start = parsed.verseStart ?? 1
  const end = clamp(parsed.verseEnd ?? (parsed.verseStart ? parsed.verseStart : chapterVerses.length), 1, chapterVerses.length)
  const verses: PassageVerse[] = []
  for (let v = start; v <= end; v++) {
    const text = chapterVerses[v - 1]
    if (text === undefined) break
    if (!text) continue
    verses.push({
      bookId: book.id,
      bookName: book.name,
      chapter: parsed.chapter,
      verse: v,
      text,
    })
  }
  return {
    label: formatReferenceLabel(parsed),
    verses,
    text: verses.map((v) => v.text).join(' '),
  }
}

export async function resolvePassages(references: string[], version: BibleVersionId = DEFAULT_BIBLE_VERSION): Promise<ResolvedPassage[]> {
  return Promise.all(references.map((ref) => resolvePassage(ref, version)))
}

export async function preloadForReferences(references: string[], version: BibleVersionId = DEFAULT_BIBLE_VERSION): Promise<void> {
  const ids = references
    .map((ref) => parseReference(ref)?.bookId)
    .filter((id): id is string => Boolean(id))
  await loadBooks(ids, version)
}

/* ------------------------------------------------------------------ */
/* Chapters                                                            */
/* ------------------------------------------------------------------ */

export function chapterId(bookId: string, chapter: number): string {
  return `${bookId}:${chapter}`
}

export function parseChapterId(id: string): { bookId: string; chapter: number } | null {
  const [bookId, ch] = id.split(':')
  const chapter = Number(ch)
  if (!bookId || !BOOK_BY_ID.has(bookId) || !Number.isInteger(chapter) || chapter < 1) return null
  const meta = BOOK_BY_ID.get(bookId)!
  if (chapter > meta.chapters) return null
  return { bookId, chapter }
}

export function isValidChapterId(id: string): boolean {
  return parseChapterId(id) !== null
}

export function allChapterIds(): string[] {
  const ids: string[] = []
  for (const book of BOOKS) {
    for (let ch = 1; ch <= book.chapters; ch++) ids.push(chapterId(book.id, ch))
  }
  return ids
}

export function testamentChapterIds(testament: Testament): string[] {
  const ids: string[] = []
  for (const book of BOOKS.filter((b) => b.testament === testament)) {
    for (let ch = 1; ch <= book.chapters; ch++) ids.push(chapterId(book.id, ch))
  }
  return ids
}

export function bookChapterIds(bookId: string, from = 1, to?: number): string[] {
  const meta = BOOK_BY_ID.get(bookId)
  if (!meta) return []
  const end = clamp(to ?? meta.chapters, 1, meta.chapters)
  const ids: string[] = []
  for (let ch = clamp(from, 1, meta.chapters); ch <= end; ch++) ids.push(chapterId(bookId, ch))
  return ids
}

export interface ChapterGroup {
  bookId: string
  chapters: number[]
}

export function groupChapters(ids: string[]): ChapterGroup[] {
  const groups: ChapterGroup[] = []
  for (const id of ids) {
    const parsed = parseChapterId(id)
    if (!parsed) continue
    const last = groups[groups.length - 1]
    if (last && last.bookId === parsed.bookId) {
      if (!last.chapters.includes(parsed.chapter)) last.chapters.push(parsed.chapter)
    } else {
      groups.push({ bookId: parsed.bookId, chapters: [parsed.chapter] })
    }
  }
  return groups
}

export function formatChapterRanges(chapters: number[]): string {
  if (chapters.length === 0) return ''
  const sorted = [...new Set(chapters)].sort((a, b) => a - b)
  const parts: string[] = []
  let start = sorted[0]
  let prev = sorted[0]
  for (let i = 1; i <= sorted.length; i++) {
    const current = sorted[i]
    if (current === prev + 1) {
      prev = current
      continue
    }
    if (start === prev) parts.push(`${start}`)
    else if (prev === start + 1) parts.push(`${start}, ${prev}`)
    else parts.push(`${start}–${prev}`)
    start = current
    prev = current
  }
  return parts.join(', ')
}

/** e.g. [{john,[3,4]},{psalms,[23]}] -> "John 3–4 · Psalm 23" */
export function summarizeChapterIds(ids: string[]): string {
  return groupChapters(ids)
    .map((g) => {
      const name = displayBookName(g.bookId, true)
      return `${name} ${formatChapterRanges(g.chapters)}`
    })
    .join(' · ')
}

export function describeChapterId(id: string): string {
  const parsed = parseChapterId(id)
  if (!parsed) return id
  return `${displayBookName(parsed.bookId, true)} ${parsed.chapter}`
}

/* ------------------------------------------------------------------ */
/* Search                                                              */
/* ------------------------------------------------------------------ */

export interface BibleSearchHit {
  bookId: string
  bookName: string
  chapter: number
  verse: number
  text: string
}

function normalizeForSearch(text: string): string {
  return text
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export async function searchBible(
  query: string,
  options: { testament?: Testament | 'ALL'; limit?: number; version?: BibleVersionId; onProgress?: (loaded: number, total: number) => void } = {},
): Promise<BibleSearchHit[]> {
  const phrase = normalizeForSearch(query)
  if (phrase.length < 2) return []
  const { testament = 'ALL', limit = 150, version = DEFAULT_BIBLE_VERSION, onProgress } = options
  const books = BOOKS.filter((b) => testament === 'ALL' || b.testament === testament)
  const hits: BibleSearchHit[] = []
  let loaded = 0
  const results = await Promise.all(
    books.map(async (meta) => {
      const book = await loadBook(meta.id, version)
      loaded += 1
      onProgress?.(loaded, books.length)
      const found: BibleSearchHit[] = []
      book.chapters.forEach((chapter, chIdx) => {
        chapter.forEach((text, vIdx) => {
          if (found.length >= limit || hits.length + found.length >= limit) return
          if (normalizeForSearch(text).includes(phrase)) {
            found.push({ bookId: book.id, bookName: book.name, chapter: chIdx + 1, verse: vIdx + 1, text })
          }
        })
      })
      return found
    }),
  )
  for (const found of results) {
    for (const hit of found) {
      if (hits.length >= limit) break
      hits.push(hit)
    }
  }
  return hits
}
