import { isNativeApp } from '@/lib/platform'

/* Spotify Authorization Code with PKCE.
 * No Client Secret is used in the app. Tokens are kept in the native secure
 * storage bridge when one is present (Capacitor SecureStorage), with a
 * localStorage fallback for the web build so sign-in survives restarts.
 * Tokens and keys are never logged.
 */

export interface SpotifyTokens {
  accessToken: string
  refreshToken: string
  expiresAt: number
  scope?: string
}

export const SPOTIFY_CLIENT_ID = (import.meta.env.VITE_SPOTIFY_CLIENT_ID ?? '').trim()

export const SPOTIFY_SCOPES = [
  'streaming',
  'user-read-playback-state',
  'user-modify-playback-state',
  'user-read-email',
  'user-read-private',
  'playlist-read-private',
] as const

export const SPOTIFY_PREMIUM_MESSAGE = 'Music playback needs Spotify Premium. You can still use the app without music.'

export function isSpotifyConfigured(): boolean {
  return SPOTIFY_CLIENT_ID.length > 0
}

/**
 * Spotify rejects non-loopback HTTP redirect URIs ("redirect URI is not secure")
 * and rejects the `localhost` hostname. Keep HTTPS and custom mobile schemes,
 * convert localhost to the loopback IP, and ignore insecure HTTP overrides so
 * the app falls back to the current HTTPS page address.
 */
function safeRedirectUri(raw: string): string {
  if (!raw) return ''
  try {
    const url = new URL(raw)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return raw
    if (url.protocol === 'https:') return url.toString()
    if (url.hostname === 'localhost') {
      url.hostname = '127.0.0.1'
      return url.toString()
    }
    if (url.hostname === '127.0.0.1' || url.hostname === '[::1]' || url.hostname === '::1') {
      return url.toString()
    }
    return ''
  } catch {
    return ''
  }
}

export function spotifyRedirectUri(): string {
  const configured = (import.meta.env.VITE_SPOTIFY_REDIRECT_URI ?? '').trim()
  const safeConfigured = safeRedirectUri(configured)
  if (safeConfigured) return safeConfigured
  if (typeof window === 'undefined') return ''
  return safeRedirectUri(`${window.location.origin}${window.location.pathname}`)
}

export class SpotifyAuthError extends Error {
  readonly needsReconnect = true
  constructor(message: string) {
    super(message)
    this.name = 'SpotifyAuthError'
  }
}

export class SpotifyApiError extends Error {
  readonly status: number
  readonly reason?: string
  constructor(message: string, status: number, reason?: string) {
    super(message)
    this.name = 'SpotifyApiError'
    this.status = status
    this.reason = reason
  }
}

/* ------------------------------------------------------------------ */
/* Secure token storage                                                */
/* ------------------------------------------------------------------ */

const TOKEN_KEY = 'girma:spotify:tokens'
const PENDING_KEY = 'girma:spotify:pkce'
const memoryStore = new Map<string, string>()

interface SecureStorageBridge {
  get?: (options: { key: string }) => Promise<{ value?: string | null }>
  set?: (options: { key: string; value: string }) => Promise<void>
  remove?: (options: { key: string }) => Promise<void>
}

async function secureBridge(): Promise<SecureStorageBridge | null> {
  if (typeof window === 'undefined') return null
  const capacitor = (window as unknown as { Capacitor?: { Plugins?: Record<string, unknown> } }).Capacitor
  const plugin = capacitor?.Plugins?.SecureStorage as SecureStorageBridge | undefined
  if (plugin && typeof plugin.get === 'function' && typeof plugin.set === 'function' && typeof plugin.remove === 'function') {
    return plugin
  }
  // Native builds use the Android Keystore / iOS Keychain backed plugin.
  if (isNativeApp()) {
    try {
      const { SecureStoragePlugin } = await import('capacitor-secure-storage-plugin')
      if (SecureStoragePlugin) {
        return {
          get: async (options) => {
            try {
              const result = await SecureStoragePlugin.get(options)
              return { value: result?.value ?? null }
            } catch {
              return { value: null }
            }
          },
          set: async (options) => {
            await SecureStoragePlugin.set(options)
          },
          remove: async (options) => {
            await SecureStoragePlugin.remove(options)
          },
        }
      }
    } catch {
      /* fall back to browser storage when the native plugin is unavailable */
    }
  }
  return null
}

