import type { ArtVariant, QuizCategoryId } from '@/types'

export interface QuizCategoryMeta {
  id: QuizCategoryId
  name: string
  description: string
  icon: string
  art: ArtVariant
  tone: 'forest' | 'clay' | 'gold' | 'olive' | 'ink'
}

export const QUIZ_CATEGORIES: QuizCategoryMeta[] = [
  { id: 'old-testament', name: 'Old Testament', description: 'Creation, covenant, kings and prophets.', icon: 'scroll', art: 'mountain-path', tone: 'forest' },
  { id: 'new-testament', name: 'New Testament', description: 'The Gospels, the early church and the letters.', icon: 'open-book', art: 'open-book', tone: 'olive' },
  { id: 'life-of-jesus', name: 'Life of Jesus', description: 'His birth, miracles, teaching and resurrection.', icon: 'sunrise', art: 'sunrise', tone: 'gold' },
  { id: 'apostles', name: 'The Apostles', description: 'The twelve and the leaders of the early church.', icon: 'users', art: 'lamp', tone: 'clay' },
  { id: 'women', name: 'Women in the Bible', description: 'Women of faith, courage and devotion.', icon: 'flower', art: 'olive-branch', tone: 'olive' },
  { id: 'men', name: 'Men in the Bible', description: 'Patriarchs, judges, kings and disciples.', icon: 'shield', art: 'mountain-path', tone: 'ink' },
  { id: 'characters', name: 'Bible Characters', description: 'Who’s who across the whole story.', icon: 'user', art: 'shepherd', tone: 'forest' },
  { id: 'books', name: 'Books of the Bible', description: 'Authors, order, themes and structure.', icon: 'library', art: 'lamp', tone: 'ink' },
  { id: 'events', name: 'Biblical Events', description: 'Mountains, miracles and turning points.', icon: 'flag', art: 'mountain-path', tone: 'clay' },
  { id: 'parables', name: 'Parables of Jesus', description: 'Kingdom stories and what they mean.', icon: 'sprout', art: 'mustard-seed', tone: 'olive' },
  { id: 'holy-spirit', name: 'The Holy Spirit', description: 'The Comforter, His fruit and His gifts.', icon: 'wind', art: 'dove', tone: 'gold' },
  { id: 'christian-living', name: 'Christian Living', description: 'Wisdom for following Jesus each day.', icon: 'heart', art: 'vine', tone: 'clay' },
  { id: 'doctrines', name: 'Biblical Doctrines', description: 'The great truths of the faith.', icon: 'anchor', art: 'open-book', tone: 'forest' },
  { id: 'general', name: 'General Bible Knowledge', description: 'A little of everything from Genesis to Revelation.', icon: 'sparkles', art: 'sunrise', tone: 'gold' },
]

export const QUIZ_CATEGORY_BY_ID = new Map(QUIZ_CATEGORIES.map((c) => [c.id, c]))
