// Builds the bundled, offline Bible versions from public-domain USFM sources.
//
// Usage:
//   node scripts/build-bible-versions.mjs [--cache <dir>] [--only ASV]
//
// Sources (downloaded once, during development; never fetched at runtime):
//   ASV   https://ebible.org/Scriptures/eng-asv_usfm.zip   (public domain)
//   WEB   https://ebible.org/Scriptures/eng-web_usfm.zip   (public domain)
//   BSB   https://ebible.org/Scriptures/engbsb_usfm.zip    (public domain)
//   YLT   https://ebible.org/Scriptures/engylt_usfm.zip    (public domain)
//   DARBY https://ebible.org/Scriptures/engDBY_usfm.zip    (public domain)
//   BBE   https://ebible.org/Scriptures/engBBE_usfm.zip    (public domain)
//   DRA   https://ebible.org/Scriptures/engDRA_usfm.zip    (public domain)
//
// KJV is already bundled in src/data/bible/books (built by
// scripts/build-bible-data.mjs) and is listed here so the picker, search and
// About screen share one version list.
//
// Output:
//   src/data/bible/versions/<CODE>/<book-id>.json  (same shape as KJV books)
//   src/data/bible/versions.json                   (version list for the picker)
//
// The script uses the system `unzip` command to unpack the source archives.
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

const args = process.argv.slice(2)
const cacheIdx = args.indexOf('--cache')
const cacheDir = path.resolve(cacheIdx >= 0 ? args[cacheIdx + 1] : '.cache/bible-sources')
const onlyIdx = args.indexOf('--only')
const only = onlyIdx >= 0 ? args[onlyIdx + 1]?.toUpperCase() : null

