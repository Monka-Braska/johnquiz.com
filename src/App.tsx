import { useEffect, type ReactNode } from 'react'
import { AppProvider, useApp } from '@/store/AppStore'
import { SpotifyProvider, useSpotify } from '@/store/SpotifyStore'
import { LocalMusicProvider, useLocalMusic } from '@/store/LocalMusicStore'
import { SpotifyPlayerBar } from '@/components/spotify/SpotifyPlayerBar'
import { navigate, useRoute } from '@/lib/router'
import { BottomNav } from '@/components/layout/BottomNav'
import { ToastHost } from '@/components/layout/ToastHost'
import { Icon } from '@/components/ui/Icon'
import { Button, Spinner } from '@/components/ui/primitives'
import { AuthScreen } from '@/screens/AuthScreen'
import { HomeScreen } from '@/screens/HomeScreen'
import { DevotionalScreen } from '@/screens/DevotionalScreen'
import { QuietTimeScreen } from '@/screens/QuietTimeScreen'
import { BibleScreen } from '@/screens/BibleScreen'
import { BibleReaderScreen } from '@/screens/BibleReaderScreen'
import { BibleSearchScreen } from '@/screens/BibleSearchScreen'
import { PlansScreen } from '@/screens/PlansScreen'
import { PlanDetailScreen } from '@/screens/PlanDetailScreen'
import { BookPlanScreen } from '@/screens/BookPlanScreen'
import { ActivePlanScreen } from '@/screens/ActivePlanScreen'
import { QuizzesScreen } from '@/screens/QuizzesScreen'
import { QuizCategoryScreen } from '@/screens/QuizCategoryScreen'
import { QuizPlayScreen } from '@/screens/QuizPlayScreen'
import { QuizResultScreen } from '@/screens/QuizResultScreen'
import { QuizHistoryScreen } from '@/screens/QuizHistoryScreen'
import { PrayerScreen } from '@/screens/PrayerScreen'
import { GrowthScreen } from '@/screens/GrowthScreen'
import { ProfileScreen } from '@/screens/ProfileScreen'
import { SettingsScreen } from '@/screens/SettingsScreen'
import { NotificationsScreen } from '@/screens/NotificationsScreen'
import { HistoryScreen } from '@/screens/HistoryScreen'
import { BibleVersionsScreen } from '@/screens/BibleVersionsScreen'
import { SpotifyScreen } from '@/screens/SpotifyScreen'
import { isNativeApp } from '@/lib/platform'

const BOTTOM_NAV_PATHS = new Set([
  '/home',
  '/bible',
  '/plans',
  '/quizzes',
  '/profile',
  '/devotional',
  '/prayer',
  '/growth',
  '/settings',
  '/notifications',
  '/history',
])

export default function App() {
  return (
    <AppProvider>
      <LocalMusicProvider>
        <SpotifyProvider>
          <AppShell />
        </SpotifyProvider>
      </LocalMusicProvider>
    </AppProvider>
  )
}

function AppShell() {
  const app = useApp()
  const spotify = useSpotify()
  const localMusic = useLocalMusic()
  const route = useRoute()
  const path = route.path
  const { profile, ready, data } = app
  const theme = data.settings.theme

  /* Reserve space above the floating mini-player bar whenever either player is active. */
  useEffect(() => {
    if (typeof document === 'undefined') return
    const active =
      Boolean(profile) &&
      ((spotify.status === 'connected' && spotify.product === 'premium') || Boolean(localMusic.currentTrack))
    document.body.classList.toggle('spotify-connected', active)
    return () => document.body.classList.remove('spotify-connected')
  }, [profile, spotify.status, spotify.product, localMusic.currentTrack])

  /* Theme: light / dark / follow device */
  useEffect(() => {
    const root = document.documentElement
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && media.matches)
      root.classList.toggle('dark', dark)
      const meta = document.querySelector('meta[name="theme-color"]')
      if (meta) meta.setAttribute('content', dark ? '#0e1613' : '#f4efe5')
    }
    apply()
    if (theme !== 'system') return
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [theme])

  /* Auth routing: send signed-out users to the welcome screen and
     signed-in users away from it. */
  useEffect(() => {
    if (!ready) return
    if (!profile) {
      if (path !== '/auth') navigate('/auth', { replace: true })
    } else if (path === '/' || path === '/auth') {
      navigate('/home', { replace: true })
    }
  }, [ready, profile, path])

  /* After the Spotify callback returns, open the music screen. */
  useEffect(() => {
    if (!spotify.justConnected || !profile) return
    navigate('/spotify', { replace: true })
    spotify.acknowledgeConnected()
  }, [spotify, profile])

  /* Service worker for offline shell (production builds only, so dev HMR
     never serves stale modules). */
  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator) || isNativeApp()) return
    const register = () => {
      const base = import.meta.env.BASE_URL || '/'
      navigator.serviceWorker.register(`${base}sw.js`, { scope: base }).catch(() => {
        /* Offline shell is a progressive enhancement. */
      })
    }
    if (document.readyState === 'complete') register()
    else {
      window.addEventListener('load', register)
      return () => window.removeEventListener('load', register)
    }
  }, [])

  if (!ready) return <SplashScreen />

  return (
    <div className="min-h-dvh bg-bg2">
      <div className="relative mx-auto min-h-dvh w-full max-w-[480px] bg-bg shadow-[0_0_70px_-25px_rgba(0,0,0,0.35)]">
        {!profile ? (
          <AuthScreen />
        ) : path === '/' || path === '/auth' ? (
          <SplashScreen />
        ) : (
          <AuthenticatedApp path={path} segments={route.segments} />
        )}
        {profile && <OfflineBanner />}
        <ToastHost />
      </div>
    </div>
  )
}

