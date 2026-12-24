// Builds the bundled Bible data from the public-domain King James Version
// dataset (https://github.com/thiagobodruk/bible, en_kjv.json).
// Usage: node scripts/build-bible-data.mjs /path/to/en_kjv.json
import fs from 'node:fs'
import path from 'node:path'

const sourcePath = process.argv[2] || '/tmp/bible/en_kjv.json'
const source = JSON.parse(fs.readFileSync(sourcePath, 'utf8'))

const CANON = [
  ['genesis', 'Genesis', 'Gen', 'OT'],
  ['exodus', 'Exodus', 'Exod', 'OT'],
  ['leviticus', 'Leviticus', 'Lev', 'OT'],
  ['numbers', 'Numbers', 'Num', 'OT'],
  ['deuteronomy', 'Deuteronomy', 'Deut', 'OT'],
  ['joshua', 'Joshua', 'Josh', 'OT'],
  ['judges', 'Judges', 'Judg', 'OT'],
  ['ruth', 'Ruth', 'Ruth', 'OT'],
  ['1-samuel', '1 Samuel', '1 Sam', 'OT'],
  ['2-samuel', '2 Samuel', '2 Sam', 'OT'],
  ['1-kings', '1 Kings', '1 Kgs', 'OT'],
  ['2-kings', '2 Kings', '2 Kgs', 'OT'],
  ['1-chronicles', '1 Chronicles', '1 Chr', 'OT'],
  ['2-chronicles', '2 Chronicles', '2 Chr', 'OT'],
  ['ezra', 'Ezra', 'Ezra', 'OT'],
  ['nehemiah', 'Nehemiah', 'Neh', 'OT'],
  ['esther', 'Esther', 'Esth', 'OT'],
  ['job', 'Job', 'Job', 'OT'],
  ['psalms', 'Psalms', 'Ps', 'OT'],
  ['proverbs', 'Proverbs', 'Prov', 'OT'],
  ['ecclesiastes', 'Ecclesiastes', 'Eccl', 'OT'],
  ['song-of-solomon', 'Song of Solomon', 'Song', 'OT'],
  ['isaiah', 'Isaiah', 'Isa', 'OT'],
  ['jeremiah', 'Jeremiah', 'Jer', 'OT'],
  ['lamentations', 'Lamentations', 'Lam', 'OT'],
  ['ezekiel', 'Ezekiel', 'Ezek', 'OT'],
  ['daniel', 'Daniel', 'Dan', 'OT'],
  ['hosea', 'Hosea', 'Hos', 'OT'],
  ['joel', 'Joel', 'Joel', 'OT'],
  ['amos', 'Amos', 'Amos', 'OT'],
  ['obadiah', 'Obadiah', 'Obad', 'OT'],
  ['jonah', 'Jonah', 'Jonah', 'OT'],
  ['micah', 'Micah', 'Mic', 'OT'],
  ['nahum', 'Nahum', 'Nah', 'OT'],
  ['habakkuk', 'Habakkuk', 'Hab', 'OT'],
  ['zephaniah', 'Zephaniah', 'Zeph', 'OT'],
  ['haggai', 'Haggai', 'Hag', 'OT'],
  ['zechariah', 'Zechariah', 'Zech', 'OT'],
  ['malachi', 'Malachi', 'Mal', 'OT'],
  ['matthew', 'Matthew', 'Matt', 'NT'],
  ['mark', 'Mark', 'Mark', 'NT'],
  ['luke', 'Luke', 'Luke', 'NT'],
  ['john', 'John', 'John', 'NT'],
  ['acts', 'Acts', 'Acts', 'NT'],
  ['romans', 'Romans', 'Rom', 'NT'],
  ['1-corinthians', '1 Corinthians', '1 Cor', 'NT'],
  ['2-corinthians', '2 Corinthians', '2 Cor', 'NT'],
  ['galatians', 'Galatians', 'Gal', 'NT'],
  ['ephesians', 'Ephesians', 'Eph', 'NT'],
  ['philippians', 'Philippians', 'Phil', 'NT'],
  ['colossians', 'Colossians', 'Col', 'NT'],
  ['1-thessalonians', '1 Thessalonians', '1 Thess', 'NT'],
  ['2-thessalonians', '2 Thessalonians', '2 Thess', 'NT'],
  ['1-timothy', '1 Timothy', '1 Tim', 'NT'],
  ['2-timothy', '2 Timothy', '2 Tim', 'NT'],
  ['titus', 'Titus', 'Titus', 'NT'],
  ['philemon', 'Philemon', 'Phlm', 'NT'],
  ['hebrews', 'Hebrews', 'Heb', 'NT'],
  ['james', 'James', 'Jas', 'NT'],
  ['1-peter', '1 Peter', '1 Pet', 'NT'],
  ['2-peter', '2 Peter', '2 Pet', 'NT'],
  ['1-john', '1 John', '1 John', 'NT'],
  ['2-john', '2 John', '2 John', 'NT'],
  ['3-john', '3 John', '3 John', 'NT'],
  ['jude', 'Jude', 'Jude', 'NT'],
  ['revelation', 'Revelation', 'Rev', 'NT'],
]

if (source.length !== 66) throw new Error(`Expected 66 books, got ${source.length}`)

const outDir = path.resolve('src/data/bible/books')
fs.rmSync(outDir, { recursive: true, force: true })
fs.mkdirSync(outDir, { recursive: true })

const meta = []
let totalChapters = 0
let totalVerses = 0

source.forEach((book, i) => {
  const [id, name, abbrev, testament] = CANON[i]
  const chapters = book.chapters.map((chapter) =>
    chapter.map((verse) => verse.replace(/\s+/g, ' ').trim()),
  )
  const payload = {
    id,
    name,
    testament,
    order: i + 1,
    chapters,
  }
  fs.writeFileSync(path.join(outDir, `${id}.json`), JSON.stringify(payload))
  const verses = chapters.reduce((sum, c) => sum + c.length, 0)
  meta.push({ id, name, abbrev, testament, order: i + 1, chapters: chapters.length, verses })
  totalChapters += chapters.length
  totalVerses += verses
})

fs.writeFileSync(
  path.resolve('src/data/bible/meta.json'),
  JSON.stringify({ translation: 'KJV', translationName: 'King James Version', license: 'Public Domain', books: meta }, null, 2) + '\n',
)

console.log(`Wrote ${meta.length} books, ${totalChapters} chapters, ${totalVerses} verses`)
