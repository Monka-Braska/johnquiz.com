import { useSpotify } from '@/store/SpotifyStore'
import { useLocalMusic } from '@/store/LocalMusicStore'
import { navigate } from '@/lib/router'
import { cx } from '@/lib/utils'
import { Icon } from '@/components/ui/Icon'
import { Spinner } from '@/components/ui/primitives'

export function SpotifyPlayerBar({ showNav }: { showNav: boolean }) {
  const spotify = useSpotify()
  const local = useLocalMusic()

  const spotifyActive = spotify.status === 'connected' && spotify.product === 'premium'
  const spotifyPlaying = spotifyActive && Boolean(spotify.track) && !spotify.isPaused
  const showLocal =
    Boolean(local.currentTrack) && (local.isPlaying || !spotifyPlaying)

  if (!showLocal && !spotifyActive) return null

  const positionClass = showNav
    ? 'bottom-[calc(5.75rem+env(safe-area-inset-bottom,0px))]'
    : 'bottom-[max(0.75rem,env(safe-area-inset-bottom,0px))]'

  if (showLocal && local.currentTrack) {
    const progress =
      local.durationMs > 0 ? Math.min(100, (local.positionMs / local.durationMs) * 100) : 0
    return (
      <div className={cx('pointer-events-none fixed inset-x-0 z-[45] flex justify-center px-3', positionClass)}>
        <div
          data-local-player-bar
          className="pointer-events-auto relative w-full max-w-[456px] overflow-hidden rounded-[22px] border border-line bg-surface/95 shadow-float backdrop-blur-xl"
        >
          <div className="flex items-center gap-2.5 p-2.5 pr-3">
            <button
              type="button"
              onClick={() => navigate('/music?tab=local')}
              className="tap flex min-w-0 flex-1 items-center gap-2.5 text-left"
              aria-label="Open local music player"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sage-soft text-forest dark:text-ink">
                <Icon name="headphone" className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold leading-tight text-ink">
                  {local.currentTrack.title}
                </span>
                <span className="block truncate text-[11px] text-muted">
                  {local.currentTrack.artist} · On device
                </span>
              </span>
            </button>

            <div className="flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                onClick={() => void local.previous()}
                className="tap inline-flex h-8 w-8 items-center justify-center rounded-full text-ink2 hover:bg-surface2"
                aria-label="Previous track"
              >
                <Icon name="skip-back" className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => void local.togglePlay()}
                className="tap inline-flex h-9 w-9 items-center justify-center rounded-full bg-forest text-forest-ink"
                aria-label={local.isPlaying ? 'Pause' : 'Play'}
              >
                {local.isPlaying ? (
                  <Icon name="pause" className="h-4 w-4" />
                ) : (
                  <Icon name="play" className="h-4 w-4" filled />
                )}
              </button>
              <button
                type="button"
                onClick={() => void local.next()}
                className="tap inline-flex h-8 w-8 items-center justify-center rounded-full text-ink2 hover:bg-surface2"
                aria-label="Next track"
              >
                <Icon name="skip-forward" className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => navigate('/music?tab=local')}
              className="tap inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface2"
              aria-label="Open player"
            >
              <Icon name="chevron-up" className="h-4 w-4" />
            </button>
          </div>
          <div className="h-0.5 w-full bg-surface3">
            <div className="h-full bg-forest transition-[width] duration-300" style={{ width: `${progress}%` }} />
          </div>
        </div>
      </div>
    )
  }

  const { track, isPaused } = spotify
  const progress = spotify.durationMs > 0 ? Math.min(100, (spotify.positionMs / spotify.durationMs) * 100) : 0

  return (
    <div className={cx('pointer-events-none fixed inset-x-0 z-[45] flex justify-center px-3', positionClass)}>
      <div
        data-spotify-player
        className="pointer-events-auto relative w-full max-w-[456px] overflow-hidden rounded-[22px] border border-line bg-surface/95 shadow-float backdrop-blur-xl"
      >
        <div className="flex items-center gap-2.5 p-2.5 pr-3">
          <button
            type="button"
            onClick={() => navigate('/music?tab=spotify')}
            className="tap flex min-w-0 flex-1 items-center gap-2.5 text-left"
            aria-label="Open Spotify player"
          >
            {track?.imageUrl ? (
              <img src={track.imageUrl} alt="" className="h-11 w-11 shrink-0 rounded-xl object-cover" />
            ) : (
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface2 text-ink2">
                <Icon name="music" className="h-5 w-5" />
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-semibold leading-tight text-ink">
                {track ? track.name : spotify.playerReady ? 'Ready to play' : 'Connecting Spotify…'}
              </span>
              <span className="block truncate text-[11px] text-muted">
                {track ? track.artists : (spotify.activeDevice?.name ?? 'Girma web player')}
              </span>
            </span>
          </button>

          {track ? (
            <div className="flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                onClick={() => void spotify.previous()}
                className="tap inline-flex h-8 w-8 items-center justify-center rounded-full text-ink2 hover:bg-surface2"
                aria-label="Previous track"
              >
                <Icon name="skip-back" className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => void spotify.togglePlay()}
                className="tap inline-flex h-9 w-9 items-center justify-center rounded-full bg-forest text-forest-ink"
                aria-label={isPaused ? 'Play' : 'Pause'}
              >
                {isPaused ? <Icon name="play" className="h-4 w-4" filled /> : <Icon name="pause" className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => void spotify.next()}
                className="tap inline-flex h-8 w-8 items-center justify-center rounded-full text-ink2 hover:bg-surface2"
                aria-label="Next track"
              >
                <Icon name="skip-forward" className="h-4 w-4" />
              </button>
            </div>
          ) : (
            !spotify.playerReady && <Spinner className="h-4 w-4 animate-spin text-forest dark:text-sage" />
          )}

          <button
            type="button"
            onClick={() => navigate('/music?tab=spotify')}
            className="tap inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface2"
            aria-label="Open player"
          >
            <Icon name="chevron-up" className="h-4 w-4" />
          </button>
        </div>
        {track && (
          <div className="h-0.5 w-full bg-surface3">
            <div className="h-full bg-forest transition-[width] duration-500" style={{ width: `${progress}%` }} />
          </div>
        )}
      </div>
    </div>
  )
}