async function storageGet(key: string): Promise<string | null> {
  try {
    const bridge = await secureBridge()
    if (bridge?.get) {
      const result = await bridge.get({ key })
      return result?.value ?? null
    }
    if (typeof localStorage !== 'undefined') return localStorage.getItem(key)
    return memoryStore.get(key) ?? null
  } catch {
    return null
  }
}

async function storageSet(key: string, value: string): Promise<void> {
  try {
    const bridge = await secureBridge()
    if (bridge?.set) {
      await bridge.set({ key, value })
      return
    }
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, value)
    else memoryStore.set(key, value)
  } catch {
    memoryStore.set(key, value)
  }
}

async function storageRemove(key: string): Promise<void> {
  try {
    const bridge = await secureBridge()
    if (bridge?.remove) {
      await bridge.remove({ key })
      return
    }
    if (typeof localStorage !== 'undefined') localStorage.removeItem(key)
    else memoryStore.delete(key)
  } catch {
    memoryStore.delete(key)
  }
}

export async function readSpotifyTokens(): Promise<SpotifyTokens | null> {
  const raw = await storageGet(TOKEN_KEY)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Partial<SpotifyTokens>
    if (!parsed.accessToken || !parsed.refreshToken || typeof parsed.expiresAt !== 'number') return null
    return {
      accessToken: parsed.accessToken,
      refreshToken: parsed.refreshToken,
      expiresAt: parsed.expiresAt,
      scope: parsed.scope,
    }
  } catch {
    return null
  }
}

export async function writeSpotifyTokens(tokens: SpotifyTokens): Promise<void> {
  await storageSet(TOKEN_KEY, JSON.stringify(tokens))
}

export async function clearSpotifyTokens(): Promise<void> {
  await storageRemove(TOKEN_KEY)
}

/* ------------------------------------------------------------------ */
/* PKCE helpers                                                        */
/* ------------------------------------------------------------------ */

function base64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function randomString(length = 64): string {
  const bytes = new Uint8Array(length)
  crypto.getRandomValues(bytes)
  return base64Url(bytes)
}

async function sha256Challenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  return base64Url(new Uint8Array(digest))
}

interface PendingAuth {
  verifier: string
  state: string
  redirectUri: string
  createdAt: number
}

function storePending(pending: PendingAuth): void {
  const raw = JSON.stringify(pending)
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(PENDING_KEY, raw)
    else memoryStore.set(PENDING_KEY, raw)
  } catch {
    memoryStore.set(PENDING_KEY, raw)
  }
}

function takePending(): PendingAuth | null {
  try {
    let raw: string | null = null
    if (typeof sessionStorage !== 'undefined') {
      raw = sessionStorage.getItem(PENDING_KEY)
      sessionStorage.removeItem(PENDING_KEY)
    } else {
      raw = memoryStore.get(PENDING_KEY) ?? null
      memoryStore.delete(PENDING_KEY)
    }
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<PendingAuth>
    if (!parsed.verifier || !parsed.state || !parsed.redirectUri) return null
    return {
      verifier: parsed.verifier,
      state: parsed.state,
      redirectUri: parsed.redirectUri,
      createdAt: typeof parsed.createdAt === 'number' ? parsed.createdAt : 0,
    }
  } catch {
    return null
  }
}

/* ------------------------------------------------------------------ */
/* OAuth flow                                                          */
/* ------------------------------------------------------------------ */

