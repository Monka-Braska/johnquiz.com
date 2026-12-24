import { describe, expect, it } from 'vitest'
import {
  BIBLE_VERSIONS,
  BOOKS,
  NEW_TESTAMENT,
  OLD_TESTAMENT,
  allChapterIds,
  bookChapterIds,
  chapterId,
  formatChapterRanges,
  formatReferenceLabel,
  groupChapters,
  isValidChapterId,
  loadAllBooks,
  parseChapterId,
  parseReference,
  resolvePassage,
  searchBible,
  summarizeChapterIds,
  testamentChapterIds,
} from '@/lib/bible'
import metaJson from '@/data/bible/meta.json'

describe('Bible metadata', () => {
  it('contains 66 books: 39 Old Testament and 27 New Testament', () => {
    expect(BOOKS).toHaveLength(66)
    expect(OLD_TESTAMENT).toHaveLength(39)
    expect(NEW_TESTAMENT).toHaveLength(27)
  })

  it('has unique ids and canonical order 1..66', () => {
    expect(new Set(BOOKS.map((b) => b.id)).size).toBe(66)
    expect(new Set(BOOKS.map((b) => b.name)).size).toBe(66)
    expect(BOOKS.map((b) => b.order)).toEqual(Array.from({ length: 66 }, (_, i) => i + 1))
  })

  it('totals 1,189 chapters and 31,102 verses', () => {
    const chapters = BOOKS.reduce((sum, b) => sum + b.chapters, 0)
    const verses = BOOKS.reduce((sum, b) => sum + b.verses, 0)
    expect(chapters).toBe(1189)
    expect(verses).toBe(31102)
    expect(allChapterIds()).toHaveLength(1189)
  })

  it('splits chapters between testaments (OT 929, NT 260)', () => {
    expect(testamentChapterIds('OT')).toHaveLength(929)
    expect(testamentChapterIds('NT')).toHaveLength(260)
    expect(new Set(allChapterIds()).size).toBe(1189)
  })

  it('meta.json matches exported metadata', () => {
    expect(metaJson.translation).toBe('KJV')
    expect(metaJson.books).toHaveLength(66)
    expect(metaJson.books.map((b) => b.id)).toEqual(BOOKS.map((b) => b.id))
  })
})

describe('Bible text integrity', () => {
  it('every book loads with the exact chapter and verse counts in metadata', async () => {
    const books = await loadAllBooks()
    expect(books).toHaveLength(66)
    for (const meta of BOOKS) {
      const book = books.find((b) => b.id === meta.id)
      expect(book, `missing book ${meta.id}`).toBeDefined()
      expect(book!.chapters).toHaveLength(meta.chapters)
      const verseCount = book!.chapters.reduce((sum, ch) => sum + ch.length, 0)
      expect(verseCount, `verse count mismatch for ${meta.id}`).toBe(meta.verses)
      for (const chapter of book!.chapters) {
        expect(chapter.length).toBeGreaterThan(0)
        for (const verse of chapter) {
          expect(typeof verse).toBe('string')
          expect(verse.trim().length).toBeGreaterThan(0)
        }
      }
    }
  })

  it('contains the full 31,102 verses and well-known passages', async () => {
    const books = await loadAllBooks()
    const total = books.reduce((sum, b) => sum + b.chapters.reduce((s, c) => s + c.length, 0), 0)
    expect(total).toBe(31102)
    const john = books.find((b) => b.id === 'john')!
    expect(john.chapters[2][15]).toMatch(/For God so loved the world/)
    const psalms = books.find((b) => b.id === 'psalms')!
    expect(psalms.chapters).toHaveLength(150)
    expect(psalms.chapters[22][0]).toMatch(/The LORD is my shepherd/)
    const genesis = books.find((b) => b.id === 'genesis')!
    expect(genesis.chapters[0][0]).toMatch(/In the beginning/)
    const revelation = books.find((b) => b.id === 'revelation')!
    expect(revelation.chapters).toHaveLength(22)
  })
})

describe('bundled Bible versions', () => {
  it('lists the eight public-domain versions', () => {
    expect(BIBLE_VERSIONS.map((v) => v.code)).toEqual(['KJV', 'ASV', 'WEB', 'BSB', 'YLT', 'DARBY', 'BBE', 'DRA'])
    for (const version of BIBLE_VERSIONS) {
      expect(version.license).toBe('Public Domain')
      expect(version.books).toBe(66)
      expect(version.chapters).toBe(1189)
      expect(version.source).toBeTruthy()
      expect(version.licenseNote).toBeTruthy()
    }
    expect(BIBLE_VERSIONS.find((v) => v.code === 'KJV')?.licenseNote).toMatch(/United Kingdom/)
  })

  it('resolves John 3:16 with verse number 16 in every version', async () => {
    for (const version of BIBLE_VERSIONS) {
      const passage = await resolvePassage('John 3:16', version.code)
      expect(passage.verses, version.code).toHaveLength(1)
      expect(passage.verses[0].verse, version.code).toBe(16)
      expect(passage.verses[0].chapter, version.code).toBe(3)
      expect(passage.text.length, version.code).toBeGreaterThan(40)
      expect(passage.text, version.code).not.toMatch(/\\|strong=/)
    }
    expect((await resolvePassage('John 3:16', 'ASV')).text).toMatch(/eternal life/)
    expect((await resolvePassage('John 3:16', 'BBE')).text).toMatch(/eternal life/)
  })

  it('searches the selected offline version', async () => {
    const hits = await searchBible('still waters', { version: 'ASV', limit: 5 })
    expect(hits.length).toBeGreaterThan(0)
    expect(hits[0].bookId).toBe('psalms')
  })
})

