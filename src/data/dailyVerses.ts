import { diffDays } from '@/lib/dates'

export interface DailyVerseSeed {
  ref: string
  theme: string
}

/** Verses of the day (KJV references resolved from the bundled Bible text). */
export const DAILY_VERSES: DailyVerseSeed[] = [
  { ref: 'Psalm 118:24', theme: 'This is the day' },
  { ref: 'Isaiah 41:10', theme: 'Do not fear' },
  { ref: 'Proverbs 3:5-6', theme: 'Trust and direction' },
  { ref: 'Philippians 4:13', theme: 'Strength in Christ' },
  { ref: 'Jeremiah 29:11', theme: 'Hope and a future' },
  { ref: 'Psalm 23:1', theme: 'The Shepherd' },
  { ref: 'Romans 8:28', theme: 'All things together for good' },
  { ref: 'Joshua 1:9', theme: 'Courage' },
  { ref: 'Matthew 6:33', theme: 'Seek first' },
  { ref: 'Psalm 46:1', theme: 'Refuge and strength' },
  { ref: '2 Corinthians 12:9', theme: 'Grace is sufficient' },
  { ref: 'Psalm 119:105', theme: 'Light for the path' },
  { ref: 'Isaiah 40:31', theme: 'Renewed strength' },
  { ref: '1 Peter 5:7', theme: 'Cast your care' },
  { ref: 'Ephesians 2:8-9', theme: 'Saved by grace' },
  { ref: 'Psalm 37:4', theme: 'Delight in the Lord' },
  { ref: 'Hebrews 11:1', theme: 'Faith' },
  { ref: 'John 14:27', theme: 'Peace' },
  { ref: 'Lamentations 3:22-23', theme: 'New every morning' },
  { ref: 'Micah 6:8', theme: 'Mercy, justice, humility' },
  { ref: 'Galatians 5:22-23', theme: 'Fruit of the Spirit' },
  { ref: 'Psalm 27:1', theme: 'The Lord is my light' },
  { ref: 'Matthew 11:28', theme: 'Rest' },
  { ref: '1 Thessalonians 5:16-18', theme: 'Rejoice, pray, give thanks' },
  { ref: 'Colossians 3:15', theme: 'Let peace rule' },
  { ref: 'Psalm 121:1-2', theme: 'Our help' },
  { ref: 'Romans 15:13', theme: 'Joy and peace in believing' },
  { ref: 'Exodus 14:14', theme: 'The Lord will fight for you' },
  { ref: 'James 1:5', theme: 'Ask for wisdom' },
  { ref: 'Zephaniah 3:17', theme: 'God rejoices over you' },
  { ref: 'Psalm 34:8', theme: 'Taste and see' },
]

const EPOCH = '2026-01-01'

export function dailyVerseForDate(dateKey: string): DailyVerseSeed {
  const days = diffDays(EPOCH, dateKey)
  const index = ((days % DAILY_VERSES.length) + DAILY_VERSES.length) % DAILY_VERSES.length
  return DAILY_VERSES[index]
}
