/**
 * Pure helpers for parsing local audio filenames, formatting times/sizes,
 * and selecting the next or previous track.
 */

export type RepeatMode = 'off' | 'all' | 'one'

export function parseTrackMeta(fileName: string): { title: string; artist: string } {
  const withoutExt = fileName.replace(/\.[^./\\]+$/, '').trim()
  const cleaned = withoutExt.replace(/_/g, ' ').replace(/\s+/g, ' ').trim()
  if (!cleaned) return { title: 'Untitled track', artist: 'Local audio' }

  const parts = cleaned.split(/\s+[-–—]\s+/)
  if (parts.length >= 2) {
    const maybeArtist = parts[0].trim()
    const maybeTitle = parts.slice(1).join(' - ').trim()
    if (maybeArtist && maybeTitle && !/^\d{1,3}$/.test(maybeArtist)) {
      return { artist: maybeArtist, title: maybeTitle }
    }
    if (maybeTitle) {
      return { title: maybeTitle, artist: 'Local audio' }
    }
  }
  return { title: cleaned, artist: 'Local audio' }
}

export function formatAudioTime(ms: number): string {
  const total = Math.max(0, Math.floor((Number.isFinite(ms) ? ms : 0) / 1000))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = total % 60
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
  }
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB'
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

export function nextRepeatMode(current: RepeatMode): RepeatMode {
  if (current === 'off') return 'all'
  if (current === 'all') return 'one'
  return 'off'
}

export function pickNextTrackId(
  ids: string[],
  currentId: string | null,
  repeat: RepeatMode,
  shuffle: boolean,
  options?: { fromAutoEnd?: boolean; random?: () => number },
): string | null {
  if (ids.length === 0) return null
  if (options?.fromAutoEnd && repeat === 'one' && currentId && ids.includes(currentId)) {
    return currentId
  }
  const currentIdx = currentId ? ids.indexOf(currentId) : -1

  if (shuffle && ids.length > 1) {
    const rng = options?.random ?? Math.random
    const pool = ids.filter((id) => id !== currentId)
    const idx = Math.min(pool.length - 1, Math.max(0, Math.floor(rng() * pool.length)))
    return pool[idx] ?? ids[0]
  }

  if (currentIdx === -1) return ids[0]
  if (currentIdx + 1 < ids.length) return ids[currentIdx + 1]
  if (repeat === 'all' || !options?.fromAutoEnd) return ids[0]
  return null
}

export function pickPreviousTrackId(ids: string[], currentId: string | null): string | null {
  if (ids.length === 0) return null
  const currentIdx = currentId ? ids.indexOf(currentId) : -1
  if (currentIdx <= 0) return ids[ids.length - 1]
  return ids[currentIdx - 1]
}
