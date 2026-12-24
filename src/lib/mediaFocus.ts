/* Shared audio focus between devotional audio/media and Spotify.
 * Spotify playback pauses any devotion audio in the page, and any devotion
 * audio that starts playing pauses Spotify.
 */

export const SPOTIFY_PLAYING_EVENT = 'girma:spotify-playing'
export const DEVOTION_MEDIA_EVENT = 'girma:devotion-media-playing'

function isSpotifyMedia(element: Element): boolean {
  if (element.hasAttribute('data-local-player') || element.closest('[data-local-player]')) {
    return false
  }
  if (element.closest('[data-spotify-player]')) return true
  if (element.closest('#spotify-player')) return true
  const media = element as HTMLMediaElement
  const source = media.currentSrc || media.getAttribute('src') || ''
  // The Spotify Web Playback SDK streams through a hidden blob-backed audio element.
  return source.startsWith('blob:')
}

export function pauseDevotionMedia(except?: HTMLMediaElement | null): void {
  if (typeof document === 'undefined') return
  document.querySelectorAll<HTMLMediaElement>('audio, video').forEach((media) => {
    if (media === except) return
    if (isSpotifyMedia(media)) return
    if (!media.paused) media.pause()
  })
  window.dispatchEvent(new CustomEvent(SPOTIFY_PLAYING_EVENT))
}

/** Listen for devotional audio starting so Spotify can pause. Returns cleanup. */
export function onDevotionMediaPlay(callback: () => void): () => void {
  if (typeof document === 'undefined') return () => {}
  const handler = (event: Event) => {
    const target = event.target
    if (!(target instanceof HTMLMediaElement)) return
    if (isSpotifyMedia(target)) return
    window.dispatchEvent(new CustomEvent(DEVOTION_MEDIA_EVENT))
    callback()
  }
  document.addEventListener('play', handler, true)
  return () => document.removeEventListener('play', handler, true)
}
