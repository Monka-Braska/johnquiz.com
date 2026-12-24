import { useMemo, useRef, useState, type ChangeEvent } from 'react'
import { useApp } from '@/store/AppStore'
import { useLocalMusic } from '@/store/LocalMusicStore'
import { formatAudioTime, formatFileSize } from '@/lib/localMusic'
import { cx } from '@/lib/utils'
import { Icon } from '@/components/ui/Icon'
import { Badge, Button, Card, EmptyState, Spinner, inputClass } from '@/components/ui/primitives'

export function LocalMusicPanel() {
  const app = useApp()
  const local = useLocalMusic()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [filter, setFilter] = useState('')
  const [seeking, setSeeking] = useState<number | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)

  const totalBytes = useMemo(
    () => local.tracks.reduce((sum, t) => sum + (t.size || 0), 0),
    [local.tracks],
  )

  const filteredTracks = useMemo(() => {
    const q = filter.trim().toLowerCase()
    if (!q) return local.tracks
    return local.tracks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.fileName.toLowerCase().includes(q),
    )
  }, [local.tracks, filter])

  const openPicker = () => {
    fileInputRef.current?.click()
  }

  const handleFilesSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files
    if (!files || files.length === 0) return
    const result = await local.importFiles(files)
    event.target.value = ''
    if (result.added > 0) {
      app.pushToast({
        message:
          result.added === 1
            ? 'Added 1 song to your device library.'
            : `Added ${result.added} songs to your device library.`,
        tone: 'success',
        icon: 'music',
      })
    }
  }

  const handleRemove = async (id: string, title: string) => {
    await local.removeTrack(id)
    app.pushToast({ message: `Removed “${title}”.`, tone: 'default', icon: 'trash' })
  }

  const handleClearAll = async () => {
    await local.clearAll()
    setConfirmClear(false)
    setFilter('')
    app.pushToast({ message: 'Local music library cleared.', tone: 'default', icon: 'trash' })
  }

  const hasTracks = local.tracks.length > 0
  const controlsDisabled = !hasTracks
  const repeatLabel =
    local.repeat === 'one' ? 'Repeat one' : local.repeat === 'all' ? 'Repeat all' : 'Repeat off'

  return (
    <div className="space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*"
        multiple
        onChange={(e) => void handleFilesSelected(e)}
        className="hidden"
        aria-label="Choose audio files from this device"
      />

      {/* Now playing */}
      <Card className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-faint">
              Now playing
            </p>
            <p className="mt-0.5 text-[12px] text-muted">
              Plays offline inside Girma
            </p>
          </div>
          <Badge tone="sage" icon="smartphone">
            On device
          </Badge>
        </div>

        <div className="mt-4 flex items-center gap-3.5">
          <span
            className={cx(
              'flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl transition-colors',
              local.currentTrack
                ? 'bg-sage-soft text-forest dark:text-ink'
                : 'bg-surface2 text-faint',
            )}
          >
            <Icon name={local.currentTrack ? 'headphone' : 'music'} className="h-7 w-7" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-[19px] font-medium leading-tight text-ink">
              {local.currentTrack
                ? local.currentTrack.title
                : hasTracks
                  ? 'Ready to play'
                  : 'No local songs yet'}
            </p>
            <p className="mt-0.5 truncate text-[13px] text-muted">
              {local.currentTrack
                ? local.currentTrack.artist
                : hasTracks
                  ? 'Tap any song below or press play'
                  : 'Add songs from your phone to listen anytime'}
            </p>
          </div>
        </div>

        {local.error && (
          <div
            role="alert"
            className="mt-3 flex items-start justify-between gap-2 rounded-2xl bg-rose-soft px-4 py-3 text-[13px] leading-relaxed text-rose"
          >
            <div className="flex items-start gap-2">
              <Icon name="alert-circle" className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{local.error}</span>
            </div>
            <button
              type="button"
              onClick={local.clearError}
              className="shrink-0 font-semibold underline"
              aria-label="Dismiss error"
            >
              OK
            </button>
          </div>
        )}

        {local.currentTrack && (
          <div className="mt-4">
            <input
              type="range"
              min={0}
              max={Math.max(1000, local.durationMs || local.currentTrack.durationMs || 1000)}
              value={Math.min(
                Math.max(1000, local.durationMs || local.currentTrack.durationMs || 1000),
                seeking ?? local.positionMs,
              )}
              onChange={(e) => setSeeking(Number(e.target.value))}
              onPointerUp={() => {
                if (seeking !== null) {
                  local.seek(seeking)
                  setSeeking(null)
                }
              }}
              onTouchEnd={() => {
                if (seeking !== null) {
                  local.seek(seeking)
                  setSeeking(null)
                }
              }}
              onKeyUp={() => {
                if (seeking !== null) {
                  local.seek(seeking)
                  setSeeking(null)
                }
              }}
              onBlur={() => {
                if (seeking !== null) {
                  local.seek(seeking)
                  setSeeking(null)
                }
              }}
              aria-label="Seek track position"
              className="w-full"
            />
            <div className="mt-1 flex justify-between text-[11px] font-medium text-faint font-feature-numeric">
              <span>{formatAudioTime(seeking ?? local.positionMs)}</span>
              <span>{formatAudioTime(local.durationMs || local.currentTrack.durationMs)}</span>
            </div>
          </div>
        )}

        <div className="mt-4 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={local.toggleShuffle}
            disabled={controlsDisabled}
            className={cx(
              'tap inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors disabled:opacity-40',
              local.shuffle
                ? 'bg-sage-soft text-forest dark:text-ink'
                : 'bg-transparent text-muted hover:bg-surface2',
            )}
            aria-label={local.shuffle ? 'Shuffle on' : 'Shuffle off'}
            aria-pressed={local.shuffle}
          >
            <Icon name="shuffle" className="h-[18px] w-[18px]" />
          </button>
          <button
            type="button"
            onClick={() => void local.previous()}
            disabled={controlsDisabled}
            className="tap inline-flex h-11 w-11 items-center justify-center rounded-full bg-surface2 text-ink2 hover:bg-surface3 disabled:opacity-40"
            aria-label="Previous track"
          >
            <Icon name="skip-back" className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => void local.togglePlay()}
            disabled={controlsDisabled}
            className="tap inline-flex h-14 w-14 items-center justify-center rounded-full bg-forest text-forest-ink shadow-float disabled:opacity-40"
            aria-label={local.isPlaying ? 'Pause' : 'Play'}
          >
            {local.isPlaying ? (
              <Icon name="pause" className="h-6 w-6" />
            ) : (
              <Icon name="play" className="h-6 w-6" filled />
            )}
          </button>
          <button
            type="button"
            onClick={() => void local.next()}
            disabled={controlsDisabled}
            className="tap inline-flex h-11 w-11 items-center justify-center rounded-full bg-surface2 text-ink2 hover:bg-surface3 disabled:opacity-40"
            aria-label="Next track"
          >
            <Icon name="skip-forward" className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={local.cycleRepeat}
            disabled={controlsDisabled}
            className={cx(
              'tap inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors disabled:opacity-40',
              local.repeat !== 'off'
                ? 'bg-sage-soft text-forest dark:text-ink'
                : 'bg-transparent text-muted hover:bg-surface2',
            )}
            aria-label={repeatLabel}
            title={repeatLabel}
          >
            <Icon name={local.repeat === 'one' ? 'repeat-one' : 'repeat'} className="h-[18px] w-[18px]" />
          </button>
        </div>
      </Card>

      {/* Library */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-display text-[19px] font-medium leading-tight text-ink">
              Your device library
            </p>
            <p className="mt-0.5 text-[12px] text-muted">
              {hasTracks
                ? `${local.tracks.length} ${local.tracks.length === 1 ? 'song' : 'songs'} · ${formatFileSize(totalBytes)}`
                : 'MP3, M4A, WAV, OGG, FLAC and more'}
            </p>
          </div>
          <Button size="sm" icon="plus" loading={local.importing} onClick={openPicker}>
            {local.importing ? 'Adding…' : 'Add music'}
          </Button>
        </div>

        {local.tracks.length >= 4 && (
          <div className="mt-3">
            <input
              type="search"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter your songs…"
              aria-label="Filter local songs"
              className={cx(inputClass, 'w-full')}
            />
          </div>
        )}

        <div className="mt-3 space-y-2">
          {local.loading && (
            <div className="flex items-center gap-2 py-4 text-sm text-muted">
              <Spinner className="h-4 w-4 animate-spin" /> Loading your saved songs…
            </div>
          )}

          {!local.loading && !hasTracks && (
            <EmptyState
              icon="music"
              title="Bring your worship music"
              message="Pick audio files from your phone to save them inside Girma. They keep playing while you read the Bible, journal, or pray — even offline."
              action={
                <Button icon="plus" loading={local.importing} onClick={openPicker}>
                  Choose audio files
                </Button>
              }
            />
          )}

          {!local.loading && hasTracks && filteredTracks.length === 0 && (
            <EmptyState
              icon="search"
              title="No matching songs"
              message="Try a different word or clear your filter."
            />
          )}

          {!local.loading &&
            filteredTracks.map((track) => {
              const active = local.currentTrackId === track.id
              const playing = active && local.isPlaying
              const meta = [
                track.artist,
                track.durationMs > 0 ? formatAudioTime(track.durationMs) : null,
                formatFileSize(track.size),
              ]
                .filter(Boolean)
                .join(' · ')

              return (
                <div
                  key={track.id}
                  className={cx(
                    'flex items-center gap-2 rounded-2xl border px-3 py-2.5 transition-colors',
                    active
                      ? 'border-forest/30 bg-sage-soft/55'
                      : 'border-line bg-surface hover:bg-surface2',
                  )}
                >
                  <button
                    type="button"
                    onClick={() =>
                      void (active ? local.togglePlay() : local.playTrack(track.id))
                    }
                    className="tap flex min-w-0 flex-1 items-center gap-3 text-left"
                    aria-label={playing ? `Pause ${track.title}` : `Play ${track.title}`}
                  >
                    <span
                      className={cx(
                        'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                        active
                          ? 'bg-forest text-forest-ink'
                          : 'bg-surface2 text-ink2',
                      )}
                    >
                      {playing ? (
                        <Icon name="pause" className="h-4 w-4" />
                      ) : (
                        <Icon name="play" className="h-4 w-4" filled />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={cx(
                          'block truncate text-[14px] font-semibold leading-snug',
                          active ? 'text-forest dark:text-ink' : 'text-ink',
                        )}
                      >
                        {track.title}
                      </span>
                      <span className="block truncate text-[11.5px] text-muted">{meta}</span>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleRemove(track.id, track.title)}
                    className="tap inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-faint hover:bg-rose-soft hover:text-rose"
                    aria-label={`Remove ${track.title}`}
                    title="Remove song"
                  >
                    <Icon name="trash" className="h-4 w-4" />
                  </button>
                </div>
              )
            })}
        </div>

        {hasTracks && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
            {confirmClear ? (
              <>
                <p className="text-[12px] font-medium text-rose">
                  Remove all {local.tracks.length} songs from Girma?
                </p>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="secondary" onClick={() => setConfirmClear(false)}>
                    Cancel
                  </Button>
                  <Button size="sm" variant="danger" onClick={() => void handleClearAll()}>
                    Clear all
                  </Button>
                </div>
              </>
            ) : (
              <>
                <p className="text-[11.5px] text-faint">Stored privately inside Girma.</p>
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="text-[12px] font-semibold text-muted hover:text-rose"
                >
                  Clear library
                </button>
              </>
            )}
          </div>
        )}
      </Card>

      <p className="px-1 text-center text-[11.5px] leading-relaxed text-faint">
        Audio files you add stay privately on this device and are never uploaded.
      </p>
    </div>
  )
}