export async function beginSpotifyAuth(): Promise<void> {
  if (!SPOTIFY_CLIENT_ID) {
    throw new Error('Spotify is not configured. Add VITE_SPOTIFY_CLIENT_ID to your environment.')
  }
  if (typeof window === 'undefined') return
  const redirectUri = spotifyRedirectUri()
  if (!redirectUri) {
    throw new Error('Spotify needs a secure HTTPS redirect URL. Open Girma over HTTPS (or http://127.0.0.1 for local dev) and try again.')
  }

  const verifier = randomString(64)
  const state = randomString(24)
  const challenge = await sha256Challenge(verifier)
  storePending({ verifier, state, redirectUri, createdAt: Date.now() })

  const params = new URLSearchParams({
    response_type: 'code',
    client_id: SPOTIFY_CLIENT_ID,
    scope: SPOTIFY_SCOPES.join(' '),
    redirect_uri: redirectUri,
    state,
    code_challenge_method: 'S256',
    code_challenge: challenge,
  })
  const authUrl = `https://accounts.spotify.com/authorize?${params.toString()}`
  if (isNativeApp()) {
    try {
      // Open the system browser (Custom Tabs); embedded WebViews are blocked by Spotify/Google sign-in.
      const { Browser } = await import('@capacitor/browser')
      await Browser.open({ url: authUrl })
      return
    } catch {
      /* fall back to in-WebView navigation */
    }
  }
  window.location.assign(authUrl)
}

async function requestToken(body: Record<string, string>): Promise<SpotifyTokens> {
  const response = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(body).toString(),
  })
  if (!response.ok) {
    let detail = ''
    try {
      const data = (await response.json()) as { error?: string; error_description?: string }
      detail = data.error_description || data.error || ''
    } catch {
      /* ignore body parse failure */
    }
    if (response.status === 400 || response.status === 401) {
      throw new Error(detail || 'Spotify sign-in expired. Tap Connect Spotify to sign in again.')
    }
    throw new Error(detail || `Spotify sign-in failed (${response.status}).`)
  }
  const data = (await response.json()) as {
    access_token: string
    refresh_token?: string
    expires_in: number
    scope?: string
  }
  const existing = await readSpotifyTokens()
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token ?? existing?.refreshToken ?? '',
    expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000,
    scope: data.scope ?? existing?.scope,
  }
}

export type SpotifyCallbackResult =
  | { status: 'none' }
  | { status: 'connected'; tokens: SpotifyTokens }
  | { status: 'denied' }
  | { status: 'error'; error: string }

async function processSpotifyCallback(url: URL): Promise<SpotifyCallbackResult> {
  const code = url.searchParams.get('code')
  const error = url.searchParams.get('error')
  const state = url.searchParams.get('state')
  if (!code && !error) return { status: 'none' }

  if (error) {
    return error === 'access_denied'
      ? { status: 'denied' }
      : { status: 'error', error: `Spotify sign-in failed: ${error}` }
  }
  const pending = takePending()
  if (!pending || !state || pending.state !== state) {
    return { status: 'error', error: 'Spotify sign-in could not be verified. Please try again.' }
  }
  if (Date.now() - (pending.createdAt || Date.now()) > 10 * 60 * 1000) {
    return { status: 'error', error: 'Spotify sign-in timed out. Please try again.' }
  }
  if (!SPOTIFY_CLIENT_ID) {
    return { status: 'error', error: 'Spotify is not configured in this build.' }
  }
  try {
    const tokens = await requestToken({
      grant_type: 'authorization_code',
      code: code ?? '',
      redirect_uri: pending.redirectUri,
      client_id: SPOTIFY_CLIENT_ID,
      code_verifier: pending.verifier,
    })
    await writeSpotifyTokens(tokens)
    return { status: 'connected', tokens }
  } catch (err) {
    return { status: 'error', error: err instanceof Error ? err.message : 'Spotify sign-in failed.' }
  }
}

