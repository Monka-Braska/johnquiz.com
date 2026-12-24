export {}

declare global {
  interface SpotifySdkArtist {
    name: string
  }

  interface SpotifySdkImage {
    url: string
    width?: number
    height?: number
  }

  interface SpotifySdkTrack {
    id?: string
    name: string
    uri: string
    artists: SpotifySdkArtist[]
    album: {
      name: string
      uri?: string
      images: SpotifySdkImage[]
    }
    duration_ms?: number
  }

  interface SpotifySdkState {
    paused: boolean
    position: number
    duration: number
    track_window: {
      current_track: SpotifySdkTrack
      next_tracks?: SpotifySdkTrack[]
      previous_tracks?: SpotifySdkTrack[]
    }
  }

  interface SpotifySdkPlayer {
    connect(): Promise<boolean>
    disconnect(): void
    addListener(event: string, callback: (payload: any) => void): boolean
    removeListener(event: string, callback?: (payload: any) => void): boolean
    getCurrentState(): Promise<SpotifySdkState | null>
    setName(name: string): Promise<void>
    getVolume(): Promise<number>
    setVolume(volume: number): Promise<void>
    pause(): Promise<void>
    resume(): Promise<void>
    togglePlay(): Promise<void>
    seek(positionMs: number): Promise<void>
    previousTrack(): Promise<void>
    nextTrack(): Promise<void>
  }

  interface SpotifySdkGlobal {
    Player: new (options: {
      name: string
      getOAuthToken: (callback: (token: string) => void) => void
      volume?: number
    }) => SpotifySdkPlayer
  }

  interface Window {
    Spotify?: SpotifySdkGlobal
    onSpotifyWebPlaybackSDKReady?: () => void
  }
}
