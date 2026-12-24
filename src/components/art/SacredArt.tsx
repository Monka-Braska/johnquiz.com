import type { ArtVariant } from '@/types'

interface ArtProps {
  variant: ArtVariant
  className?: string
  /** Decorative art is hidden from assistive tech unless a label is provided. */
  label?: string
}

const ART_FILES: Record<ArtVariant, string> = {
  sunrise: 'art/sunrise.webp',
  'still-waters': 'art/still-waters.webp',
  'olive-branch': 'art/olive-branch.webp',
  lamp: 'art/lamp.webp',
  'mountain-path': 'art/mountain-path.webp',
  dove: 'art/dove.webp',
  'open-book': 'art/open-book.webp',
  'mustard-seed': 'art/mustard-seed.webp',
  shepherd: 'art/shepherd.webp',
  vine: 'art/vine.webp',
}

/** Curated, offline-bundled devotional photography. */
export function SacredArt({ variant, className = '', label }: ArtProps) {
  const base = import.meta.env.BASE_URL || '/'
  const file = ART_FILES[variant] ?? ART_FILES.sunrise
  const src = `${base}${file}`

  return (
    <img
      src={src}
      alt={label ?? ''}
      aria-hidden={label ? undefined : true}
      decoding="async"
      draggable={false}
      className={`object-cover object-center select-none ${className}`}
    />
  )
}
