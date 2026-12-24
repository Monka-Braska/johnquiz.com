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
import type {
  Bookmark,
  DevotionalReflection,
  HighlightColor,
  NotificationPreferences,
  PersonalNote,
  PrayerEntry,
  PrayerType,
  QuizAttempt,
  ScriptureHighlight,
  UserData,
  UserPlan,
  UserProfile,
  UserSettings,
} from '@/types'
import type { CreateUserPlanInput } from '@/lib/plans'
import {
  completePlanDay,
  createUserPlan,
  restartPlan,
  setPlanStatus,
  uncompletePlanDay,
} from '@/lib/plans'
import { addChapters, applyDayDelta, removeChapters, updateDay } from '@/lib/activity'
import { addDaysKey, fromDateKey, toDateKey } from '@/lib/dates'
import { computeGrowthStats } from '@/lib/growth'
import { formatReferenceLabel, isBibleVersionId } from '@/lib/bible'
import { ACHIEVEMENT_BY_ID, newlyUnlockedAchievements } from '@/data/achievements'
import { removeKey, readJSON, writeJSON } from '@/lib/storage'
import { uid } from '@/lib/utils'
import {
  continueAsGuest,
  getActiveSession,
  loadProfileExtras,
  loginLocal,
  registerLocal,
  removeLocalAccount,
  requestLocalPasswordReset,
  resetLocalPassword,
  signOutLocal,
  updateLocalProfile,
  changeLocalPassword,
  saveProfileExtras,
} from '@/services/localAuth'
import {
  flushSnapshotQueue,
  hasPendingSnapshot,
  isSupabaseConfigured,
  pullSnapshot,
  pushSnapshot,
  supabaseRequestPasswordReset,
  supabaseRestoreSession,
  supabaseSignIn,
  supabaseSignOut,
  supabaseSignUp,
  supabaseUpdatePassword,
} from '@/services/supabase'
import {
  buildContentCollection,
  fetchRemoteContent,
  loadCachedRemoteContent,
  type ContentCollection,
} from '@/services/content'
import { startReminderScheduler, type NotificationChannel } from '@/services/notifications'

export interface Toast {
  id: string
  title?: string
  message: string
  tone: 'default' | 'success' | 'achievement' | 'error'
  icon?: string
}

export interface AuthActionResult {
  ok: boolean
  error?: string
  message?: string
  demoCode?: string
  needsEmailConfirmation?: boolean
}

interface AppState {
  ready: boolean
  profile: UserProfile | null
  isGuest: boolean
  data: UserData
  content: ContentCollection
  recoveryMode: boolean
  toasts: Toast[]
  online: boolean
  syncing: boolean
  lastSyncedAt: string | null
}

/* ------------------------------------------------------------------ */
/* Defaults & normalisation                                            */
/* ------------------------------------------------------------------ */

export function defaultNotificationPreferences(): NotificationPreferences {
  return {
    masterEnabled: false,
    devotional: { enabled: true, time: '07:00' },
    reading: { enabled: true, time: '12:30' },
    prayer: { enabled: false, time: '21:00' },
    plan: { enabled: true, time: '08:00' },
    quiz: { enabled: false, time: '18:00' },
  }
}

export function defaultSettings(): UserSettings {
  return {
    translation: 'KJV',
    theme: 'light',
    fontScale: 'md',
    scriptureFont: 'serif',
    quietTimeComfortMode: true,
    notifications: defaultNotificationPreferences(),
    contentUrl: (import.meta.env.VITE_CONTENT_URL ?? '').trim(),
    offlineActivePlan: true,
    weeklyGoalDays: 5,
  }
}

function samplePrayers(today: string): PrayerEntry[] {
  const now = new Date().toISOString()
  const d2 = addDaysKey(today, -2)
  const d5 = addDaysKey(today, -5)
  const d6 = addDaysKey(today, -6)
  return [
    {
      id: 'sample-prayer-1',
      type: 'prayer',
      category: 'Morning',
      title: 'A heart that listens',
      body: 'Father, quiet my heart this morning. Before the noise of the day begins, help me to hear Your voice in Your Word and to walk in Your presence. Let my words today be seasoned with grace.',
      date: today,
      answered: false,
      createdAt: now,
      updatedAt: now,
      isSample: true,
    },
    {
      id: 'sample-prayer-2',
      type: 'request',
      category: 'Family',
      title: 'Wisdom for a family conversation',
      body: 'Lord, give me listening ears and gentle words as I speak with my family this week. Lead every heart toward Your peace and truth.',
      date: d2,
      answered: false,
      createdAt: new Date(fromDateKey(d2).setHours(20, 15, 0, 0)).toISOString(),
      updatedAt: new Date(fromDateKey(d2).setHours(20, 15, 0, 0)).toISOString(),
      isSample: true,
    },
    {
      id: 'sample-prayer-3',
      type: 'testimony',
      category: 'Provision',
      title: 'God provided a need',
      body: 'I was anxious about an unexpected bill, and a brother in Christ quietly helped without being asked. I want to remember this: my Father knows what I need before I ask.',
      date: d6,
      answered: true,
      answeredAt: new Date(fromDateKey(d5).setHours(9, 30, 0, 0)).toISOString(),
      answerNote: 'The need was met through a friend the very next day. To God be the glory.',
      createdAt: new Date(fromDateKey(d6).setHours(21, 0, 0, 0)).toISOString(),
      updatedAt: new Date(fromDateKey(d5).setHours(9, 30, 0, 0)).toISOString(),
      isSample: true,
    },
  ]
}