const CANON = [
  ['genesis', 'Genesis', 'Gen', 'OT', 'GEN'],
  ['exodus', 'Exodus', 'Exod', 'OT', 'EXO'],
  ['leviticus', 'Leviticus', 'Lev', 'OT', 'LEV'],
  ['numbers', 'Numbers', 'Num', 'OT', 'NUM'],
  ['deuteronomy', 'Deuteronomy', 'Deut', 'OT', 'DEU'],
  ['joshua', 'Joshua', 'Josh', 'OT', 'JOS'],
  ['judges', 'Judges', 'Judg', 'OT', 'JDG'],
  ['ruth', 'Ruth', 'Ruth', 'OT', 'RUT'],
  ['1-samuel', '1 Samuel', '1 Sam', 'OT', '1SA'],
  ['2-samuel', '2 Samuel', '2 Sam', 'OT', '2SA'],
  ['1-kings', '1 Kings', '1 Kgs', 'OT', '1KI'],
  ['2-kings', '2 Kings', '2 Kgs', 'OT', '2KI'],
  ['1-chronicles', '1 Chronicles', '1 Chr', 'OT', '1CH'],
  ['2-chronicles', '2 Chronicles', '2 Chr', 'OT', '2CH'],
  ['ezra', 'Ezra', 'Ezra', 'OT', 'EZR'],
  ['nehemiah', 'Nehemiah', 'Neh', 'OT', 'NEH'],
  ['esther', 'Esther', 'Esth', 'OT', 'EST'],
  ['job', 'Job', 'Job', 'OT', 'JOB'],
  ['psalms', 'Psalms', 'Ps', 'OT', 'PSA'],
  ['proverbs', 'Proverbs', 'Prov', 'OT', 'PRO'],
  ['ecclesiastes', 'Ecclesiastes', 'Eccl', 'OT', 'ECC'],
  ['song-of-solomon', 'Song of Solomon', 'Song', 'OT', 'SNG'],
  ['isaiah', 'Isaiah', 'Isa', 'OT', 'ISA'],
  ['jeremiah', 'Jeremiah', 'Jer', 'OT', 'JER'],
  ['lamentations', 'Lamentations', 'Lam', 'OT', 'LAM'],
  ['ezekiel', 'Ezekiel', 'Ezek', 'OT', 'EZK'],
  ['daniel', 'Daniel', 'Dan', 'OT', 'DAN'],
  ['hosea', 'Hosea', 'Hos', 'OT', 'HOS'],
  ['joel', 'Joel', 'Joel', 'OT', 'JOL'],
  ['amos', 'Amos', 'Amos', 'OT', 'AMO'],
  ['obadiah', 'Obadiah', 'Obad', 'OT', 'OBA'],
  ['jonah', 'Jonah', 'Jonah', 'OT', 'JON'],
  ['micah', 'Micah', 'Mic', 'OT', 'MIC'],
  ['nahum', 'Nahum', 'Nah', 'OT', 'NAM'],
  ['habakkuk', 'Habakkuk', 'Hab', 'OT', 'HAB'],
  ['zephaniah', 'Zephaniah', 'Zeph', 'OT', 'ZEP'],
  ['haggai', 'Haggai', 'Hag', 'OT', 'HAG'],
  ['zechariah', 'Zechariah', 'Zech', 'OT', 'ZEC'],
  ['malachi', 'Malachi', 'Mal', 'OT', 'MAL'],
  ['matthew', 'Matthew', 'Matt', 'NT', 'MAT'],
  ['mark', 'Mark', 'Mark', 'NT', 'MRK'],
  ['luke', 'Luke', 'Luke', 'NT', 'LUK'],
  ['john', 'John', 'John', 'NT', 'JHN'],
  ['acts', 'Acts', 'Acts', 'NT', 'ACT'],
  ['romans', 'Romans', 'Rom', 'NT', 'ROM'],
  ['1-corinthians', '1 Corinthians', '1 Cor', 'NT', '1CO'],
  ['2-corinthians', '2 Corinthians', '2 Cor', 'NT', '2CO'],
  ['galatians', 'Galatians', 'Gal', 'NT', 'GAL'],
  ['ephesians', 'Ephesians', 'Eph', 'NT', 'EPH'],
  ['philippians', 'Philippians', 'Phil', 'NT', 'PHP'],
  ['colossians', 'Colossians', 'Col', 'NT', 'COL'],
  ['1-thessalonians', '1 Thessalonians', '1 Thess', 'NT', '1TH'],
  ['2-thessalonians', '2 Thessalonians', '2 Thess', 'NT', '2TH'],
  ['1-timothy', '1 Timothy', '1 Tim', 'NT', '1TI'],
  ['2-timothy', '2 Timothy', '2 Tim', 'NT', '2TI'],
  ['titus', 'Titus', 'Titus', 'NT', 'TIT'],
  ['philemon', 'Philemon', 'Phlm', 'NT', 'PHM'],
  ['hebrews', 'Hebrews', 'Heb', 'NT', 'HEB'],
  ['james', 'James', 'Jas', 'NT', 'JAS'],
  ['1-peter', '1 Peter', '1 Pet', 'NT', '1PE'],
  ['2-peter', '2 Peter', '2 Pet', 'NT', '2PE'],
  ['1-john', '1 John', '1 John', 'NT', '1JN'],
  ['2-john', '2 John', '2 John', 'NT', '2JN'],
  ['3-john', '3 John', '3 John', 'NT', '3JN'],
  ['jude', 'Jude', 'Jude', 'NT', 'JUD'],
  ['revelation', 'Revelation', 'Rev', 'NT', 'REV'],
]