function AuthenticatedApp({ path, segments }: { path: string; segments: string[] }) {
  const showNav = BOTTOM_NAV_PATHS.has(path)

  return (
    <>
      <div key={path} className="min-h-dvh animate-fade-in">
        {renderRoute(path, segments)}
      </div>
      {showNav && <BottomNav path={path} onNavigate={(to) => navigate(to)} />}
      <SpotifyPlayerBar showNav={showNav} />
    </>
  )
}

function renderRoute(path: string, segments: string[]): ReactNode {
  const [root, second] = segments

  switch (root) {
    case 'home':
      return <HomeScreen />
    case 'devotional':
      return second === 'quiet' ? <QuietTimeScreen /> : <DevotionalScreen />
    case 'bible':
      if (second === 'read') return <BibleReaderScreen />
      if (second === 'search') return <BibleSearchScreen />
      if (second === 'versions') return <BibleVersionsScreen />
      return <BibleScreen />
    case 'plans':
      if (second === 'plan') return <PlanDetailScreen />
      if (second === 'book') return <BookPlanScreen />
      if (second === 'active') return <ActivePlanScreen />
      return <PlansScreen />
    case 'quizzes':
      if (second === 'category') return <QuizCategoryScreen />
      if (second === 'play') return <QuizPlayScreen />
      if (second === 'result') return <QuizResultScreen />
      if (second === 'history') return <QuizHistoryScreen />
      return <QuizzesScreen />
    case 'prayer':
      return <PrayerScreen />
    case 'growth':
      return <GrowthScreen />
    case 'profile':
      return <ProfileScreen />
    case 'settings':
      return <SettingsScreen />
    case 'notifications':
      return <NotificationsScreen />
    case 'history':
      return <HistoryScreen />
    case 'spotify':
    case 'music':
      return <SpotifyScreen />
    default:
      return <NotFoundScreen path={path} />
  }
}

function OfflineBanner() {
  const { online } = useApp()
  if (online) return null
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex justify-center px-3 pt-[max(0.5rem,env(safe-area-inset-top))]">
      <div className="inline-flex items-center gap-2 rounded-full border border-line bg-ink px-3.5 py-1.5 text-[11.5px] font-semibold text-bg shadow-float animate-fade-up">
        <Icon name="wifi-off" className="h-3.5 w-3.5" />
        You’re offline — reading, plans and notes still work
      </div>
    </div>
  )
}

function SplashScreen() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-bg px-6 text-center">
      <div className="relative flex h-16 w-16 items-center justify-center rounded-[22px] bg-forest text-forest-ink shadow-float">
        <Icon name="leaf" className="h-7 w-7" />
        <span className="absolute inset-0 -z-10 rounded-[22px] bg-sage-soft blur-xl" aria-hidden="true" />
      </div>
      <div>
        <p className="font-display text-[26px] font-medium tracking-[-0.01em] text-ink">Girma</p>
        <p className="mt-1 text-[13px] text-muted">A quiet place with God, every day.</p>
      </div>
      <Spinner className="mt-1 h-5 w-5 animate-spin text-forest dark:text-sage" />
    </div>
  )
}

function NotFoundScreen({ path }: { path: string }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-sage-soft text-forest dark:text-ink">
        <Icon name="compass" className="h-6 w-6" />
      </div>
      <div>
        <h1 className="font-display text-[24px] font-medium text-ink">This page wandered off</h1>
        <p className="mt-1.5 max-w-[280px] text-sm leading-relaxed text-muted">
          We couldn’t find <code className="rounded bg-surface2 px-1.5 py-0.5 text-[12px] text-ink2">{path}</code>. Let’s return you to your quiet place.
        </p>
      </div>
      <Button icon="home" onClick={() => navigate('/home', { replace: true })}>
        Return home
      </Button>
    </div>
  )
}
