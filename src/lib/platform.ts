/** True when the app is running inside a Capacitor native shell (Android/iOS). */
export function isNativeApp(): boolean {
  if (typeof window === 'undefined') return false
  const capacitor = (
    window as unknown as {
      Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string }
    }
  ).Capacitor
  if (typeof capacitor?.isNativePlatform === 'function') return capacitor.isNativePlatform()
  return typeof capacitor?.getPlatform === 'function' && capacitor.getPlatform() !== 'web'
}

/** Custom-scheme redirect URI registered by the Android host app. */
export const NATIVE_SPOTIFY_REDIRECT_URI = 'girma://callback'
