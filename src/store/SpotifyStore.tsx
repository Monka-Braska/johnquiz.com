import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  SpotifyApiError,
  SpotifyAuthError,
  SPOTIFY_PREMIUM_MESSAGE,
  beginSpotifyAuth,
  clearSpotifyTokens,
  completeSpotifyAuthCallback,
  completeSpotifyAuthFromUrl,
  disconnectSpotifyAuth,
  getValidSpotifyToken,
  isSpotifyConfigured,
  readSpotifyTokens,
  spotifyFetch,
  spotifyRedirectUri,
} from '@/services/spotifyAuth'
import { onDevotionMediaPlay, pauseDevotionMedia } from '@/lib/mediaFocus'
import { isNativeApp } from '@/lib/platform'

export interface SpotifyProfile {
  id: string
  displayName: string
  email?: string
  product: string
  imageUrl?: string
}

export interface SpotifyTrack {
  id: string
  name: string
  artists: string
  imageUrl?: string
  uri: string
  durationMs?: number
  url?: string
}

export interface SpotifyPlaylist {
  id: string
  name: string
  owner?: string
  imageUrl?: string
  uri: string
  url?: string
  trackCount?: number
}

export interface SpotifyDevice {
  id: string
  name: string
  type?: string
  isActive?: boolean
  volumePercent?: number
}

export type SpotifyStatus = 'loading' | 'disconnected' | 'connected'

interface SpotifyState {
  status: SpotifyStatus
  profile: SpotifyProfile | null
  product: 'premium' | 'free' | null
  needsReconnect: boolean
  authError: string | null
  error: string | null
  sdkError: string | null
  playerReady: boolean
  deviceId: string | null
  activeDevice: SpotifyDevice | null
  track: SpotifyTrack | null
  isPaused: boolean
  positionMs: number
  durationMs: number
  backgroundNotice: boolean
  justConnected: boolean
}

interface SpotifyMeResponse {
  id: string
  display_name?: string
  email?: string
  product?: string
  images?: Array<{ url: string }>
}

interface SpotifyApiTrack {
  id?: string
  name: string
  uri: string
  duration_ms?: number
  artists?: Array<{ name: string }>
  album?: {
    name?: string
    images?: Array<{ url: string }>
  }
  external_urls?: { spotify?: string }
}

interface SpotifyApiPlaylist {
  id: string
  name: string
  uri: string
  owner?: { display_name?: string }
  images?: Array<{ url: string }>
  external_urls?: { spotify?: string }
  tracks?: { total?: number }
}

interface SpotifySearchResponse {
  tracks?: { items?: Array<SpotifyApiTrack | null> }
  playlists?: { items?: Array<SpotifyApiPlaylist | null> }
}

interface SpotifyPlaylistsResponse {
  items?: Array<SpotifyApiPlaylist | null>
}

interface SpotifyPlayerResponse {
  device?: {
    id?: string | null
    name?: string
    type?: string
    is_active?: boolean
    volume_percent?: number
  } | null
  is_playing?: boolean
  progress_ms?: number
  item?: SpotifyApiTrack | null
}

function createState(configured: boolean): SpotifyState {
  return {
    status: configured ? 'loading' : 'disconnected',
    profile: null,
    product: null,
    needsReconnect: false,
    authError: null,
    error: null,
    sdkError: null,
    playerReady: false,
    deviceId: null,
    activeDevice: null,
    track: null,
    isPaused: true,
    positionMs: 0,
    durationMs: 0,
    backgroundNotice: false,
    justConnected: false,
  }
}

function mapApiTrack(item: SpotifyApiTrack | null | undefined): SpotifyTrack | null {
  if (!item || !item.uri) return null
  return {
    id: item.id ?? item.uri,
    name: item.name || 'Unknown track',
    artists: (item.artists ?? []).map((a) => a.name).filter(Boolean).join(', ') || 'Unknown artist',
    imageUrl: item.album?.images?.[0]?.url,
    uri: item.uri,
    durationMs: item.duration_ms,
    url: item.external_urls?.spotify,
  }
}