export async function completeSpotifyAuthCallback(): Promise<SpotifyCallbackResult> {
  if (typeof window === 'undefined') return { status: 'none' }
  // Native builds receive the callback through the girma:// deep link listener.
  if (isNativeApp()) return { status: 'none' }
  const url = new URL(window.location.href)
  const code = url.searchParams.get('code')
  const error = url.searchParams.get('error')
  if (!code && !error) return { status: 'none' }

  // Clean the callback parameters from the address bar before any request.
  const cleaned = new URL(url.toString())
  cleaned.searchParams.delete('code')
  cleaned.searchParams.delete('state')
  cleaned.searchParams.delete('error')
  window.history.replaceState(null, '', `${cleaned.pathname}${cleaned.search}${cleaned.hash}`)
  return processSpotifyCallback(url)
}

export async function completeSpotifyAuthFromUrl(rawUrl: string): Promise<SpotifyCallbackResult> {
  try {
    return await processSpotifyCallback(new URL(rawUrl))
  } catch {
    return { status: 'error', error: 'Spotify sign-in could not be verified. Please try again.' }
  }
}

let refreshPromise: Promise<SpotifyTokens> | null = null

export async function getValidSpotifyToken(): Promise<string> {
  const tokens = await readSpotifyTokens()
  if (!tokens) throw new SpotifyAuthError('Connect Spotify to play music.')
  if (tokens.expiresAt - Date.now() > 60_000) return tokens.accessToken
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        if (!tokens.refreshToken) throw new Error('Missing refresh token')
        const next = await requestToken({
          grant_type: 'refresh_token',
          refresh_token: tokens.refreshToken,
          client_id: SPOTIFY_CLIENT_ID,
        })
        await writeSpotifyTokens(next)
        return next
      } catch {
        await clearSpotifyTokens()
        throw new SpotifyAuthError('Spotify sign-in expired. Tap Connect Spotify to sign in again.')
      } finally {
        refreshPromise = null
      }
    })()
  }
  const next = await refreshPromise
  return next.accessToken
}

export async function disconnectSpotifyAuth(): Promise<void> {
  await clearSpotifyTokens()
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(PENDING_KEY)
  } catch {
    /* ignore */
  }
  memoryStore.delete(PENDING_KEY)
}

export async function spotifyFetch<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
  let attempt = 0
  for (;;) {
    const token = await getValidSpotifyToken()
    const headers = new Headers(init.headers)
    headers.set('Authorization', `Bearer ${token}`)
    if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
    const response = await fetch(`https://api.spotify.com/v1${path}`, { ...init, headers })
    if (response.status === 401 && attempt === 0) {
      attempt += 1
      const tokens = await readSpotifyTokens()
      if (tokens) await writeSpotifyTokens({ ...tokens, expiresAt: 0 })
      continue
    }
    if (response.status === 204) return undefined as T
    if (!response.ok) {
      let message = `Spotify request failed (${response.status}).`
      let reason: string | undefined
      try {
        const text = await response.text()
        if (text) {
          try {
            const data = JSON.parse(text) as
              | string
              | { error?: { message?: string; reason?: string } | string; message?: string }
            if (typeof data === 'string') message = data
            else if (typeof data?.error === 'string') message = data.error
            else {
              if (data?.error?.message) message = data.error.message
              reason = data?.error?.reason
              if (message.startsWith('Spotify request failed') && data?.message) message = data.message
            }
          } catch {
            // Spotify sometimes returns a plain-text error body (not JSON),
            // e.g. "Active premium subscription required for the owner of the app...".
            message = text
          }
        }
      } catch {
        /* ignore body read failure */
      }
      if (response.status === 401) {
        await clearSpotifyTokens()
        throw new SpotifyAuthError('Spotify sign-in expired. Tap Connect Spotify to sign in again.')
      }
      throw new SpotifyApiError(message, response.status, reason)
    }
    return (await response.json()) as T
  }
}
