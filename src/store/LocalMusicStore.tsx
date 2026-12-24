import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  clearLocalTracks,
  deleteLocalTrack,
  getLocalTrackBlob,
  listLocalTracks,
  saveLocalTrack,
  updateLocalTrackDuration,
  type LocalTrackMeta,
} from '@/services/localMusicDb'
import {
  nextRepeatMode,
  parseTrackMeta,
  pickNextTrackId,
  pickPreviousTrackId,
  type RepeatMode,
} from '@/lib/localMusic'
import { readJSON, writeJSON } from '@/lib/storage'

export type LocalTrack = LocalTrackMeta

const PREFS_KEY = 'girma:local-music:prefs'

interface LocalMusicPrefs {
  repeat: RepeatMode
  shuffle: boolean
}

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `local-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

function isAudioFile(file: File): boolean {
  if (file.type && file.type.startsWith('audio/')) return true
  return /\.(mp3|m4a|aac|wav|ogg|oga|opus|flac|webm|wma|aiff|alac)$/i.test(file.name)
}

function probeAudioDuration(blob: Blob): Promise<number> {
  if (typeof Audio === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return Promise.resolve(0)
  }
  return new Promise<number>((resolve) => {
    const url = URL.createObjectURL(blob)
    const audio = new Audio()
    audio.preload = 'metadata'
    let done = false
    const finish = (ms: number) => {
      if (done) return
      done = true
      window.clearTimeout(timeout)
      audio.onloadedmetadata = null
      audio.onerror = null
      audio.src = ''
      URL.revokeObjectURL(url)
      resolve(Number.isFinite(ms) && ms > 0 ? Math.round(ms) : 0)
    }
    const timeout = window.setTimeout(() => finish(0), 4000)
    audio.onloadedmetadata = () => finish(audio.duration * 1000)
    audio.onerror = () => finish(0)
    audio.src = url
  })
}

export interface LocalMusicContextValue {
  tracks: LocalTrack[]
  loading: boolean
  importing: boolean
  currentTrack: LocalTrack | null
  currentTrackId: string | null
  isPlaying: boolean
  positionMs: number
  durationMs: number
  repeat: RepeatMode
  shuffle: boolean
  error: string | null
  importFiles: (files: FileList | File[]) => Promise<{ added: number; skipped: number }>
  playTrack: (id: string) => Promise<void>
  togglePlay: () => Promise<void>
  resume: () => Promise<void>
  pause: () => void
  next: () => Promise<void>
  previous: () => Promise<void>
  seek: (positionMs: number) => void
  removeTrack: (id: string) => Promise<void>
  clearAll: () => Promise<void>
  cycleRepeat: () => void
  toggleShuffle: () => void
  clearError: () => void
}

const LocalMusicContext = createContext<LocalMusicContextValue | null>(null)

export function LocalMusicProvider({ children }: { children: ReactNode }) {
  const initialPrefs = useMemo(
    () => readJSON<LocalMusicPrefs>(PREFS_KEY, { repeat: 'off', shuffle: false }),
    [],
  )

  const [tracks, setTracks] = useState<LocalTrack[]>([])
  const [loading, setLoading] = useState(true)
  const [importing, setImporting] = useState(false)
  const [currentTrackId, setCurrentTrackId] = useState<string | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [positionMs, setPositionMs] = useState(0)
  const [durationMs, setDurationMs] = useState(0)
  const [repeat, setRepeat] = useState<RepeatMode>(initialPrefs.repeat)
  const [shuffle, setShuffle] = useState<boolean>(initialPrefs.shuffle)
  const [error, setError] = useState<string | null>(null)

  const audioRef = useRef<HTMLAudioElement | null>(null)
  const objectUrlRef = useRef<string | null>(null)
  const loadedIdRef = useRef<string | null>(null)

  const stateRef = useRef({
    tracks,
    currentTrackId,
    repeat,
    shuffle,
  })
  stateRef.current = { tracks, currentTrackId, repeat, shuffle }

  const revokeObjectUrl = useCallback(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current)
      objectUrlRef.current = null
    }
  }, [])

  /* Persist playback mode preferences */
  useEffect(() => {
    writeJSON(PREFS_KEY, { repeat, shuffle } satisfies LocalMusicPrefs)
  }, [repeat, shuffle])

  /* Load saved tracks from IndexedDB on startup */
  useEffect(() => {
    let cancelled = false
    listLocalTracks()
      .then((rows) => {
        if (!cancelled) setTracks(rows)
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Could not open local music library.')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  /* Clean up object URL on unmount */
  useEffect(() => revokeObjectUrl, [revokeObjectUrl])

  const loadAndPlay = useCallback(
    async (id: string, autoPlay: boolean) => {
      const audio = audioRef.current
      if (!audio) return
      setError(null)

      const track = stateRef.current.tracks.find((t) => t.id === id)
      if (!track) return

      try {
        if (loadedIdRef.current !== id || !objectUrlRef.current) {
          const blob = await getLocalTrackBlob(id)
          if (!blob) {
            setError('This audio file is no longer available on this device.')
            return
          }
          revokeObjectUrl()
          const nextUrl = URL.createObjectURL(blob)
          objectUrlRef.current = nextUrl
          loadedIdRef.current = id
          audio.src = nextUrl
          audio.currentTime = 0
          setPositionMs(0)
          setDurationMs(track.durationMs || 0)
        }
        setCurrentTrackId(id)
        if (autoPlay) {
          await audio.play()
        }
      } catch (err) {
        const message =
          err instanceof Error && err.name === 'NotAllowedError'
            ? 'Tap Play to start audio on this device.'
            : err instanceof Error
              ? err.message
              : 'Could not play this audio file.'
        setError(message)
        setIsPlaying(false)
      }
    },
    [revokeObjectUrl],
  )

  const playTrack = useCallback(
    async (id: string) => {
      const audio = audioRef.current
      if (audio && loadedIdRef.current === id && objectUrlRef.current) {
        setError(null)
        try {
          if (audio.ended) audio.currentTime = 0
          await audio.play()
          return
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Could not play this audio file.')
          return
        }
      }
      await loadAndPlay(id, true)
    },
    [loadAndPlay],
  )

  const pause = useCallback(() => {
    audioRef.current?.pause()
  }, [])

  const resume = useCallback(async () => {
    const audio = audioRef.current
    const { currentTrackId: activeId, tracks: list } = stateRef.current
    if (!audio) return
    setError(null)
    const targetId = activeId ?? list[0]?.id ?? null
    if (!targetId) return
    if (loadedIdRef.current === targetId && objectUrlRef.current) {
      try {
        await audio.play()
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not resume audio playback.')
      }
      return
    }
    await loadAndPlay(targetId, true)
  }, [loadAndPlay])

  const togglePlay = useCallback(async () => {
    const audio = audioRef.current
    if (audio && !audio.paused) pause()
    else await resume()
  }, [pause, resume])

  const next = useCallback(async () => {
    const { tracks: list, currentTrackId: activeId, repeat: rep, shuffle: shuf } = stateRef.current
    const nextId = pickNextTrackId(
      list.map((t) => t.id),
      activeId,
      rep,
      shuf,
      { fromAutoEnd: false },
    )
    if (!nextId) return
    if (nextId === activeId && audioRef.current) {
      audioRef.current.currentTime = 0
      setPositionMs(0)
      await audioRef.current.play().catch(() => {})
      return
    }
    await loadAndPlay(nextId, true)
  }, [loadAndPlay])

  const previous = useCallback(async () => {
    const audio = audioRef.current
    const { tracks: list, currentTrackId: activeId } = stateRef.current
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0
      setPositionMs(0)
      return
    }
    const prevId = pickPreviousTrackId(
      list.map((t) => t.id),
      activeId,
    )
    if (!prevId) return
    if (prevId === activeId && audio) {
      audio.currentTime = 0
      setPositionMs(0)
      await audio.play().catch(() => {})
      return
    }
    await loadAndPlay(prevId, true)
  }, [loadAndPlay])

  const seek = useCallback((ms: number) => {
    const audio = audioRef.current
    if (!audio) return
    const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration * 1000 : durationMs
    const clamped = Math.max(0, dur > 0 ? Math.min(ms, dur) : ms)
    audio.currentTime = clamped / 1000
    setPositionMs(clamped)
  }, [durationMs])

  const importFiles = useCallback(async (input: FileList | File[]) => {
    const files = Array.from(input)
    if (files.length === 0) return { added: 0, skipped: 0 }
    setImporting(true)
    setError(null)
    let added = 0
    let skipped = 0
    const created: LocalTrack[] = []
    let lastError: string | null = null

    try {
      for (const file of files) {
        if (!isAudioFile(file)) {
          skipped += 1
          continue
        }
        const meta = parseTrackMeta(file.name)
        const id = makeId()
        const duration = await probeAudioDuration(file)
        const record = {
          id,
          title: meta.title,
          artist: meta.artist,
          fileName: file.name,
          mimeType: file.type || 'audio/mpeg',
          size: file.size,
          durationMs: duration,
          addedAt: Date.now() + added,
          blob: file,
        }
        try {
          await saveLocalTrack(record)
          const { blob: _blob, ...trackMeta } = record
          created.push(trackMeta)
          added += 1
        } catch (err) {
          skipped += 1
          lastError =
            err instanceof Error
              ? err.message
              : 'Could not save one or more audio files. Device storage may be full.'
        }
      }

      if (created.length > 0) {
        setTracks((prev) => [...created.reverse(), ...prev])
      }
      if (lastError) setError(lastError)
      else if (added === 0 && skipped > 0) {
        setError('Please pick audio files such as MP3, M4A, WAV, OGG, or FLAC.')
      }
      return { added, skipped }
    } finally {
      setImporting(false)
    }
  }, [])

  const removeTrack = useCallback(
    async (id: string) => {
      setError(null)
      try {
        await deleteLocalTrack(id)
        setTracks((prev) => prev.filter((t) => t.id !== id))
        if (loadedIdRef.current === id || stateRef.current.currentTrackId === id) {
          const audio = audioRef.current
          if (audio) {
            audio.pause()
            audio.removeAttribute('src')
            audio.load()
          }
          revokeObjectUrl()
          loadedIdRef.current = null
          setCurrentTrackId(null)
          setIsPlaying(false)
          setPositionMs(0)
          setDurationMs(0)
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not remove track.')
      }
    },
    [revokeObjectUrl],
  )

  const clearAll = useCallback(async () => {
    setError(null)
    try {
      await clearLocalTracks()
      const audio = audioRef.current
      if (audio) {
        audio.pause()
        audio.removeAttribute('src')
        audio.load()
      }
      revokeObjectUrl()
      loadedIdRef.current = null
      setTracks([])
      setCurrentTrackId(null)
      setIsPlaying(false)
      setPositionMs(0)
      setDurationMs(0)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not clear local music library.')
    }
  }, [revokeObjectUrl])

  const cycleRepeat = useCallback(() => {
    setRepeat((prev) => nextRepeatMode(prev))
  }, [])

  const toggleShuffle = useCallback(() => {
    setShuffle((prev) => !prev)
  }, [])

  const clearError = useCallback(() => setError(null), [])

  /* Audio element event handlers */
  const handleEnded = useCallback(() => {
    const { tracks: list, currentTrackId: activeId, repeat: rep, shuffle: shuf } = stateRef.current
    const nextId = pickNextTrackId(
      list.map((t) => t.id),
      activeId,
      rep,
      shuf,
      { fromAutoEnd: true },
    )
    if (!nextId) {
      setIsPlaying(false)
      setPositionMs(0)
      return
    }
    if (nextId === activeId && audioRef.current) {
      audioRef.current.currentTime = 0
      setPositionMs(0)
      void audioRef.current.play().catch(() => setIsPlaying(false))
      return
    }
    void loadAndPlay(nextId, true)
  }, [loadAndPlay])

  const handleLoadedMetadata = useCallback(() => {
    const audio = audioRef.current
    const activeId = loadedIdRef.current
    if (!audio || !Number.isFinite(audio.duration) || audio.duration <= 0) return
    const ms = Math.round(audio.duration * 1000)
    setDurationMs(ms)
    if (activeId) {
      setTracks((prev) =>
        prev.map((t) => (t.id === activeId && (!t.durationMs || Math.abs(t.durationMs - ms) > 1000) ? { ...t, durationMs: ms } : t)),
      )
      void updateLocalTrackDuration(activeId, ms).catch(() => {})
    }
  }, [])

  const currentTrack = useMemo(
    () => tracks.find((t) => t.id === currentTrackId) ?? null,
    [tracks, currentTrackId],
  )

  /* Expose lock-screen / headset controls when supported */
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return
    const session = navigator.mediaSession
    if (!currentTrack) {
      session.metadata = null
      return
    }
    try {
      if (typeof MediaMetadata !== 'undefined') {
        session.metadata = new MediaMetadata({
          title: currentTrack.title,
          artist: currentTrack.artist,
          album: 'Girma · Local music',
        })
      }
      session.playbackState = isPlaying ? 'playing' : 'paused'
      session.setActionHandler('play', () => void resume())
      session.setActionHandler('pause', () => pause())
      session.setActionHandler('previoustrack', () => void previous())
      session.setActionHandler('nexttrack', () => void next())
      session.setActionHandler('seekto', (details) => {
        if (typeof details.seekTime === 'number') seek(details.seekTime * 1000)
      })
    } catch {
      /* MediaSession actions are optional across WebViews */
    }
  }, [currentTrack, isPlaying, next, pause, previous, resume, seek])

  const value: LocalMusicContextValue = {
    tracks,
    loading,
    importing,
    currentTrack,
    currentTrackId,
    isPlaying,
    positionMs,
    durationMs,
    repeat,
    shuffle,
    error,
    importFiles,
    playTrack,
    togglePlay,
    resume,
    pause,
    next,
    previous,
    seek,
    removeTrack,
    clearAll,
    cycleRepeat,
    toggleShuffle,
    clearError,
  }

  return (
    <LocalMusicContext.Provider value={value}>
      {children}
      {/* Hidden persistent audio element for in-app local music playback */}
      <audio
        ref={audioRef}
        data-local-player
        playsInline
        preload="metadata"
        className="hidden"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={handleEnded}
        onLoadedMetadata={handleLoadedMetadata}
        onTimeUpdate={(e) => {
          const el = e.currentTarget
          if (Number.isFinite(el.currentTime)) setPositionMs(Math.round(el.currentTime * 1000))
        }}
        onError={() => {
          setIsPlaying(false)
          if (loadedIdRef.current) {
            setError('This audio format could not be played on this device.')
          }
        }}
      />
    </LocalMusicContext.Provider>
  )
}

export function useLocalMusic(): LocalMusicContextValue {
  const ctx = useContext(LocalMusicContext)
  if (!ctx) throw new Error('useLocalMusic must be used inside LocalMusicProvider')
  return ctx
}