function mapApiPlaylist(item: SpotifyApiPlaylist | null | undefined): SpotifyPlaylist | null {
  if (!item || !item.uri) return null
  return {
    id: item.id,
    name: item.name || 'Untitled playlist',
    owner: item.owner?.display_name,
    imageUrl: item.images?.[0]?.url,
    uri: item.uri,
    url: item.external_urls?.spotify,
    trackCount: item.tracks?.total,
  }
}

function mapSdkTrack(track: SpotifySdkTrack): SpotifyTrack {
  return {
    id: track.id ?? track.uri,
    name: track.name || 'Unknown track',
    artists: (track.artists ?? []).map((a) => a.name).filter(Boolean).join(', ') || 'Unknown artist',
    imageUrl: track.album?.images?.[0]?.url,
    uri: track.uri,
    durationMs: track.duration_ms,
  }
}

let sdkPromise: Promise<void> | null = null

function loadSpotifySdk(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('The Spotify player needs a browser window.'))
  if (window.Spotify) return Promise.resolve()
  if (sdkPromise) return sdkPromise
  sdkPromise = new Promise<void>((resolve, reject) => {
    window.onSpotifyWebPlaybackSDKReady = () => resolve()
    if (document.getElementById('spotify-web-playback-sdk')) return
    const script = document.createElement('script')
    script.id = 'spotify-web-playback-sdk'
    script.src = 'https://sdk.scdn.co/spotify-player.js'
    script.async = true
    script.onerror = () => {
      sdkPromise = null
      reject(new Error('Could not load the Spotify player. Check your connection and tap Reconnect player.'))
    }
    document.body.appendChild(script)
  })
  return sdkPromise
}

export interface SpotifyContextValue extends SpotifyState {
  configured: boolean
  redirectUri: string
  connect: () => Promise<void>
  disconnect: () => Promise<void>
  reconnectPlayer: () => Promise<void>
  acknowledgeConnected: () => void
  clearMessages: () => void
  playTrack: (track: SpotifyTrack) => Promise<void>
  playPlaylist: (playlist: SpotifyPlaylist) => Promise<void>
  togglePlay: () => Promise<void>
  resume: () => Promise<void>
  pause: () => Promise<void>
  next: () => Promise<void>
  previous: () => Promise<void>
  seek: (positionMs: number) => Promise<void>
  search: (query: string) => Promise<{ tracks: SpotifyTrack[]; playlists: SpotifyPlaylist[] }>
  loadUserPlaylists: () => Promise<SpotifyPlaylist[]>
}

const SpotifyContext = createContext<SpotifyContextValue | null>(null)