describe('reference parsing', () => {
  it('parses common references', () => {
    expect(parseReference('John 3:16')).toEqual({ bookId: 'john', chapter: 3, verseStart: 16, verseEnd: undefined })
    expect(parseReference('Psalm 23')).toEqual({ bookId: 'psalms', chapter: 23, verseStart: undefined, verseEnd: undefined })
    expect(parseReference('1 Cor 13:4-7')).toEqual({ bookId: '1-corinthians', chapter: 13, verseStart: 4, verseEnd: 7 })
    expect(parseReference('Ps. 23:1')).toMatchObject({ bookId: 'psalms', chapter: 23, verseStart: 1 })
    expect(parseReference('Song of Solomon 2:1')).toMatchObject({ bookId: 'song-of-solomon', chapter: 2 })
    expect(parseReference('Rev 21:4')).toMatchObject({ bookId: 'revelation', chapter: 21, verseStart: 4 })
  })

  it('handles single-chapter books', () => {
    expect(parseReference('Jude 24')).toEqual({ bookId: 'jude', chapter: 1, verseStart: 24, verseEnd: undefined })
    expect(parseReference('Jude 1:24')).toEqual({ bookId: 'jude', chapter: 1, verseStart: 24, verseEnd: undefined })
    expect(parseReference('3 John 1:4')).toMatchObject({ bookId: '3-john', chapter: 1, verseStart: 4 })
  })

  it('rejects invalid references', () => {
    expect(parseReference('Notabook 3:16')).toBeNull()
    expect(parseReference('John 0')).toBeNull()
    expect(parseReference('John 22')).toBeNull()
    expect(parseReference('Genesis 51')).toBeNull()
    expect(parseReference('John 3:0')).toBeNull()
    expect(parseReference('')).toBeNull()
  })

  it('normalizes reference labels', () => {
    const parsed = parseReference('ps 23:1-3')!
    expect(formatReferenceLabel(parsed)).toBe('Psalm 23:1-3')
    expect(formatReferenceLabel(parseReference('1 cor 13')!)).toBe('1 Corinthians 13')
  })

  it('resolves passage text from the bundled KJV', async () => {
    const passage = await resolvePassage('John 3:16-17')
    expect(passage.label).toBe('John 3:16-17')
    expect(passage.verses).toHaveLength(2)
    expect(passage.verses[0]).toMatchObject({ bookId: 'john', chapter: 3, verse: 16 })
    expect(passage.text).toMatch(/For God so loved the world/)
    await expect(resolvePassage('Nope 1:1')).rejects.toThrow()
  })
})

describe('chapter helpers', () => {
  it('validates chapter ids', () => {
    expect(isValidChapterId('john:3')).toBe(true)
    expect(isValidChapterId('psalms:150')).toBe(true)
    expect(isValidChapterId('psalms:151')).toBe(false)
    expect(isValidChapterId('john:0')).toBe(false)
    expect(isValidChapterId('unknown:1')).toBe(false)
    expect(isValidChapterId('john')).toBe(false)
    expect(parseChapterId(chapterId('genesis', 1))).toEqual({ bookId: 'genesis', chapter: 1 })
  })

  it('builds book chapter ranges', () => {
    expect(bookChapterIds('jude')).toEqual(['jude:1'])
    expect(bookChapterIds('genesis', 1, 3)).toEqual(['genesis:1', 'genesis:2', 'genesis:3'])
    expect(bookChapterIds('genesis', 49, 999)).toEqual(['genesis:49', 'genesis:50'])
    expect(bookChapterIds('unknown')).toEqual([])
  })

  it('formats chapter ranges and summaries', () => {
    expect(formatChapterRanges([1, 2, 3, 5, 7, 8])).toBe('1–3, 5, 7, 8')
    expect(formatChapterRanges([1, 2])).toBe('1, 2')
    expect(formatChapterRanges([])).toBe('')
    expect(groupChapters(['john:3', 'john:4', 'psalms:23'])).toEqual([
      { bookId: 'john', chapters: [3, 4] },
      { bookId: 'psalms', chapters: [23] },
    ])
    expect(summarizeChapterIds(['john:3', 'john:4', 'psalms:23'])).toBe('John 3, 4 · Psalm 23')
  })
})
