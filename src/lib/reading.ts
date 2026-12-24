import type { FontScale, HighlightColor } from '@/types'

export const FONT_SCALE_PX: Record<FontScale, number> = {
  sm: 16.5,
  md: 19,
  lg: 22,
  xl: 25,
}

export const FONT_SCALE_LABEL: Record<FontScale, string> = {
  sm: 'Small',
  md: 'Comfortable',
  lg: 'Large',
  xl: 'Extra large',
}

export const FONT_SCALE_ORDER: FontScale[] = ['sm', 'md', 'lg', 'xl']

export const HIGHLIGHT_COLORS: Array<{ id: HighlightColor; label: string; swatch: string; verseClass: string }> = [
  { id: 'amber', label: 'Amber', swatch: 'bg-[#F1D48B]', verseClass: 'bg-[#F6E3AE]/70 dark:bg-[#E2B85C]/20' },
  { id: 'sage', label: 'Sage', swatch: 'bg-[#A9C29B]', verseClass: 'bg-[#CFE0C4]/70 dark:bg-[#7FA172]/25' },
  { id: 'sky', label: 'Sky', swatch: 'bg-[#A6C8DA]', verseClass: 'bg-[#C9E0ED]/70 dark:bg-[#6C9DB8]/22' },
  { id: 'rose', label: 'Rose', swatch: 'bg-[#E2A9AB]', verseClass: 'bg-[#F2CDCF]/70 dark:bg-[#B0696C]/22' },
  { id: 'lilac', label: 'Lilac', swatch: 'bg-[#C6B4DD]', verseClass: 'bg-[#E1D5EE]/75 dark:bg-[#9272A8]/25' },
]

export function highlightVerseClass(color: HighlightColor | undefined): string {
  return HIGHLIGHT_COLORS.find((c) => c.id === color)?.verseClass ?? ''
}