export function SpotifyProvider({ children }: { children: ReactNode }) {
  const configured = isSpotifyConfigured()
  const [state, setState] = useState<SpotifyState>(() => createState(configured))
  const stateRef = useRef(state)
  stateRef.current = state
  const playerRef = useRef<SpotifySdkPlayer | null>(null)
  const deviceIdRef = useRef<string | null>(null)
  const wasPlayingBeforeHide = useRef(false)
  const spotifyPlayStartedAtRef = useRef(0)
  const initializedRef = useRef(false)
  const pauseRef = useRef<() => Promise<void>>(async () => {})

  const resetForAuthExpiry = useCallback(
    (message: string) => {
      try {
        playerRef.current?.disconnect()
      } catch {
        /* ignore */
      }
      playerRef.current = null
      deviceIdRef.current = null
      void clearSpotifyTokens()
      setState({
        ...createState(configured),
        status: 'disconnected',
        needsReconnect: true,
        authError: message,
      })
    },
    [configured],
  )

  const handleApiError = useCallback(
    (err: unknown) => {
      if (err instanceof SpotifyAuthError) {
        resetForAuthExpiry(err.message)
        return
      }
      let message = err instanceof Error ? err.message : 'Spotify request failed.'
      if (err instanceof SpotifyApiError) {
        if (err.reason === 'PREMIUM_REQUIRED' || err.status === 403) {
          message = /premium/i.test(err.message) ? err.message : SPOTIFY_PREMIUM_MESSAGE
        } else if (err.status === 404) {
          message = 'No active Spotify device. Tap Reconnect player, or open Spotify on a device.'
        }
      }
      setState((s) => ({ ...s, error: message }))
    },
    [resetForAuthExpiry],
  )

  const transferPlayback = useCallback(async (deviceId: string, play = false) => {
    try {
      await spotifyFetch('/me/player', {
        method: 'PUT',
        body: JSON.stringify({ device_ids: [deviceId], play }),
      })
    } catch {
      /* Making the web player active is best effort; playback calls retry on it. */
    }
  }, [])

  const initPlayer = useCallback(async () => {
    if (!configured || playerRef.current) return
    if (stateRef.current.product !== 'premium') return
    if (isNativeApp()) {
      // Native WebViews cannot load the browser playback SDK reliably. Control the
      // user's active Spotify device through the Web API instead.
      setState((s) => ({ ...s, playerReady: true, sdkError: null }))
      return
    }
    setState((s) => ({ ...s, sdkError: null }))
    try {
      await loadSpotifySdk()
    } catch (err) {
      setState((s) => ({
        ...s,
        sdkError: err instanceof Error ? err.message : 'Could not load the Spotify player. Tap Reconnect player.',
      }))
      return
    }
    if (playerRef.current) return
    const Spotify = window.Spotify
    if (!Spotify) {
      setState((s) => ({ ...s, sdkError: 'The Spotify player is not available. Tap Reconnect player.' }))
      return
    }

    const player = new Spotify.Player({
      name: 'Girma',
      volume: 0.8,
      getOAuthToken: (callback) => {
        getValidSpotifyToken()
          .then((token) => callback(token))
          .catch((err: unknown) => {
            if (err instanceof SpotifyAuthError) resetForAuthExpiry(err.message)
          })
      },
    })
    playerRef.current = player

    player.addListener('ready', (payload: { device_id?: string }) => {
      const id = payload?.device_id
      if (!id) return
      deviceIdRef.current = id
      setState((s) => ({
        ...s,
        playerReady: true,
        deviceId: id,
        sdkError: null,
        needsReconnect: false,
        activeDevice: s.activeDevice?.id === id ? s.activeDevice : { id, name: 'Girma web player', type: 'Computer', isActive: true },
      }))
      void transferPlayback(id, false)
    })

    player.addListener('not_ready', (payload: { device_id?: string }) => {
      if (payload?.device_id && payload.device_id === deviceIdRef.current) {
        setState((s) => ({ ...s, playerReady: false }))
      }
    })

    player.addListener('player_state_changed', (sdkState: SpotifySdkState | null) => {
      if (!sdkState) return
      const current = sdkState.track_window?.current_track
      setState((s) => ({
        ...s,
        isPaused: sdkState.paused,
        positionMs: sdkState.position,
        durationMs: sdkState.duration || s.durationMs,
        track: current ? mapSdkTrack(current) : s.track,
        backgroundNotice: sdkState.paused ? s.backgroundNotice : false,
      }))
      if (!sdkState.paused) {
        spotifyPlayStartedAtRef.current = Date.now()
        pauseDevotionMedia()
      }
    })

    player.addListener('initialization_error', (payload: { message?: string }) => {
      setState((s) => ({
        ...s,
        sdkError: payload?.message || 'Could not start the in-app player. Tap Reconnect player.',
      }))
    })

    player.addListener('authentication_error', (payload: { message?: string }) => {
      resetForAuthExpiry(payload?.message || 'Spotify sign-in expired. Tap Connect Spotify to sign in again.')
    })

    player.addListener('account_error', () => {
      setState((s) => ({ ...s, sdkError: SPOTIFY_PREMIUM_MESSAGE }))
    })

    player.addListener('playback_error', (payload: { message?: string }) => {
      setState((s) => ({
        ...s,
        sdkError: payload?.message || 'Playback error. Tap Reconnect player to try again.',
      }))
    })

    player
      .connect()
      .then((connected) => {
        if (!connected) {
          setState((s) => ({
            ...s,
            sdkError: 'Could not connect the Spotify player. Tap Reconnect player to try again.',
          }))
        }
      })
      .catch(() => {
        setState((s) => ({
          ...s,
          sdkError: 'Could not connect the Spotify player. Tap Reconnect player to try again.',
        }))
      })
  }, [configured, resetForAuthExpiry, transferPlayback])

  const loadProfile = useCallback(
    async (fromCallback: boolean) => {
      try {
        const me = await spotifyFetch<SpotifyMeResponse>('/me')
        const product: 'premium' | 'free' = me.product === 'premium' ? 'premium' : 'free'
        const profile: SpotifyProfile = {
          id: me.id,
          displayName: me.display_name || 'Spotify listener',
          email: me.email,
          product: me.product || 'free',
          imageUrl: me.images?.[0]?.url,
        }
        setState((s) => ({
          ...s,
          status: 'connected',
          profile,
          product,
          needsReconnect: false,
          authError: null,
          error: null,
          justConnected: fromCallback ? true : s.justConnected,
        }))
        if (product === 'premium') void initPlayer()
      } catch (err) {
        if (err instanceof SpotifyAuthError) {
          resetForAuthExpiry(err.message)
          return
        }
        const message = err instanceof Error ? err.message : 'Spotify request failed.'
        if (err instanceof SpotifyApiError && err.status === 403) {
          // e.g. "Active premium subscription required for the owner of the app"
          setState((s) => ({
            ...s,
            status: 'disconnected',
            profile: null,
            product: null,
            playerReady: false,
            needsReconnect: false,
            authError: message,
            error: null,
          }))
          return
        }
        handleApiError(err)
        setState((s) => (s.status === 'loading' ? { ...s, status: 'disconnected', authError: message } : s))
      }
    },
    [handleApiError, initPlayer, resetForAuthExpiry],
  )

  const pause = useCallback(async () => {
    setState((s) => ({ ...s, error: null }))
    try {
      if (playerRef.current && deviceIdRef.current) {
        await playerRef.current.pause()
        setState((s) => ({ ...s, isPaused: true }))
        return
      }
      await spotifyFetch('/me/player/pause', { method: 'PUT' })
      setState((s) => ({ ...s, isPaused: true }))
    } catch (err) {
      handleApiError(err)
    }
  }, [handleApiError])
  pauseRef.current = pause

  const resume = useCallback(async () => {
    setState((s) => ({ ...s, error: null }))
    try {
      if (playerRef.current && deviceIdRef.current) {
        try {
          await playerRef.current.resume()
          setState((s) => ({ ...s, isPaused: false, backgroundNotice: false }))
          pauseDevotionMedia()
          return
        } catch {
          /* fall back to the Web API on the active device */
        }
      }
      await spotifyFetch('/me/player/play', { method: 'PUT' })
      setState((s) => ({ ...s, isPaused: false, backgroundNotice: false }))
      pauseDevotionMedia()
    } catch (err) {
      handleApiError(err)
    }
  }, [handleApiError])

  const togglePlay = useCallback(async () => {
    if (stateRef.current.isPaused) await resume()
    else await pause()
  }, [pause, resume])

  const next = useCallback(async () => {
    try {
      if (playerRef.current && deviceIdRef.current) {
        await playerRef.current.nextTrack()
        return
      }
      await spotifyFetch('/me/player/next', { method: 'POST' })
    } catch (err) {
      handleApiError(err)
    }
  }, [handleApiError])

  const previous = useCallback(async () => {
    try {
      if (playerRef.current && deviceIdRef.current) {
        await playerRef.current.previousTrack()
        return
      }
      await spotifyFetch('/me/player/previous', { method: 'POST' })
    } catch (err) {
      handleApiError(err)
    }
  }, [handleApiError])

  const seek = useCallback(
    async (positionMs: number) => {
      const duration = stateRef.current.durationMs
      const clamped = Math.max(0, duration > 0 ? Math.min(positionMs, duration) : positionMs)
      setState((s) => ({ ...s, positionMs: clamped, error: null }))
      try {
        if (playerRef.current && deviceIdRef.current) {
          await playerRef.current.seek(clamped)
          return
        }
        await spotifyFetch(`/me/player/seek?position_ms=${Math.round(clamped)}`, { method: 'PUT' })
      } catch (err) {
        handleApiError(err)
      }
    },
    [handleApiError],
  )

  const playUri = useCallback(
    async (body: Record<string, unknown>, track: SpotifyTrack | null) => {
      setState((s) => ({ ...s, error: null }))
      try {
        const device = deviceIdRef.current ?? stateRef.current.activeDevice?.id ?? null
        if (!device) {
          setState((s) => ({
            ...s,
            error: 'No Spotify device is ready. Tap Reconnect player, or open Spotify on a device.',
          }))
          return
        }
        const local = Boolean(deviceIdRef.current)
        const path = local ? `/me/player/play?device_id=${encodeURIComponent(device)}` : '/me/player/play'
        await spotifyFetch(path, { method: 'PUT', body: JSON.stringify(body) })
        spotifyPlayStartedAtRef.current = Date.now()
        setState((s) => ({
          ...s,
          track: track ?? s.track,
          isPaused: false,
          positionMs: 0,
          durationMs: track?.durationMs ?? s.durationMs,
          backgroundNotice: false,
        }))
        pauseDevotionMedia()
      } catch (err) {
        handleApiError(err)
      }
    },
    [handleApiError],
  )

  const playTrack = useCallback(
    async (track: SpotifyTrack) => {
      await playUri({ uris: [track.uri] }, track)
    },
    [playUri],
  )

  const playPlaylist = useCallback(
    async (playlist: SpotifyPlaylist) => {
      await playUri({ context_uri: playlist.uri }, null)
    },
    [playUri],
  )

  const reconnectPlayer = useCallback(async () => {
    setState((s) => ({ ...s, sdkError: null, error: null, backgroundNotice: false, playerReady: false }))
    try {
      playerRef.current?.disconnect()
    } catch {
      /* ignore */
    }
    playerRef.current = null
    deviceIdRef.current = null
    if (stateRef.current.product === 'premium' && !stateRef.current.needsReconnect) {
      await initPlayer()
    }
  }, [initPlayer])

  const connect = useCallback(async () => {
    setState((s) => ({ ...s, authError: null, error: null }))
    try {
      await beginSpotifyAuth()
    } catch (err) {
      setState((s) => ({
        ...s,
        authError: err instanceof Error ? err.message : 'Unable to start Spotify sign-in.',
      }))
    }
  }, [])

  const disconnect = useCallback(async () => {
    try {
      playerRef.current?.disconnect()
    } catch {
      /* ignore */
    }
    playerRef.current = null
    deviceIdRef.current = null
    await disconnectSpotifyAuth()
    setState(createState(configured))
  }, [configured])

  const acknowledgeConnected = useCallback(() => {
    setState((s) => ({ ...s, justConnected: false }))
  }, [])

  const clearMessages = useCallback(() => {
    setState((s) => ({ ...s, authError: null, error: null }))
  }, [])

  const search = useCallback(
    async (query: string): Promise<{ tracks: SpotifyTrack[]; playlists: SpotifyPlaylist[] }> => {
      const phrase = query.trim()
      if (phrase.length < 2) return { tracks: [], playlists: [] }
      try {
        const data = await spotifyFetch<SpotifySearchResponse>(
          `/search?q=${encodeURIComponent(phrase)}&type=track,playlist&limit=10`,
        )
        const tracks = (data.tracks?.items ?? [])
          .map(mapApiTrack)
          .filter((t): t is SpotifyTrack => Boolean(t))
        const playlists = (data.playlists?.items ?? [])
          .map(mapApiPlaylist)
          .filter((p): p is SpotifyPlaylist => Boolean(p))
        return { tracks, playlists }
      } catch (err) {
        if (err instanceof SpotifyAuthError) resetForAuthExpiry(err.message)
        throw err
      }
    },
    [resetForAuthExpiry],
  )

  const loadUserPlaylists = useCallback(async (): Promise<SpotifyPlaylist[]> => {
    try {
      const data = await spotifyFetch<SpotifyPlaylistsResponse>('/me/playlists?limit=10')
      return (data.items ?? []).map(mapApiPlaylist).filter((p): p is SpotifyPlaylist => Boolean(p))
    } catch (err) {
      if (err instanceof SpotifyAuthError) resetForAuthExpiry(err.message)
      throw err
    }
  }, [resetForAuthExpiry])

  /* Restore a saved login, or finish the OAuth callback. */
  useEffect(() => {
    if (initializedRef.current) return
    initializedRef.current = true
    if (!configured) {
      setState(createState(false))
      return
    }
    void (async () => {
      const callback = await completeSpotifyAuthCallback()
      if (callback.status === 'connected') {
        await loadProfile(true)
        return
      }
      const callbackError =
        callback.status === 'error'
          ? callback.error
          : callback.status === 'denied'
            ? 'Spotify sign-in was cancelled.'
            : null
      const tokens = await readSpotifyTokens()
      if (!tokens) {
        setState((s) => ({ ...s, status: 'disconnected', authError: callbackError }))
        return
      }
      setState((s) => ({ ...s, status: 'loading', authError: callbackError }))
      await loadProfile(false)
    })()
  }, [configured, loadProfile])

  /* Finish Spotify sign-in when Android/iOS returns through the girma:// callback link. */
  useEffect(() => {
    if (!configured || !isNativeApp()) return
    let disposed = false
    let removeListener: (() => void) | null = null

    const handleCallbackUrl = async (rawUrl: string) => {
      if (!/^girma:\/\/callback/i.test(rawUrl)) return
      try {
        const { Browser } = await import('@capacitor/browser')
        await Browser.close()
      } catch {
        /* browser already closed */
      }
      const callback = await completeSpotifyAuthFromUrl(rawUrl)
      if (callback.status === 'connected') {
        await loadProfile(true)
        return
      }
      const message =
        callback.status === 'error'
          ? callback.error
          : callback.status === 'denied'
            ? 'Spotify sign-in was cancelled.'
            : null
      if (message) setState((s) => ({ ...s, authError: message }))
    }

    void (async () => {
      try {
        const { App } = await import('@capacitor/app')
        const launch = await App.getLaunchUrl()
        if (!disposed && launch?.url) void handleCallbackUrl(launch.url)
        const listener = await App.addListener('appUrlOpen', (event) => {
          void handleCallbackUrl(event.url)
        })
        if (disposed) void listener.remove()
        else removeListener = () => void listener.remove()
      } catch {
        /* native app plugin unavailable */
      }
    })()

    return () => {
      disposed = true
      removeListener?.()
    }
  }, [configured, loadProfile])

  /* Pause Spotify when any devotional audio or video starts playing. */
  useEffect(() => {
    return onDevotionMediaPlay(() => {
      // Ignore the SDK's own hidden audio element when Spotify starts or changes track.
      if (Date.now() - spotifyPlayStartedAtRef.current < 1500) return
      if (stateRef.current.status === 'connected' && !stateRef.current.isPaused) {
        void pauseRef.current()
      }
    })
  }, [])

  /* Keep the active device and external playback in sync while connected. */
  useEffect(() => {
    if (state.status !== 'connected' || !state.profile) return
    let cancelled = false
    let timer: number | null = null
    const poll = async () => {
      try {
        if (document.visibilityState === 'visible') {
          const data = await spotifyFetch<SpotifyPlayerResponse | undefined>('/me/player')
          if (!cancelled && data) {
            setState((s) => {
              const next = { ...s }
              const device = data.device
              if (device?.id) {
                const mapped: SpotifyDevice = {
                  id: device.id,
                  name: device.name || 'Spotify device',
                  type: device.type,
                  isActive: Boolean(device.is_active),
                  volumePercent: device.volume_percent,
                }
                if (mapped.id === s.deviceId || mapped.isActive || !s.activeDevice) next.activeDevice = mapped
              } else if (s.deviceId) {
                next.activeDevice = { id: s.deviceId, name: 'Girma web player', type: 'Computer', isActive: true }
              }
              if (data.item && (!s.playerReady || device?.id !== s.deviceId || data.is_playing === false)) {
                const mappedTrack = mapApiTrack(data.item)
                if (mappedTrack) next.track = mappedTrack
                next.isPaused = !data.is_playing
                if (typeof data.progress_ms === 'number') next.positionMs = data.progress_ms
                next.durationMs = data.item.duration_ms ?? next.durationMs
              }
              return next
            })
          }
        }
      } catch (err) {
        if (err instanceof SpotifyAuthError) resetForAuthExpiry(err.message)
      } finally {
        if (!cancelled) timer = window.setTimeout(poll, 8000)
      }
    }
    void poll()
    return () => {
      cancelled = true
      if (timer) window.clearTimeout(timer)
    }
  }, [state.status, state.profile, resetForAuthExpiry])

  /* Smooth progress while a track is playing. */
  useEffect(() => {
    if (state.status !== 'connected' || state.isPaused || !state.track) return
    const id = window.setInterval(() => {
      setState((s) => {
        if (s.isPaused) return s
        const next = s.positionMs + 1000
        return { ...s, positionMs: s.durationMs > 0 ? Math.min(s.durationMs, next) : next }
      })
    }, 1000)
    return () => window.clearInterval(id)
  }, [state.status, state.isPaused, state.track])

  /* Note when the phone/browser does not allow background playback. */
  useEffect(() => {
    if (typeof document === 'undefined' || isNativeApp()) return
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        wasPlayingBeforeHide.current = !stateRef.current.isPaused && Boolean(stateRef.current.track)
        return
      }
      if (!wasPlayingBeforeHide.current) return
      wasPlayingBeforeHide.current = false
      const check = async () => {
        let localState: SpotifySdkState | null = null
        try {
          localState = (await playerRef.current?.getCurrentState()) ?? null
        } catch {
          localState = null
        }
        if (!localState || localState.paused) {
          setState((s) => ({
            ...s,
            backgroundNotice: true,
            isPaused: localState ? localState.paused : s.isPaused,
          }))
        }
      }
      void check()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  /* Reserve space above the player bar on nav and standalone screens. */
  useEffect(() => {
    if (typeof document === 'undefined') return
    const active = state.status === 'connected' && state.product === 'premium'
    document.body.classList.toggle('spotify-connected', active)
    return () => document.body.classList.remove('spotify-connected')
  }, [state.status, state.product])

  const value: SpotifyContextValue = {
    ...state,
    configured,
    redirectUri: spotifyRedirectUri(),
    connect,
    disconnect,
    reconnectPlayer,
    acknowledgeConnected,
    clearMessages,
    playTrack,
    playPlaylist,
    togglePlay,
    resume,
    pause,
    next,
    previous,
    seek,
    search,
    loadUserPlaylists,
  }

  return <SpotifyContext.Provider value={value}>{children}</SpotifyContext.Provider>
}

export function useSpotify(): SpotifyContextValue {
  const ctx = useContext(SpotifyContext)
  if (!ctx) throw new Error('useSpotify must be used inside SpotifyProvider')
  return ctx
}