const VERSIONS = [
  {
    code: 'KJV',
    name: 'King James Version',
    shortName: 'KJV',
    language: 'English',
    year: '1769',
    license: 'Public Domain',
    licenseNote:
      'Public domain in most countries. In the United Kingdom the Crown holds printing rights (letters patent).',
    source: 'eBible.org (eng-kjv); bundled KJV JSON from thiagobodruk/bible',
    sourceUrl: 'https://ebible.org/eng-kjv/',
    download: null,
    bundled: true,
  },
  {
    code: 'ASV',
    name: 'American Standard Version',
    shortName: 'ASV',
    language: 'English',
    year: '1901',
    license: 'Public Domain',
    licenseNote: 'Public domain.',
    source: 'eBible.org (eng-asv)',
    sourceUrl: 'https://ebible.org/eng-asv/',
    download: 'https://ebible.org/Scriptures/eng-asv_usfm.zip',
  },
  {
    code: 'WEB',
    name: 'World English Bible',
    shortName: 'WEB',
    language: 'English',
    year: '2020',
    license: 'Public Domain',
    licenseNote: 'Dedicated to the public domain.',
    source: 'eBible.org (eng-web)',
    sourceUrl: 'https://ebible.org/eng-web/',
    download: 'https://ebible.org/Scriptures/eng-web_usfm.zip',
  },
  {
    code: 'BSB',
    name: 'Berean Standard Bible',
    shortName: 'BSB',
    language: 'English',
    year: '2020',
    license: 'Public Domain',
    licenseNote: 'Dedicated to the public domain on 30 April 2023.',
    source: 'eBible.org (engbsb) / berean.bible',
    sourceUrl: 'https://berean.bible/',
    download: 'https://ebible.org/Scriptures/engbsb_usfm.zip',
  },
  {
    code: 'YLT',
    name: "Young's Literal Translation",
    shortName: 'YLT',
    language: 'English',
    year: '1862',
    license: 'Public Domain',
    licenseNote: 'Public domain.',
    source: 'eBible.org (engylt)',
    sourceUrl: 'https://ebible.org/engylt/',
    download: 'https://ebible.org/Scriptures/engylt_usfm.zip',
  },
  {
    code: 'DARBY',
    name: 'Darby Translation',
    shortName: 'DARBY',
    language: 'English',
    year: '1871/1884',
    license: 'Public Domain',
    licenseNote: 'Public domain.',
    source: 'eBible.org (engDBY)',
    sourceUrl: 'https://ebible.org/engDBY/',
    download: 'https://ebible.org/Scriptures/engDBY_usfm.zip',
  },
  {
    code: 'BBE',
    name: 'Bible in Basic English',
    shortName: 'BBE',
    language: 'English',
    year: '1949/1964',
    license: 'Public Domain',
    licenseNote: 'Public domain.',
    source: 'eBible.org (engBBE)',
    sourceUrl: 'https://ebible.org/engBBE/',
    download: 'https://ebible.org/Scriptures/engBBE_usfm.zip',
  },
  {
    code: 'DRA',
    name: 'Douay-Rheims 1899 American Edition',
    shortName: 'DRA',
    language: 'English',
    year: '1899',
    license: 'Public Domain',
    licenseNote: 'Public domain.',
    source: 'eBible.org (engDRA)',
    sourceUrl: 'https://ebible.org/engDRA/',
    download: 'https://ebible.org/Scriptures/engDRA_usfm.zip',
  },
]

/* ------------------------------------------------------------------ */
/* USFM parsing                                                        */
/* ------------------------------------------------------------------ */

function cleanInline(input) {
  return input
    // \w word|strong="H123"\w* and nested \+w word|strong="G1063"\+w* -> word
    .replace(/\\\+?w\s+([^|\\]+?)\|[^\\]*\\\+?w\*/g, '$1')
    .replace(/\\\+?w\s+([^\\]+?)\\\+?w\*/g, '$1')
    .replace(/\\\+?[a-zA-Z][a-zA-Z0-9]*\*?/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .trim()
}

function parseUsfmBook(raw) {
  let text = raw.replace(/^\uFEFF/, '')
  // Footnotes and cross references are not part of the verse text.
  text = text.replace(/\\f\b[\s\S]*?\\f\*/g, ' ').replace(/\\x\b[\s\S]*?\\x\*/g, ' ')

  const chapterMaps = []
  let current = null
  let currentVerse = null

  const append = (value) => {
    if (!current || !currentVerse) return
    const clean = cleanInline(value)
    if (!clean) return
    const existing = current.get(currentVerse)
    current.set(currentVerse, existing ? `${existing} ${clean}` : clean)
  }

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line) continue

    const chapterMatch = /^\\c\s+(\d+)\b/.exec(line)
    if (chapterMatch) {
      const number = Number(chapterMatch[1])
      if (number !== chapterMaps.length + 1) {
        throw new Error(`Chapter ${number} appeared out of order (expected ${chapterMaps.length + 1})`)
      }
      current = new Map()
      chapterMaps.push(current)
      currentVerse = null
      continue
    }

    const verseMatch = /^\\v\s+(\d+)(?:[a-e])?(?:-(\d+))?(?:\s+|$)/.exec(line)
    if (verseMatch) {
      currentVerse = Number(verseMatch[1])
      append(line.slice(verseMatch[0].length))
      continue
    }

    // Titles, headings, psalm superscriptions, acrostic letters, cross refs.
    if (/^\\(id|h|toc\d?|mt\d?|ms\d?|mr|s\d?|r|d|cl|cp|cd|is\d?|ip|ili|ide|rem|sp|qa|qr|sig)\b/.test(line)) continue

    // Paragraph / poetry / list markers can carry text on the same line.
    const stripped = line.replace(/^\\(p|pmo|pm|pmc|pmr|pi\d?|m|mi|li\d?|q\d?|qc|b|nb|pc|cls)\s*/, '')
    if (!stripped) continue
    append(stripped)
  }

  if (chapterMaps.length === 0) throw new Error('No chapters found')
  return chapterMaps.map((map, idx) => {
    const maxVerse = Math.max(...map.keys())
    if (!Number.isFinite(maxVerse) || maxVerse < 1) throw new Error(`Chapter ${idx + 1} has no verses`)
    const verses = Array.from({ length: maxVerse }, () => '')
    for (const [verse, value] of map) {
      if (verse < 1) throw new Error(`Invalid verse ${verse} in chapter ${idx + 1}`)
      verses[verse - 1] = value
    }
    return verses
  })
}