export function createDefaultData(today: string = toDateKey()): UserData {
  return {
    version: 1,
    settings: defaultSettings(),
    devotionalCompletions: {},
    devotionalBookmarks: [],
    reflections: {},
    bookmarks: [],
    highlights: [],
    notes: [],
    recentPassages: [],
    readerPosition: null,
    plans: [],
    quizAttempts: [],
    dailyQuiz: {},
    weeklyChallenge: {},
    prayers: samplePrayers(today),
    activity: {},
    achievements: {},
    unlockedCategories: [],
  }
}

export function normalizeData(raw: Partial<UserData> | null | undefined, today: string = toDateKey()): UserData {
  const base = createDefaultData(today)
  if (!raw) return base
  const settings = raw.settings ?? ({} as Partial<UserSettings>)
  const notif = settings.notifications ?? ({} as Partial<NotificationPreferences>)
  const baseNotif = base.settings.notifications
  return {
    ...base,
    ...raw,
    settings: {
      ...base.settings,
      ...settings,
      translation: isBibleVersionId(settings.translation) ? settings.translation : base.settings.translation,
      notifications: {
        ...baseNotif,
        ...notif,
        devotional: { ...baseNotif.devotional, ...(notif.devotional ?? {}) },
        reading: { ...baseNotif.reading, ...(notif.reading ?? {}) },
        prayer: { ...baseNotif.prayer, ...(notif.prayer ?? {}) },
        plan: { ...baseNotif.plan, ...(notif.plan ?? {}) },
        quiz: { ...baseNotif.quiz, ...(notif.quiz ?? {}) },
      },
    },
    devotionalCompletions: raw.devotionalCompletions ?? {},
    devotionalBookmarks: raw.devotionalBookmarks ?? [],
    reflections: raw.reflections ?? {},
    bookmarks: raw.bookmarks ?? [],
    highlights: raw.highlights ?? [],
    notes: raw.notes ?? [],
    recentPassages: raw.recentPassages ?? [],
    readerPosition: raw.readerPosition ?? null,
    plans: raw.plans ?? [],
    quizAttempts: raw.quizAttempts ?? [],
    dailyQuiz: raw.dailyQuiz ?? {},
    weeklyChallenge: raw.weeklyChallenge ?? {},
    prayers: raw.prayers ?? base.prayers,
    activity: raw.activity ?? {},
    achievements: raw.achievements ?? {},
    unlockedCategories: raw.unlockedCategories ?? [],
  }
}

const dataKey = (scopeId: string) => `grace:data:${scopeId}`
const profileKey = (id: string) => `grace:profile-override:${id}`

function loadData(scopeId: string): UserData {
  const stored = readJSON<Partial<UserData> | null>(dataKey(scopeId), null)
  if (!stored) {
    const fresh = createDefaultData()
    writeJSON(dataKey(scopeId), fresh)
    return fresh
  }
  return normalizeData(stored)
}

function applyProfileOverride(profile: UserProfile): UserProfile {
  const extras = { ...loadProfileExtras(profile.id), ...readJSON<Partial<UserProfile>>(profileKey(profile.id), {}) }
  return {
    ...profile,
    displayName: extras.displayName || profile.displayName,
    avatarDataUrl: extras.avatarDataUrl,
    avatarColor: extras.avatarColor,
    bio: extras.bio,
  }
}

function applyAchievements(data: UserData): UserData {
  const stats = computeGrowthStats(data)
  const fresh = newlyUnlockedAchievements(stats, data.achievements ?? {})
  if (fresh.length === 0) return data
  const achievements = { ...data.achievements }
  const now = new Date().toISOString()
  for (const id of fresh) achievements[id] = now
  return { ...data, achievements }
}

/* ------------------------------------------------------------------ */
/* Context                                                             */
/* ------------------------------------------------------------------ */

export interface VerseTarget {
  bookId: string
  chapter: number
  verse: number
  text: string
}

export interface AppContextValue extends AppState {
  todayKey: string
  login: (email: string, password: string) => Promise<AuthActionResult>
  register: (displayName: string, email: string, password: string) => Promise<AuthActionResult>
  continueGuest: () => void
  logout: () => Promise<void>
  requestPasswordReset: (email: string) => Promise<AuthActionResult>
  resetPassword: (email: string, code: string, newPassword: string) => Promise<AuthActionResult>
  completeRecovery: (newPassword: string) => Promise<AuthActionResult>
  updateProfile: (patch: Partial<Pick<UserProfile, 'displayName' | 'avatarDataUrl' | 'avatarColor' | 'bio'>>) => void
  changePassword: (currentPassword: string, newPassword: string) => Promise<AuthActionResult>
  deleteAccount: (password: string) => Promise<AuthActionResult>
  resetAllProgress: () => void
  syncNow: () => Promise<{ ok: boolean; message: string }>
  dismissToast: (id: string) => void
  pushToast: (toast: Omit<Toast, 'id'>, durationMs?: number) => void

