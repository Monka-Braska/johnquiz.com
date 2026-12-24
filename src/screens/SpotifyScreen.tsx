import { isNativeApp } from '@/lib/platform'
import { useEffect, useState, type FormEvent } from 'react'
import { useApp } from '@/store/AppStore'
import { useSpotify, type SpotifyPlaylist, type SpotifyTrack } from '@/store/SpotifyStore'
import { useLocalMusic } from '@/store/LocalMusicStore'
import { navigate, useRoute } from '@/lib/router'
import { cx } from '@/lib/utils'
import { SPOTIFY_PREMIUM_MESSAGE, SPOTIFY_SCOPES } from '@/services/spotifyAuth'
import { LocalMusicPanel } from '@/components/music/LocalMusicPanel'
import { Icon } from '@/components/ui/Icon'
import { Badge, Button, Card, EmptyState, PageHeader, SegmentedTabs, Spinner, inputClass } from '@/components/ui/primitives'

type MusicSource = 'local' | 'spotify'
type SearchTab = 'tracks' | 'playlists' | 'mine'

const LIMITS_NOTE =
  'Spotify streams the music. Girma does not download, record or re-broadcast Spotify audio. Streaming features are not for commercial use, and playback inside the app needs Spotify Premium.'

function formatTime(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

export function SpotifyScreen() {
  const app = useApp()
  const spotify = useSpotify()
  const local = useLocalMusic()
  const route = useRoute()
  const queryTab = route.query.get('tab')
  const [source, setSource] = useState<MusicSource>(() => {
    if (queryTab === 'spotify') return 'spotify'
    if (queryTab === 'local') return 'local'
    if (local.isPlaying) return 'local'
    if (spotify.status === 'connected' && spotify.product === 'premium') return 'spotify'
    return 'local'
  })

  useEffect(() => {
    if (queryTab === 'local' || queryTab === 'spotify') {
      setSource(queryTab)
    }
  }, [queryTab])

  const changeSource = (next: MusicSource) => {
    setSource(next)
    route.setQuery({ tab: next })
  }

  const [query, setQuery] = useState('')
  const [tab, setTab] = useState<SearchTab>('tracks')
  const [results, setResults] = useState<{ tracks: SpotifyTrack[]; playlists: SpotifyPlaylist[] } | null>(null)
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)
  const [myPlaylists, setMyPlaylists] = useState<SpotifyPlaylist[] | null>(null)
  const [loadingMine, setLoadingMine] = useState(false)
  const [mineError, setMineError] = useState<string | null>(null)
  const [seeking, setSeeking] = useState<number | null>(null)

  const { loadUserPlaylists } = spotify
  const premiumConnected = spotify.status === 'connected' && spotify.product === 'premium'

  useEffect(() => {
    if (tab !== 'mine' || !premiumConnected || myPlaylists !== null || loadingMine) return
    setLoadingMine(true)
    setMineError(null)
    loadUserPlaylists()
      .then((list) => setMyPlaylists(list))
      .catch((err: unknown) => setMineError(err instanceof Error ? err.message : 'Could not load your playlists.'))
      .finally(() => setLoadingMine(false))
  }, [tab, premiumConnected, myPlaylists, loadingMine, loadUserPlaylists])

  const reloadMine = () => {
    setMyPlaylists(null)
    setLoadingMine(false)
    setMineError(null)
  }

  const submitSearch = async (event?: FormEvent) => {
    event?.preventDefault()
    const text = query.trim()
    if (text.length < 2) return
    if (tab === 'mine') setTab('tracks')
    setSearching(true)
    setSearchError(null)
    try {
      const res = await spotify.search(text)
      setResults(res)
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Spotify search failed. Please try again.')
    } finally {
      setSearching(false)
    }
  }

  const disconnect = async () => {
    await spotify.disconnect()
    app.pushToast({ message: 'Spotify disconnected. Tokens were removed from this device.', tone: 'default', icon: 'music' })
  }

  const playDisabled = !spotify.playerReady && !spotify.activeDevice

  return (
    <div className="min-h-dvh bg-bg pb-spotify-safe">
      <PageHeader
        title="Music"
        subtitle="Play local songs or Spotify while you do devotions"
        onBack={() => navigate(-1)}
      />

      <main className="mx-auto w-full max-w-[520px] space-y-4 px-5 pt-3">
        <SegmentedTabs<MusicSource>
          value={source}
          onChange={changeSource}
          options={[
            { value: 'local', label: 'Local music', icon: 'headphone' },
            { value: 'spotify', label: 'Spotify', icon: 'music' },
          ]}
        />

        {source === 'local' && <LocalMusicPanel />}

        {source === 'spotify' && spotify.status === 'loading' && (
          <Card className="flex flex-col items-center gap-3 p-8 text-center">
            <Spinner className="h-6 w-6 animate-spin text-forest dark:text-sage" />
            <p className="text-sm text-muted">Restoring your Spotify session…</p>
          </Card>
        )}

        {source === 'spotify' && spotify.status !== 'loading' && !spotify.configured && (
          <>
            <Card className="p-5">
              <div className="flex items-start gap-3.5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sage-soft text-forest dark:text-ink">
                  <Icon name="music" className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-[20px] font-medium leading-tight text-ink">Add your Spotify Client ID</p>
                  <p className="mt-1 text-[13px] leading-relaxed text-muted">
                    Spotify is not set up in this build yet. Create a Spotify Developer app, then add these values to your local env file and restart the app. Never put the Client Secret in the app.
                  </p>
                </div>
              </div>
              <ol className="mt-4 list-decimal space-y-2 border-t border-line pt-4 pl-5 text-[13px] leading-relaxed text-ink2">
                <li>
                  Open the Spotify Developer Dashboard (developer.spotify.com/dashboard) and create an app.
                </li>
                <li>
                  Add this redirect URL: <code className="rounded bg-surface2 px-1.5 py-0.5 text-[11.5px] text-ink2">{spotify.redirectUri}</code>
                  {' '}Spotify requires HTTPS for deployed apps. Local dev uses the loopback IP, not <code className="rounded bg-surface2 px-1.5 py-0.5 text-[11.5px] text-ink2">localhost</code>.
                </li>
                <li>
                  Set <code className="rounded bg-surface2 px-1.5 py-0.5 text-[11.5px] text-ink2">VITE_SPOTIFY_CLIENT_ID</code> in <code className="rounded bg-surface2 px-1.5 py-0.5 text-[11.5px] text-ink2">.env.local</code> (or in Vercel project settings for the deployed app). Leave{' '}
                  <code className="rounded bg-surface2 px-1.5 py-0.5 text-[11.5px] text-ink2">VITE_SPOTIFY_REDIRECT_URI</code> empty to use the current page address.
                </li>
                <li>Restart the dev server or redeploy. Sign-in uses Authorization Code with PKCE, so no Client Secret is needed.</li>
              </ol>
              <div className="mt-4 border-t border-line pt-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">Permissions requested</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {SPOTIFY_SCOPES.map((scope) => (
                    <span key={scope} className="rounded-full bg-surface2 px-2.5 py-1 text-[10.5px] font-medium text-muted">
                      {scope}
                    </span>
                  ))}
                </div>
              </div>
            </Card>
            <p className="px-1 text-center text-[11.5px] leading-relaxed text-faint">{LIMITS_NOTE}</p>
          </>
        )}

        {source === 'spotify' && spotify.status === 'disconnected' && spotify.configured && (
          <>
            <Card className="p-5">
              <div className="flex items-start gap-3.5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-forest text-forest-ink">
                  <Icon name="music" className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-[21px] font-medium leading-tight text-ink">Connect Spotify</p>
                  <p className="mt-1 text-[13px] leading-relaxed text-muted">
                    Spotify opens its sign-in page and returns to Girma. Your login is kept on this device, and the app refreshes it automatically.
                  </p>
                </div>
              </div>

              {(spotify.authError || spotify.needsReconnect) && (
                <div role="alert" className="mt-4 flex items-start gap-2 rounded-2xl bg-rose-soft px-4 py-3 text-[13px] leading-relaxed text-rose">
                  <Icon name="alert-circle" className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{spotify.authError || 'Your Spotify session expired. Tap Connect Spotify to sign in again.'}</span>
                </div>
              )}

              <div className="mt-4 rounded-2xl bg-gold-soft/70 px-4 py-3 text-[13px] leading-relaxed text-ink">
                {SPOTIFY_PREMIUM_MESSAGE}
              </div>

              <div className="mt-4">
                <Button size="lg" fullWidth icon="music" onClick={() => void spotify.connect()}>
                  Connect Spotify
                </Button>
              </div>

              <p className="mt-3 text-[11.5px] leading-relaxed text-faint">
                Redirect URL for the Spotify dashboard: <code className="rounded bg-surface2 px-1.5 py-0.5 text-[11px] text-ink2">{spotify.redirectUri}</code>
              </p>
            </Card>
            <p className="px-1 text-center text-[11.5px] leading-relaxed text-faint">{LIMITS_NOTE}</p>
          </>
        )}

        {source === 'spotify' && spotify.status === 'connected' && spotify.profile && (
          <>
            {/* Account */}
            <Card className="p-4">
              <div className="flex items-center gap-3">
                {spotify.profile.imageUrl ? (
                  <img src={spotify.profile.imageUrl} alt="" className="h-12 w-12 shrink-0 rounded-full object-cover" />
                ) : (
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-forest text-forest-ink">
                    <Icon name="user" className="h-5 w-5" />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-semibold text-ink">{spotify.profile.displayName}</p>
                  <p className="truncate text-[12px] text-muted">{spotify.profile.email || 'Connected to Spotify'}</p>
                </div>
                <Badge tone={spotify.product === 'premium' ? 'sage' : 'gold'}>
                  {spotify.product === 'premium' ? 'Premium' : 'Free'}
                </Badge>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                <p className="text-[11.5px] leading-relaxed text-faint">Signed in with Spotify. Tokens stay on this device.</p>
                <Button size="sm" variant="secondary" icon="log-out" onClick={() => void disconnect()}>
                  Disconnect Spotify
                </Button>
              </div>
            </Card>

            {spotify.product !== 'premium' ? (
              <Card className="p-5">
                <div className="flex items-start gap-3.5">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gold-soft text-gold">
                    <Icon name="music" className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] font-semibold leading-relaxed text-ink">{SPOTIFY_PREMIUM_MESSAGE}</p>
                    <p className="mt-2 text-[13px] leading-relaxed text-muted">
                      Your Bible reading, devotionals, plans, quizzes and notes keep working as usual. You can disconnect or connect a Premium account at any time.
                    </p>
                  </div>
                </div>
              </Card>
            ) : (
              <>
                {/* Player */}
                <Card className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-faint">Now playing</p>
                      <p className="mt-0.5 text-[12px] text-muted">
                        Active device: <span className="font-semibold text-ink2">{spotify.activeDevice?.name ?? (isNativeApp() ? 'Your Spotify device' : 'Girma web player')}</span>
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      icon="rotate"
                      onClick={() => void spotify.reconnectPlayer()}
                    >
                      Reconnect
                    </Button>
                  </div>

                  <div className="mt-4 flex items-center gap-3.5">
                    {spotify.track?.imageUrl ? (
                      <img src={spotify.track.imageUrl} alt="" className="h-16 w-16 shrink-0 rounded-2xl object-cover shadow-card" />
                    ) : (
                      <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-surface2 text-faint">
                        <Icon name="music" className="h-7 w-7" />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-[19px] font-medium leading-tight text-ink">
                        {spotify.track ? spotify.track.name : spotify.playerReady ? 'Ready to play' : 'Connecting player…'}
                      </p>
                      <p className="mt-0.5 truncate text-[13px] text-muted">
                        {spotify.track ? spotify.track.artists : searchHint(spotify.playerReady)}
                      </p>
                      {!spotify.playerReady && !spotify.sdkError && (
                        <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] text-faint">
                          <Spinner className="h-3 w-3 animate-spin" /> Starting the in-app player
                        </p>
                      )}
                    </div>
                  </div>

                  {spotify.backgroundNotice && (
                    <div role="status" className="mt-3 flex items-start gap-2.5 rounded-2xl border border-clay/25 bg-clay-soft px-4 py-3 text-[13px] leading-relaxed text-ink">
                      <Icon name="alert-circle" className="mt-0.5 h-4 w-4 shrink-0 text-clay" />
                      <div className="min-w-0 flex-1">
                        <p>This device stopped music in the background. Tap Reconnect to keep playing.</p>
                        <Button size="sm" variant="secondary" icon="rotate" className="mt-2" onClick={() => void spotify.reconnectPlayer()}>
                          Reconnect player
                        </Button>
                      </div>
                    </div>
                  )}

                  {spotify.sdkError && (
                    <div role="alert" className="mt-3 flex items-start gap-2 rounded-2xl bg-rose-soft px-4 py-3 text-[13px] leading-relaxed text-rose">
                      <Icon name="alert-circle" className="mt-0.5 h-4 w-4 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p>{spotify.sdkError}</p>
                        {spotify.sdkError !== SPOTIFY_PREMIUM_MESSAGE && (
                          <Button size="sm" variant="secondary" icon="rotate" className="mt-2" onClick={() => void spotify.reconnectPlayer()}>
                            Reconnect player
                          </Button>
                        )}
                      </div>
                    </div>
                  )}

                  {spotify.error && (
                    <div role="alert" className="mt-3 flex items-start gap-2 rounded-2xl bg-rose-soft px-4 py-3 text-[13px] leading-relaxed text-rose">
                      <Icon name="alert-circle" className="mt-0.5 h-4 w-4 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p>{spotify.error}</p>
                        {/sign-in expired|Reconnect Spotify/i.test(spotify.error) && (
                          <Button size="sm" variant="secondary" icon="log-in" className="mt-2" onClick={() => void spotify.connect()}>
                            Connect Spotify again
                          </Button>
                        )}
                      </div>
                    </div>
                  )}

                  {spotify.track && (
                    <div className="mt-4">
                      <input
                        type="range"
                        min={0}
                        max={Math.max(1000, spotify.durationMs)}
                        value={Math.min(spotify.durationMs || 0, seeking ?? spotify.positionMs)}
                        onChange={(e) => setSeeking(Number(e.target.value))}
                        onPointerUp={() => {
                          if (seeking !== null) {
                            void spotify.seek(seeking)
                            setSeeking(null)
                          }
                        }}
                        onTouchEnd={() => {
                          if (seeking !== null) {
                            void spotify.seek(seeking)
                            setSeeking(null)
                          }
                        }}
                        onKeyUp={() => {
                          if (seeking !== null) {
                            void spotify.seek(seeking)
                            setSeeking(null)
                          }
                        }}
                        onBlur={() => {
                          if (seeking !== null) {
                            void spotify.seek(seeking)
                            setSeeking(null)
                          }
                        }}
                        aria-label="Seek track position"
                        className="w-full"
                      />
                      <div className="mt-1 flex justify-between text-[11px] font-medium text-faint">
                        <span>{formatTime(seeking ?? spotify.positionMs)}</span>
                        <span>{formatTime(spotify.durationMs)}</span>
                      </div>
                    </div>
                  )}

                  <div className="mt-3 flex items-center justify-center gap-4">
                    <button
                      type="button"
                      onClick={() => void spotify.previous()}
                      disabled={playDisabled}
                      className="tap inline-flex h-11 w-11 items-center justify-center rounded-full bg-surface2 text-ink2 hover:bg-surface3 disabled:opacity-40"
                      aria-label="Previous track"
                    >
                      <Icon name="skip-back" className="h-5 w-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void spotify.togglePlay()}
                      disabled={playDisabled}
                      className="tap inline-flex h-14 w-14 items-center justify-center rounded-full bg-forest text-forest-ink shadow-float disabled:opacity-40"
                      aria-label={spotify.isPaused ? 'Play' : 'Pause'}
                    >
                      {spotify.isPaused ? <Icon name="play" className="h-6 w-6" filled /> : <Icon name="pause" className="h-6 w-6" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => void spotify.next()}
                      disabled={playDisabled}
                      className="tap inline-flex h-11 w-11 items-center justify-center rounded-full bg-surface2 text-ink2 hover:bg-surface3 disabled:opacity-40"
                      aria-label="Next track"
                    >
                      <Icon name="skip-forward" className="h-5 w-5" />
                    </button>
                  </div>
                </Card>

                {/* Search */}
                <Card className="p-4">
                  <p className="font-display text-[19px] font-medium leading-tight text-ink">Find music</p>
                  <p className="mt-0.5 text-[12.5px] text-muted">Search Spotify tracks and playlists, or choose one of your own playlists.</p>
                  <form onSubmit={(e) => void submitSearch(e)} className="mt-3 flex gap-2">
                    <input
                      type="search"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Search songs or playlists…"
                      aria-label="Search Spotify"
                      className={cx(inputClass, 'min-w-0 flex-1')}
                    />
                    <Button type="submit" icon="search" loading={searching} disabled={query.trim().length < 2}>
                      Search
                    </Button>
                  </form>

                  <div className="mt-3">
                    <SegmentedTabs<SearchTab>
                      size="sm"
                      value={tab}
                      onChange={setTab}
                      options={[
                        { value: 'tracks', label: 'Tracks', icon: 'music' },
                        { value: 'playlists', label: 'Playlists', icon: 'folder' },
                        { value: 'mine', label: 'Your playlists', icon: 'heart' },
                      ]}
                    />
                  </div>

                  {searchError && (
                    <div role="alert" className="mt-3 rounded-2xl bg-rose-soft px-4 py-3 text-[13px] leading-relaxed text-rose">
                      {searchError}
                    </div>
                  )}

                  {tab === 'tracks' && (
                    <div className="mt-3 space-y-2">
                      {searching && (
                        <div className="flex items-center gap-2 py-3 text-sm text-muted">
                          <Spinner className="h-4 w-4 animate-spin" /> Searching Spotify…
                        </div>
                      )}
                      {!searching && results && results.tracks.length === 0 && (
                        <SearchEmpty text="No tracks found. Try another song or artist." />
                      )}
                      {!searching &&
                        results?.tracks.map((track) => (
                          <ResultRow
                            key={track.id}
                            imageUrl={track.imageUrl}
                            title={track.name}
                            subtitle={track.artists}
                            icon="play"
                            onOpen={() => void spotify.playTrack(track)}
                          />
                        ))}
                      {!searching && !results && (
                        <p className="py-2 text-[12.5px] text-faint">Search for a song, hymn, or worship artist to start playing.</p>
                      )}
                    </div>
                  )}

                  {tab === 'playlists' && (
                    <div className="mt-3 space-y-2">
                      {searching && (
                        <div className="flex items-center gap-2 py-3 text-sm text-muted">
                          <Spinner className="h-4 w-4 animate-spin" /> Searching Spotify…
                        </div>
                      )}
                      {!searching && results && results.playlists.length === 0 && (
                        <SearchEmpty text="No playlists found. Try another title." />
                      )}
                      {!searching &&
                        results?.playlists.map((playlist) => (
                          <ResultRow
                            key={playlist.id}
                            imageUrl={playlist.imageUrl}
                            title={playlist.name}
                            subtitle={[playlist.owner, playlist.trackCount ? `${playlist.trackCount} tracks` : null].filter(Boolean).join(' · ') || 'Playlist'}
                            icon="play"
                            onOpen={() => void spotify.playPlaylist(playlist)}
                          />
                        ))}
                      {!searching && !results && (
                        <p className="py-2 text-[12.5px] text-faint">Search for a playlist, or open Your playlists.</p>
                      )}
                    </div>
                  )}

                  {tab === 'mine' && (
                    <div className="mt-3 space-y-2">
                      {loadingMine && (
                        <div className="flex items-center gap-2 py-3 text-sm text-muted">
                          <Spinner className="h-4 w-4 animate-spin" /> Loading your playlists…
                        </div>
                      )}
                      {mineError && (
                        <div role="alert" className="flex items-start justify-between gap-2 rounded-2xl bg-rose-soft px-4 py-3 text-[13px] text-rose">
                          <span>{mineError}</span>
                          <button type="button" onClick={reloadMine} className="shrink-0 font-semibold underline">
                            Retry
                          </button>
                        </div>
                      )}
                      {!loadingMine && !mineError && myPlaylists && myPlaylists.length === 0 && (
                        <SearchEmpty text="You do not have any Spotify playlists yet." />
                      )}
                      {!loadingMine &&
                        myPlaylists?.map((playlist) => (
                          <ResultRow
                            key={playlist.id}
                            imageUrl={playlist.imageUrl}
                            title={playlist.name}
                            subtitle={[playlist.owner, playlist.trackCount ? `${playlist.trackCount} tracks` : null].filter(Boolean).join(' · ') || 'Your playlist'}
                            icon="play"
                            onOpen={() => void spotify.playPlaylist(playlist)}
                          />
                        ))}
                    </div>
                  )}
                </Card>
              </>
            )}

            <p className="px-1 text-center text-[11.5px] leading-relaxed text-faint">{LIMITS_NOTE}</p>
          </>
        )}
      </main>
    </div>
  )
}

function searchHint(playerReady: boolean): string {
  return playerReady ? 'Search for a track or playlist below' : 'Starting Spotify in the app…'
}

function SearchEmpty({ text }: { text: string }) {
  return (
    <EmptyState
      icon="search"
      title="Nothing found"
      message={text}
    />
  )
}

function ResultRow({
  imageUrl,
  title,
  subtitle,
  icon,
  onOpen,
}: {
  imageUrl?: string
  title: string
  subtitle: string
  icon: 'play' | 'folder'
  onOpen: () => void
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="tap flex w-full items-center gap-3 rounded-2xl border border-line bg-surface px-3 py-2.5 text-left transition-colors hover:bg-surface2"
    >
      {imageUrl ? (
        <img src={imageUrl} alt="" className="h-11 w-11 shrink-0 rounded-xl object-cover" />
      ) : (
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface2 text-ink2">
          <Icon name={icon} className="h-5 w-5" />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-semibold leading-snug text-ink">{title}</span>
        <span className="block truncate text-[11.5px] text-muted">{subtitle}</span>
      </span>
      <Icon name="play" className="h-4 w-4 shrink-0 text-forest dark:text-sage" filled />
    </button>
  )
}