/* ------------------------------------------------------------------ */
/* Build                                                               */
/* ------------------------------------------------------------------ */

const outRoot = path.resolve('src/data/bible/versions')
const versionsJsonPath = path.resolve('src/data/bible/versions.json')
const kjvBookMeta = JSON.parse(fs.readFileSync(path.resolve('src/data/bible/meta.json'), 'utf8')).books
const kjvChaptersById = new Map(kjvBookMeta.map((b) => [b.id, b.chapters]))

function ensureSourceZip(version) {
  fs.mkdirSync(cacheDir, { recursive: true })
  const zipPath = path.join(cacheDir, `${version.code}.zip`)
  if (!fs.existsSync(zipPath) || fs.statSync(zipPath).size < 1000) {
    console.log(`Downloading ${version.code} from ${version.download} ...`)
    execFileSync('curl', ['-sSL', '--retry', '3', '-o', zipPath, version.download], { stdio: 'inherit' })
  }
  return zipPath
}

function extractSource(version) {
  const zipPath = ensureSourceZip(version)
  const dir = path.join(cacheDir, version.code)
  if (!fs.existsSync(dir) || fs.readdirSync(dir).filter((f) => f.endsWith('.usfm')).length === 0) {
    fs.mkdirSync(dir, { recursive: true })
    execFileSync('unzip', ['-oq', zipPath, '-d', dir])
  }
  return dir
}

function readUsfmByBookCode(dir) {
  const map = new Map()
  for (const file of fs.readdirSync(dir)) {
    if (!file.endsWith('.usfm')) continue
    const raw = fs.readFileSync(path.join(dir, file), 'utf8')
    const idMatch = /^\\id\s+([A-Z0-9]+)/m.exec(raw)
    if (!idMatch) continue
    map.set(idMatch[1], raw)
  }
  return map
}

const existingVersions = new Map(VERSIONS.map((v) => [v.code, v]))
const builtMeta = new Map()