  toggleDevotionalComplete: (dateKey: string, devotionalId: string, estimatedMinutes?: number) => void
  toggleDevotionalBookmark: (devotionalId: string) => void
  saveReflection: (dateKey: string, reflection: DevotionalReflection) => void

  setReaderPosition: (bookId: string, chapter: number) => void
  toggleVerseBookmark: (target: VerseTarget) => boolean
  removeBookmark: (id: string) => void
  setHighlight: (target: VerseTarget, color: HighlightColor | null) => void
  addNote: (input: { ref: string; bookId?: string; chapter?: number; verse?: number; devotionalId?: string; title: string; body: string }) => string
  updateNote: (id: string, patch: Partial<Pick<PersonalNote, 'title' | 'body'>>) => void
  deleteNote: (id: string) => void
  markChapterRead: (bookId: string, chapter: number) => boolean

  startPlan: (input: CreateUserPlanInput) => string
  togglePlanDay: (planId: string, day: number) => void
  pausePlan: (planId: string) => void
  resumePlan: (planId: string) => void
  restartUserPlan: (planId: string, startDate?: string) => void
  abandonPlan: (planId: string) => void
  deletePlan: (planId: string) => void

  recordAttempt: (attempt: QuizAttempt) => void

  addPrayer: (input: { type: PrayerType; category: string; title: string; body: string; date?: string }) => string
  updatePrayer: (id: string, patch: Partial<Pick<PrayerEntry, 'type' | 'category' | 'title' | 'body' | 'date'>>) => void
  deletePrayer: (id: string) => void
  setPrayerAnswered: (id: string, answered: boolean, note?: string) => void

  updateSettings: (patch: Partial<Omit<UserSettings, 'notifications'>>) => void
  updateNotificationPrefs: (updater: (prefs: NotificationPreferences) => NotificationPreferences) => void
  refreshContent: (urlOverride?: string) => Promise<{ ok: boolean; message: string }>
  useBundledContent: () => void
}

const AppContext = createContext<AppContextValue | null>(null)

const REMINDER_TITLES: Record<NotificationChannel, string> = {
  devotional: 'Your quiet time',
  reading: 'A moment in the Word',
  prayer: 'A call to prayer',
  plan: 'Your reading plan',
  quiz: 'Today’s Bible quiz',
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(() => ({
    ready: false,
    profile: null,
    isGuest: false,
    data: createDefaultData(),
    content: buildContentCollection(loadCachedRemoteContent()),
    recoveryMode: false,
    toasts: [],
    online: typeof navigator === 'undefined' ? true : navigator.onLine,
    syncing: false,
    lastSyncedAt: null,
  }))
  const [todayKey, setTodayKey] = useState(() => toDateKey())
  const notifiedAchievements = useRef<{ scope: string | null; ids: Set<string> }>({ scope: null, ids: new Set() })
  const dataRef = useRef(state.data)
  dataRef.current = state.data
  const profileRef = useRef(state.profile)
  profileRef.current = state.profile

  /* ---------------------------- toasts ---------------------------- */
  const dismissToast = useCallback((id: string) => {
    setState((prev) => ({ ...prev, toasts: prev.toasts.filter((t) => t.id !== id) }))
  }, [])

  const pushToast = useCallback(
    (toast: Omit<Toast, 'id'>, durationMs = 3800) => {
      const id = uid('toast')
      setState((prev) => ({ ...prev, toasts: [...prev.toasts.slice(-2), { ...toast, id }] }))
      window.setTimeout(() => {
        setState((prev) => ({ ...prev, toasts: prev.toasts.filter((t) => t.id !== id) }))
      }, durationMs)
    },
    [],
  )

  /* ---------------------------- session --------------------------- */
  const enterProfile = useCallback((profile: UserProfile, isGuest: boolean) => {
    const full = applyProfileOverride(profile)
    notifiedAchievements.current = { scope: full.id, ids: new Set(Object.keys(loadData(full.id).achievements)) }
    setState((prev) => ({ ...prev, ready: true, profile: full, isGuest, data: loadData(full.id), recoveryMode: false }))
  }, [])

  const syncFromCloud = useCallback(async (userId: string) => {
    setState((prev) => ({ ...prev, syncing: true }))
    try {
      const remote = await pullSnapshot(userId)
      if (remote && remote.updatedAt > (dataRef.current.lastSyncAt ?? '')) {
        const merged = normalizeData({ ...remote.data, lastSyncAt: remote.updatedAt })
        writeJSON(dataKey(userId), merged)
        setState((prev) => (prev.profile?.id === userId ? { ...prev, data: merged, lastSyncedAt: remote.updatedAt } : prev))
      }
      await flushSnapshotQueue(userId)
    } finally {
      setState((prev) => ({ ...prev, syncing: false }))
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    const restore = async () => {
      let profile: UserProfile | null = null
      let isGuest = false
      let recovery = false
      if (isSupabaseConfigured) {
        const remote = await supabaseRestoreSession()
        profile = remote.user
        recovery = remote.recovery
      }
      if (!profile) {
        const local = getActiveSession()
        if (local) {
          profile = local.profile
          isGuest = local.isGuest
        }
      }
      if (cancelled) return
      if (profile) {
        const full = applyProfileOverride(profile)
        const data = loadData(full.id)
        notifiedAchievements.current = { scope: full.id, ids: new Set(Object.keys(data.achievements)) }
        setState((prev) => ({ ...prev, ready: true, profile: full, isGuest, data, recoveryMode: recovery }))
        if (full.provider === 'supabase') void syncFromCloud(full.id)
      } else {
        setState((prev) => ({ ...prev, ready: true }))
      }
    }
    void restore()
    return () => {
      cancelled = true
    }
  }, [syncFromCloud])

  /* --------------------------- persistence ------------------------ */
  useEffect(() => {
    if (!state.ready || !state.profile) return
    writeJSON(dataKey(state.profile.id), state.data)
  }, [state.data, state.profile, state.ready])

  // Cloud snapshot push (debounced) when Supabase is configured.
  useEffect(() => {
    if (!isSupabaseConfigured || state.profile?.provider !== 'supabase') return
    const userId = state.profile.id
    const timer = window.setTimeout(() => {
      void pushSnapshot(userId, dataRef.current).then((ok) => {
        if (ok) setState((prev) => (prev.profile?.id === userId ? { ...prev, lastSyncedAt: new Date().toISOString() } : prev))
      })
    }, 2500)
    return () => window.clearTimeout(timer)
  }, [state.data, state.profile])

  // Midnight rollover + online status.
  useEffect(() => {
    const checkDay = () => {
      const key = toDateKey()
      setTodayKey((prev) => (prev === key ? prev : key))
    }
    const timer = window.setInterval(checkDay, 30000)
    const onOnline = () => setState((prev) => ({ ...prev, online: true }))
    const onOffline = () => setState((prev) => ({ ...prev, online: false }))
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  /* --------------------------- achievements ----------------------- */
  useEffect(() => {
    if (!state.profile) return
    const scope = state.profile.id
    const current = new Set(Object.keys(state.data.achievements))
    if (notifiedAchievements.current.scope !== scope) {
      notifiedAchievements.current = { scope, ids: current }
      return
    }
    const fresh = [...current].filter((id) => !notifiedAchievements.current.ids.has(id))
    if (fresh.length > 0) {
      notifiedAchievements.current.ids = current
      for (const id of fresh) {
        const def = ACHIEVEMENT_BY_ID.get(id)
        if (def) pushToast({ title: 'Achievement unlocked', message: `${def.title} — ${def.description}`, tone: 'achievement', icon: def.icon }, 5200)
      }
    }
  }, [state.data.achievements, state.profile, pushToast])

  /* --------------------------- reminders -------------------------- */
  useEffect(() => {
    if (!state.profile) return
    const stop = startReminderScheduler(
      () => dataRef.current.settings.notifications,
      (channel, copy) => {
        pushToast({ title: copy.title ?? REMINDER_TITLES[channel], message: copy.body, tone: 'default', icon: 'bell' }, 7000)
      },
    )
    return stop
  }, [state.profile, pushToast])

  /* ----------------------------- mutate --------------------------- */
  const mutate = useCallback((fn: (data: UserData) => UserData) => {
    setState((prev) => {
      if (!prev.profile) return prev
      const next = fn(prev.data)
      if (next === prev.data) return prev
      return { ...prev, data: applyAchievements(next) }
    })
  }, [])

  /* ------------------------------ auth ---------------------------- */
  const login = useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      if (isSupabaseConfigured) {
        const res = await supabaseSignIn(email, password)
        if (res.ok && res.user) {
          enterProfile(res.user, false)
          return { ok: true }
        }
        return { ok: false, error: res.error ?? 'Unable to sign in.' }
      }
      const res = await loginLocal(email, password)
      if (res.ok) {
        enterProfile(res.user, false)
        return { ok: true }
      }
      return { ok: false, error: res.error }
    },
    [enterProfile],
  )

  const register = useCallback(
    async (displayName: string, email: string, password: string): Promise<AuthActionResult> => {
      if (isSupabaseConfigured) {
        const res = await supabaseSignUp(displayName, email, password)
        if (res.ok && res.user) {
          enterProfile(res.user, false)
          return { ok: true }
        }
        if (res.ok && res.needsEmailConfirmation) return { ok: true, message: res.message, needsEmailConfirmation: true }
        return { ok: false, error: res.error ?? 'Unable to create account.' }
      }
      const res = await registerLocal({ displayName, email, password })
      if (res.ok) {
        enterProfile(res.user, false)
        return { ok: true }
      }
      return { ok: false, error: res.error }
    },
    [enterProfile],
  )

  const continueGuest = useCallback(() => {
    enterProfile(continueAsGuest(), true)
  }, [enterProfile])

  const logout = useCallback(async () => {
    if (isSupabaseConfigured) await supabaseSignOut()
    signOutLocal()
    notifiedAchievements.current = { scope: null, ids: new Set() }
    setState((prev) => ({
      ...prev,
      profile: null,
      isGuest: false,
      recoveryMode: false,
      data: createDefaultData(),
      lastSyncedAt: null,
      toasts: [],
    }))
  }, [])

  const requestPasswordReset = useCallback(async (email: string): Promise<AuthActionResult> => {
    if (isSupabaseConfigured) {
      const res = await supabaseRequestPasswordReset(email)
      return res.ok ? { ok: true, message: 'If that email is registered, a reset link is on its way.' } : { ok: false, error: res.error }
    }
    const res = await requestLocalPasswordReset(email)
    if (!res.ok) return { ok: false, error: res.error }
    return {
      ok: true,
      demoCode: res.demoCode,
      message: res.demoCode
        ? 'Demo mode has no email server, so your reset code is shown below. It expires in 15 minutes.'
        : 'If that email is registered, a reset code has been created.',
    }
  }, [])

  const resetPassword = useCallback(async (email: string, code: string, newPassword: string): Promise<AuthActionResult> => {
    const res = await resetLocalPassword(email, code, newPassword)
    return res.ok ? { ok: true, message: 'Your password has been updated. You can sign in now.' } : { ok: false, error: res.error }
  }, [])

  const completeRecovery = useCallback(async (newPassword: string): Promise<AuthActionResult> => {
    const res = await supabaseUpdatePassword(newPassword)
    if (!res.ok) return { ok: false, error: res.error }
    const session = await supabaseRestoreSession()
    if (session.user) enterProfile(session.user, false)
    return { ok: true, message: 'Your password has been updated.' }
  }, [enterProfile])

  const updateProfile = useCallback((patch: Partial<Pick<UserProfile, 'displayName' | 'avatarDataUrl' | 'avatarColor' | 'bio'>>) => {
    setState((prev) => {
      if (!prev.profile) return prev
      const next = { ...prev.profile, ...patch }
      if (patch.displayName && prev.profile.provider === 'local' && !prev.isGuest) {
        updateLocalProfile(prev.profile.id, { displayName: patch.displayName })
      }
      saveProfileExtras(prev.profile.id, {
        avatarDataUrl: next.avatarDataUrl,
        avatarColor: next.avatarColor,
        bio: next.bio,
      })
      writeJSON(profileKey(prev.profile.id), {
        displayName: next.displayName,
        avatarDataUrl: next.avatarDataUrl,
        avatarColor: next.avatarColor,
        bio: next.bio,
      })
      return { ...prev, profile: next }
    })
  }, [])

  const changePassword = useCallback(async (currentPassword: string, newPassword: string): Promise<AuthActionResult> => {
    const profile = profileRef.current
    if (!profile) return { ok: false, error: 'You are not signed in.' }
    if (profile.provider !== 'local' || !profile.email) {
      return { ok: false, error: 'Use “Forgot password” on the sign-in screen to change the password for this account.' }
    }
    const res = await changeLocalPassword(profile.id, currentPassword, newPassword)
    return res.ok ? { ok: true, message: 'Password changed.' } : { ok: false, error: res.error }
  }, [])

  const deleteAccount = useCallback(async (password: string): Promise<AuthActionResult> => {
    const profile = profileRef.current
    if (!profile) return { ok: false, error: 'You are not signed in.' }
    if (profile.provider !== 'local') {
      return { ok: false, error: 'Cloud account deletion must be performed from your account provider. You can sign out and clear this device’s data instead.' }
    }
    const check = await loginLocal(profile.email, password)
    if (!check.ok) return { ok: false, error: 'Your password is not correct.' }
    removeLocalAccount(profile.id)
    removeKey(dataKey(profile.id))
    removeKey(profileKey(profile.id))
    notifiedAchievements.current = { scope: null, ids: new Set() }
    setState((prev) => ({ ...prev, profile: null, isGuest: false, data: createDefaultData(), recoveryMode: false, toasts: [] }))
    return { ok: true, message: 'Your account and data on this device have been removed.' }
  }, [])

  const resetAllProgress = useCallback(() => {
    setState((prev) => {
      if (!prev.profile) return prev
      const keepSettings = prev.data.settings
      const fresh = { ...createDefaultData(), settings: keepSettings }
      writeJSON(dataKey(prev.profile.id), fresh)
      return { ...prev, data: fresh }
    })
  }, [])

  const syncNow = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    const profile = profileRef.current
    if (!profile) return { ok: false, message: 'Not signed in.' }
    if (!isSupabaseConfigured || profile.provider !== 'supabase') {
      return { ok: true, message: 'Everything is already saved on this device. Connect Supabase to sync across devices.' }
    }
    setState((prev) => ({ ...prev, syncing: true }))
    try {
      const remote = await pullSnapshot(profile.id)
      const localUpdated = dataRef.current.lastSyncAt ?? ''
      if (remote && remote.updatedAt > localUpdated) {
        const merged = normalizeData({ ...remote.data, lastSyncAt: remote.updatedAt })
        writeJSON(dataKey(profile.id), merged)
        setState((prev) => ({ ...prev, data: merged, lastSyncedAt: remote.updatedAt }))
        return { ok: true, message: 'Pulled newer progress from your other device.' }
      }
      const pushed = await pushSnapshot(profile.id, { ...dataRef.current, lastSyncAt: new Date().toISOString() })
      if (!pushed) return { ok: false, message: 'You appear to be offline. Your changes are queued and will sync when you reconnect.' }
      const now = new Date().toISOString()
      mutate((d) => ({ ...d, lastSyncAt: now }))
      setState((prev) => ({ ...prev, lastSyncedAt: now }))
      return { ok: true, message: hasPendingSnapshot(profile.id) ? 'Sync pending…' : 'Progress synced to the cloud.' }
    } finally {
      setState((prev) => ({ ...prev, syncing: false }))
    }
  }, [mutate])

  /* -------------------------- devotionals ------------------------- */
  const toggleDevotionalComplete = useCallback(
    (dateKey: string, devotionalId: string, estimatedMinutes = 8) => {
      mutate((d) => {
        const existing = d.devotionalCompletions[dateKey]
        if (existing) {
          const completions = { ...d.devotionalCompletions }
          delete completions[dateKey]
          const activity = updateDay(d.activity, dateKey, (day) => ({
            ...day,
            devotionalCompleted: false,
            minutes: Math.max(0, (day.minutes ?? 0) - estimatedMinutes),
          }))
          return { ...d, devotionalCompletions: completions, activity }
        }
        return {
          ...d,
          devotionalCompletions: {
            ...d.devotionalCompletions,
            [dateKey]: { date: dateKey, devotionalId, completedAt: new Date().toISOString() },
          },
          activity: applyDayDelta(d.activity, dateKey, { devotionalCompleted: true, minutes: estimatedMinutes }),
        }
      })
    },
    [mutate],
  )

  const toggleDevotionalBookmark = useCallback(
    (devotionalId: string) => {
      mutate((d) => {
        const has = d.devotionalBookmarks.includes(devotionalId)
        return {
          ...d,
          devotionalBookmarks: has ? d.devotionalBookmarks.filter((id) => id !== devotionalId) : [...d.devotionalBookmarks, devotionalId],
          bookmarks: has ? d.bookmarks : d.bookmarks,
        }
      })
    },
    [mutate],
  )

  const saveReflection = useCallback(
    (dateKey: string, reflection: DevotionalReflection) => {
      mutate((d) => ({
        ...d,
        reflections: { ...d.reflections, [dateKey]: { ...reflection, updatedAt: new Date().toISOString() } },
      }))
    },
    [mutate],
  )

  /* ----------------------------- bible ---------------------------- */
  const setReaderPosition = useCallback(
    (bookId: string, chapter: number) => {
      mutate((d) => {
        const filtered = d.recentPassages.filter((p) => !(p.bookId === bookId && p.chapter === chapter))
        return {
          ...d,
          readerPosition: { bookId, chapter },
          recentPassages: [{ bookId, chapter, readAt: new Date().toISOString() }, ...filtered].slice(0, 12),
        }
      })
    },
    [mutate],
  )

  const toggleVerseBookmark = useCallback(
    (target: VerseTarget): boolean => {
      let added = false
      mutate((d) => {
        const existing = d.bookmarks.find(
          (b) => b.kind === 'verse' && b.bookId === target.bookId && b.chapter === target.chapter && b.verse === target.verse,
        )
        if (existing) {
          return { ...d, bookmarks: d.bookmarks.filter((b) => b.id !== existing.id) }
        }
        added = true
        const bookmark: Bookmark = {
          id: uid('bm'),
          kind: 'verse',
          ref: formatReferenceLabel(target),
          bookId: target.bookId,
          chapter: target.chapter,
          verse: target.verse,
          text: target.text,
          createdAt: new Date().toISOString(),
        }
        return { ...d, bookmarks: [bookmark, ...d.bookmarks] }
      })
      return added
    },
    [mutate],
  )

  const removeBookmark = useCallback(
    (id: string) => {
      mutate((d) => ({ ...d, bookmarks: d.bookmarks.filter((b) => b.id !== id) }))
    },
    [mutate],
  )

  const setHighlight = useCallback(
    (target: VerseTarget, color: HighlightColor | null) => {
      mutate((d) => {
        const existing = d.highlights.find(
          (h) => h.bookId === target.bookId && h.chapter === target.chapter && h.verse === target.verse,
        )
        if (color === null) {
          if (!existing) return d
          return { ...d, highlights: d.highlights.filter((h) => h.id !== existing.id) }
        }
        if (existing) {
          return {
            ...d,
            highlights: d.highlights.map((h) => (h.id === existing.id ? { ...h, color, text: target.text } : h)),
          }
        }
        const highlight: ScriptureHighlight = {
          id: uid('hl'),
          ref: formatVerseRef(target),
          bookId: target.bookId,
          chapter: target.chapter,
          verse: target.verse,
          text: target.text,
          color,
          createdAt: new Date().toISOString(),
        }
        return { ...d, highlights: [highlight, ...d.highlights] }
      })
    },
    [mutate],
  )

  const addNote = useCallback(
    (input: { ref: string; bookId?: string; chapter?: number; verse?: number; devotionalId?: string; title: string; body: string }): string => {
      const id = uid('note')
      const now = new Date().toISOString()
      const note: PersonalNote = { id, ...input, createdAt: now, updatedAt: now }
      mutate((d) => ({ ...d, notes: [note, ...d.notes] }))
      return id
    },
    [mutate],
  )

  const updateNote = useCallback(
    (id: string, patch: Partial<Pick<PersonalNote, 'title' | 'body'>>) => {
      mutate((d) => ({
        ...d,
        notes: d.notes.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: new Date().toISOString() } : n)),
      }))
    },
    [mutate],
  )

  const deleteNote = useCallback(
    (id: string) => {
      mutate((d) => ({ ...d, notes: d.notes.filter((n) => n.id !== id) }))
    },
    [mutate],
  )

  const markChapterRead = useCallback(
    (bookId: string, chapter: number): boolean => {
      const key = toDateKey()
      const id = `${bookId}:${chapter}`
      const already = Boolean(dataRef.current.activity[key]?.chapterIds?.includes(id))
      if (already) return false
      mutate((d) => ({ ...d, activity: addChapters(d.activity, key, [id]) }))
      return true
    },
    [mutate],
  )

  /* ----------------------------- plans ---------------------------- */
  const startPlan = useCallback(
    (input: CreateUserPlanInput): string => {
      const plan = createUserPlan(input)
      mutate((d) => ({ ...d, plans: [plan, ...d.plans] }))
      return plan.id
    },
    [mutate],
  )

  const togglePlanDay = useCallback(
    (planId: string, day: number) => {
      const today = toDateKey()
      const now = new Date()
      mutate((d) => {
        const plan = d.plans.find((p) => p.id === planId)
        if (!plan) return d
        const planDay = plan.schedule.find((x) => x.day === day)
        if (!planDay) return d
        const isDone = Boolean(plan.completed[day])
        let nextPlan: UserPlan
        let activity = d.activity
        if (isDone) {
          nextPlan = uncompletePlanDay(plan, day, now)
          const completedDate = toDateKey(new Date(plan.completed[day]))
          activity = removeChapters(activity, completedDate, planDay.chapters)
          activity = applyDayDelta(activity, completedDate, { planDaysCompleted: -1 })
        } else {
          nextPlan = completePlanDay(plan, day, now)
          activity = addChapters(activity, today, planDay.chapters)
          activity = applyDayDelta(activity, today, {
            planDaysCompleted: 1,
            minutes: Math.round(planDay.chapters.length * 0.8),
          })
        }
        return { ...d, plans: d.plans.map((p) => (p.id === planId ? nextPlan : p)), activity }
      })
    },
    [mutate],
  )

  const pausePlan = useCallback(
    (planId: string) => mutate((d) => ({ ...d, plans: d.plans.map((p) => (p.id === planId ? setPlanStatus(p, 'paused') : p)) })),
    [mutate],
  )
  const resumePlan = useCallback(
    (planId: string) => mutate((d) => ({ ...d, plans: d.plans.map((p) => (p.id === planId ? setPlanStatus(p, 'active') : p)) })),
    [mutate],
  )
  const restartUserPlan = useCallback(
    (planId: string, startDate: string = toDateKey()) =>
      mutate((d) => ({ ...d, plans: d.plans.map((p) => (p.id === planId ? restartPlan(p, startDate) : p)) })),
    [mutate],
  )
  const abandonPlan = useCallback(
    (planId: string) => mutate((d) => ({ ...d, plans: d.plans.map((p) => (p.id === planId ? setPlanStatus(p, 'abandoned') : p)) })),
    [mutate],
  )
  const deletePlan = useCallback(
    (planId: string) => mutate((d) => ({ ...d, plans: d.plans.filter((p) => p.id !== planId) })),
    [mutate],
  )

  /* ----------------------------- quizzes -------------------------- */
  const recordAttempt = useCallback(
    (attempt: QuizAttempt) => {
      mutate((d) => {
        const dateKey = toDateKey(new Date(attempt.finishedAt))
        let activity = applyDayDelta(d.activity, dateKey, {
          quizQuestions: attempt.total,
          quizCorrect: attempt.score,
          minutes: Math.max(1, Math.round(attempt.durationSec / 60)),
        })
        const updates: Partial<UserData> = {}
        if (attempt.mode === 'daily') {
          updates.dailyQuiz = { ...d.dailyQuiz, [attempt.dateKey]: attempt.id }
          activity = applyDayDelta(activity, dateKey, { minutes: 1 })
        }
        if (attempt.mode === 'weekly' && attempt.weekKey) {
          updates.weeklyChallenge = { ...d.weeklyChallenge, [attempt.weekKey]: attempt.id }
        }
        return { ...d, ...updates, quizAttempts: [attempt, ...d.quizAttempts], activity }
      })
    },
    [mutate],
  )

  /* ----------------------------- prayer --------------------------- */
  const addPrayer = useCallback(
    (input: { type: PrayerType; category: string; title: string; body: string; date?: string }): string => {
      const id = uid('prayer')
      const now = new Date().toISOString()
      const entry: PrayerEntry = {
        id,
        type: input.type,
        category: input.category.trim() || 'General',
        title: input.title.trim(),
        body: input.body.trim(),
        date: input.date || toDateKey(),
        answered: false,
        createdAt: now,
        updatedAt: now,
      }
      mutate((d) => ({
        ...d,
        prayers: [entry, ...d.prayers],
        activity: applyDayDelta(d.activity, toDateKey(), { prayerEntries: 1, minutes: 3 }),
      }))
      return id
    },
    [mutate],
  )

  const updatePrayer = useCallback(
    (id: string, patch: Partial<Pick<PrayerEntry, 'type' | 'category' | 'title' | 'body' | 'date'>>) => {
      mutate((d) => ({
        ...d,
        prayers: d.prayers.map((p) => (p.id === id ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p)),
      }))
    },
    [mutate],
  )

  const deletePrayer = useCallback(
    (id: string) => {
      mutate((d) => ({ ...d, prayers: d.prayers.filter((p) => p.id !== id) }))
    },
    [mutate],
  )

  const setPrayerAnswered = useCallback(
    (id: string, answered: boolean, note?: string) => {
      mutate((d) => ({
        ...d,
        prayers: d.prayers.map((p) =>
          p.id === id
            ? {
                ...p,
                answered,
                answeredAt: answered ? new Date().toISOString() : undefined,
                answerNote: answered ? (note ?? p.answerNote ?? '') : undefined,
                updatedAt: new Date().toISOString(),
              }
            : p,
        ),
      }))
    },
    [mutate],
  )

  /* ----------------------- settings & content --------------------- */
  const updateSettings = useCallback(
    (patch: Partial<Omit<UserSettings, 'notifications'>>) => {
      mutate((d) => ({ ...d, settings: { ...d.settings, ...patch } }))
    },
    [mutate],
  )

  const updateNotificationPrefs = useCallback(
    (updater: (prefs: NotificationPreferences) => NotificationPreferences) => {
      mutate((d) => ({ ...d, settings: { ...d.settings, notifications: updater(d.settings.notifications) } }))
    },
    [mutate],
  )

  const refreshContent = useCallback(
    async (urlOverride?: string): Promise<{ ok: boolean; message: string }> => {
      const url = (urlOverride ?? dataRef.current.settings.contentUrl ?? '').trim()
      if (!url) return { ok: false, message: 'Add a content feed URL first.' }
      try {
        const remote = await fetchRemoteContent(url)
        const content = buildContentCollection(remote)
        if (urlOverride !== undefined || dataRef.current.settings.contentUrl !== url) {
          mutate((d) => ({ ...d, settings: { ...d.settings, contentUrl: url } }))
        }
        setState((prev) => ({ ...prev, content }))
        return {
          ok: true,
          message: `Content updated: ${content.devotionals.length} devotionals, ${content.questions.length} questions, ${content.plans.length} plans available.`,
        }
      } catch (err) {
        return { ok: false, message: err instanceof Error ? err.message : 'Unable to refresh content.' }
      }
    },
    [mutate],
  )

  const useBundledContent = useCallback(() => {
    removeKey('grace:content:remote:v1')
    setState((prev) => ({ ...prev, content: buildContentCollection(null) }))
    mutate((d) => ({ ...d, settings: { ...d.settings, contentUrl: '' } }))
  }, [mutate])

  const value = useMemo<AppContextValue>(
    () => ({
      ...state,
      todayKey,
      login,
      register,
      continueGuest,
      logout,
      requestPasswordReset,
      resetPassword,
      completeRecovery,
      updateProfile,
      changePassword,
      deleteAccount,
      resetAllProgress,
      syncNow,
      dismissToast,
      pushToast,
      toggleDevotionalComplete,
      toggleDevotionalBookmark,
      saveReflection,
      setReaderPosition,
      toggleVerseBookmark,
      removeBookmark,
      setHighlight,
      addNote,
      updateNote,
      deleteNote,
      markChapterRead,
      startPlan,
      togglePlanDay,
      pausePlan,
      resumePlan,
      restartUserPlan,
      abandonPlan,
      deletePlan,
      recordAttempt,
      addPrayer,
      updatePrayer,
      deletePrayer,
      setPrayerAnswered,
      updateSettings,
      updateNotificationPrefs,
      refreshContent,
      useBundledContent,
    }),
    [
      state,
      todayKey,
      login,
      register,
      continueGuest,
      logout,
      requestPasswordReset,
      resetPassword,
      completeRecovery,
      updateProfile,
      changePassword,
      deleteAccount,
      resetAllProgress,
      syncNow,
      dismissToast,
      pushToast,
      toggleDevotionalComplete,
      toggleDevotionalBookmark,
      saveReflection,
      setReaderPosition,
      toggleVerseBookmark,
      removeBookmark,
      setHighlight,
      addNote,
      updateNote,
      deleteNote,
      markChapterRead,
      startPlan,
      togglePlanDay,
      pausePlan,
      resumePlan,
      restartUserPlan,
      abandonPlan,
      deletePlan,
      recordAttempt,
      addPrayer,
      updatePrayer,
      deletePrayer,
      setPrayerAnswered,
      updateSettings,
      updateNotificationPrefs,
      refreshContent,
      useBundledContent,
    ],
  )

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside <AppProvider>')
  return ctx
}

function formatVerseRef(target: VerseTarget): string {
  return formatReferenceLabel({ bookId: target.bookId, chapter: target.chapter, verseStart: target.verse })
}