for (const version of VERSIONS) {
  if (version.bundled) continue
  if (only && version.code !== only) continue

  console.log(`\nBuilding ${version.code} — ${version.name}`)
  const dir = extractSource(version)
  const byCode = readUsfmByBookCode(dir)
  const outDir = path.join(outRoot, version.code)
  fs.rmSync(outDir, { recursive: true, force: true })
  fs.mkdirSync(outDir, { recursive: true })

  let totalChapters = 0
  let totalVerses = 0
  let filledGaps = 0

  CANON.forEach(([bookId, name, , testament, usfmCode], index) => {
    const raw = byCode.get(usfmCode)
    if (!raw) throw new Error(`${version.code}: missing book ${usfmCode} (${name})`)
    let chapters = parseUsfmBook(raw)
    if (chapters.length === 0) throw new Error(`${version.code}: ${name} has no chapters`)
    // DRA carries Deuterocanonical additions inside Esther (11-16) and Daniel
    // (13-14). The app bundles the 66-book canon, so keep the shared chapters.
    const expectedChapters = kjvChaptersById.get(bookId)
    if (chapters.length > expectedChapters) {
      console.log(`  trimmed ${name}: ${chapters.length} -> ${expectedChapters} chapters (Deuterocanonical additions)`)
      chapters = chapters.slice(0, expectedChapters)
    }
    if (chapters.length !== expectedChapters) {
      throw new Error(`${version.code}: ${name} has ${chapters.length} chapters, expected ${expectedChapters}`)
    }
    const verses = chapters.reduce((sum, chapter) => {
      filledGaps += chapter.filter((v) => v === '').length
      return sum + chapter.filter((v) => v !== '').length
    }, 0)
    const payload = { id: bookId, name, testament, order: index + 1, chapters }
    fs.writeFileSync(path.join(outDir, `${bookId}.json`), JSON.stringify(payload))
    totalChapters += chapters.length
    totalVerses += verses
  })

  // Validate completeness before letting the data into the app.
  if (CANON.length !== 66) throw new Error('Canon must have 66 books')
  if (totalChapters !== 1189) throw new Error(`${version.code}: expected 1189 chapters, got ${totalChapters}`)

  const john = JSON.parse(fs.readFileSync(path.join(outDir, 'john.json'), 'utf8'))
  const john316 = john.chapters[2]?.[15]
  if (!john316) throw new Error(`${version.code}: John 3:16 is missing`)
  console.log(`  books: 66, chapters: ${totalChapters}, verses: ${totalVerses}, empty verse slots: ${filledGaps}`)
  console.log(`  John 3:16: ${john316.slice(0, 110)}`)

  builtMeta.set(version.code, { books: 66, chapters: totalChapters, verses: totalVerses })
}

// Cross-check the KJV counts from its bundled meta.
function kjvMeta() {
  const meta = JSON.parse(fs.readFileSync(path.resolve('src/data/bible/meta.json'), 'utf8'))
  return {
    books: meta.books.length,
    chapters: meta.books.reduce((sum, b) => sum + b.chapters, 0),
    verses: meta.books.reduce((sum, b) => sum + b.verses, 0),
  }
}

const counts = new Map([['KJV', kjvMeta()]])
for (const code of builtMeta.keys()) counts.set(code, builtMeta.get(code))
if (!only) {
  // Read counts for previously built versions so the list stays complete.
  for (const version of VERSIONS) {
    if (counts.has(version.code) || version.bundled) continue
    const dir = path.join(outRoot, version.code)
    if (!fs.existsSync(dir)) continue
    let chapters = 0
    let verses = 0
    for (const [bookId] of CANON) {
      const book = JSON.parse(fs.readFileSync(path.join(dir, `${bookId}.json`), 'utf8'))
      chapters += book.chapters.length
      verses += book.chapters.reduce((sum, c) => sum + c.filter((v) => v !== '').length, 0)
    }
    counts.set(version.code, { books: 66, chapters, verses })
    builtMeta.set(version.code, { books: 66, chapters, verses })
  }
}

if (!fs.existsSync(versionsJsonPath) || !only) {
  const list = VERSIONS.map((version) => {
    const count = counts.get(version.code) ?? { books: 66, chapters: 0, verses: 0 }
    const { download, bundled, ...entry } = version
    void download
    void bundled
    return { ...entry, books: count.books, chapters: count.chapters, verses: count.verses }
  })
  fs.writeFileSync(versionsJsonPath, JSON.stringify({ versions: list }, null, 2) + '\n')
  console.log(`\nWrote versions.json with ${list.length} versions`)
}

if (!only) {
  let totalBytes = 0
  for (const version of VERSIONS) {
    if (version.bundled) continue
    const dir = path.join(outRoot, version.code)
    for (const f of fs.readdirSync(dir)) totalBytes += fs.statSync(path.join(dir, f)).size
  }
  console.log(`Bundled new versions total: ${(totalBytes / 1024 / 1024).toFixed(2)} MB (uncompressed JSON)`)
}
