import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { UserData, UserProfile } from '@/types'
import { readJSON, writeJSON } from '@/lib/storage'

/**
 * Optional Supabase integration.
 *
 * The app is local-first and fully functional without a backend. When
 * VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are provided at build time,
 * authentication and an encrypted-in-transit user snapshot sync activate.
 * The service-role key must NEVER be exposed here — only the anon key.
 */
const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {}
export const SUPABASE_URL = env.VITE_SUPABASE_URL ?? ''
export const SUPABASE_ANON_KEY = env.VITE_SUPABASE_ANON_KEY ?? ''
export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY)

let client: SupabaseClient | null = null

export function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  }
  return client
}

const SNAPSHOT_QUEUE_KEY = 'grace:sync:queue'

export interface SupabaseAuthOutcome {
  ok: boolean
  user?: UserProfile
  error?: string
  needsEmailConfirmation?: boolean
  message?: string
}

export async function supabaseSignUp(displayName: string, email: string, password: string): Promise<SupabaseAuthOutcome> {
  const sb = getSupabase()
  if (!sb) return { ok: false, error: 'Supabase is not configured.' }
  const { data, error } = await sb.auth.signUp({ email, password, options: { data: { display_name: displayName } } })
  if (error) return { ok: false, error: error.message }
  if (!data.user) return { ok: false, error: 'Sign up failed. Please try again.' }
  if (!data.session) {
    return { ok: true, needsEmailConfirmation: true, message: 'Check your inbox to confirm your email, then sign in.' }
  }
  return {
    ok: true,
    user: {
      id: data.user.id,
      email: data.user.email ?? email,
      displayName: (data.user.user_metadata?.display_name as string) || displayName,
      createdAt: data.user.created_at ?? new Date().toISOString(),
      provider: 'supabase',
    },
  }
}

export async function supabaseSignIn(email: string, password: string): Promise<SupabaseAuthOutcome> {
  const sb = getSupabase()
  if (!sb) return { ok: false, error: 'Supabase is not configured.' }
  const { data, error } = await sb.auth.signInWithPassword({ email, password })
  if (error) return { ok: false, error: error.message }
  if (!data.user) return { ok: false, error: 'Sign in failed. Please try again.' }
  return {
    ok: true,
    user: {
      id: data.user.id,
      email: data.user.email ?? email,
      displayName: (data.user.user_metadata?.display_name as string) || email.split('@')[0],
      createdAt: data.user.created_at ?? new Date().toISOString(),
      provider: 'supabase',
    },
  }
}

export async function supabaseSignOut(): Promise<void> {
  const sb = getSupabase()
  if (!sb) return
  await sb.auth.signOut()
}

export async function supabaseRequestPasswordReset(email: string): Promise<{ ok: boolean; error?: string }> {
  const sb = getSupabase()
  if (!sb) return { ok: false, error: 'Supabase is not configured.' }
  const redirectTo = `${window.location.origin}${window.location.pathname}#/auth?recovery=1`
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo })
  return error ? { ok: false, error: error.message } : { ok: true }
}

export async function supabaseUpdatePassword(newPassword: string): Promise<{ ok: boolean; error?: string }> {
  const sb = getSupabase()
  if (!sb) return { ok: false, error: 'Supabase is not configured.' }
  const { error } = await sb.auth.updateUser({ password: newPassword })
  return error ? { ok: false, error: error.message } : { ok: true }
}

export async function supabaseRestoreSession(): Promise<{ user: UserProfile | null; recovery: boolean }> {
  const sb = getSupabase()
  if (!sb) return { user: null, recovery: false }
  try {
    const { data } = await sb.auth.getSession()
    const recovery = typeof window !== 'undefined' && /[#&?]type=recovery/.test(window.location.hash)
    const session = data.session
    if (!session?.user) return { user: null, recovery }
    const u = session.user
    return {
      user: {
        id: u.id,
        email: u.email ?? '',
        displayName: (u.user_metadata?.display_name as string) || (u.email ?? '').split('@')[0],
        createdAt: u.created_at ?? new Date().toISOString(),
        provider: 'supabase',
      },
      recovery,
    }
  } catch {
    return { user: null, recovery: false }
  }
}

/* ------------------------------------------------------------------ */
/* Cross-device snapshot sync                                         */
/* ------------------------------------------------------------------ */

interface SnapshotRow {
  user_id: string
  data: UserData
  updated_at: string
}

export async function pullSnapshot(userId: string): Promise<{ data: UserData; updatedAt: string } | null> {
  const sb = getSupabase()
  if (!sb) return null
  const { data, error } = await sb.from('user_snapshots').select('data, updated_at').eq('user_id', userId).maybeSingle<SnapshotRow>()
  if (error || !data) return null
  return { data: data.data, updatedAt: data.updated_at }
}

export async function pushSnapshot(userId: string, data: UserData): Promise<boolean> {
  const sb = getSupabase()
  if (!sb) return false
  const { error } = await sb.from('user_snapshots').upsert({ user_id: userId, data, updated_at: new Date().toISOString() }, { onConflict: 'user_id' })
  if (error) {
    // Queue for a later attempt when connectivity returns.
    const queue = readJSON<Record<string, UserData>>(SNAPSHOT_QUEUE_KEY, {})
    queue[userId] = data
    writeJSON(SNAPSHOT_QUEUE_KEY, queue)
    return false
  }
  return true
}

export async function flushSnapshotQueue(userId: string): Promise<boolean> {
  const queue = readJSON<Record<string, UserData>>(SNAPSHOT_QUEUE_KEY, {})
  const pending = queue[userId]
  if (!pending) return true
  const ok = await pushSnapshot(userId, pending)
  if (ok) {
    delete queue[userId]
    writeJSON(SNAPSHOT_QUEUE_KEY, queue)
  }
  return ok
}

export function hasPendingSnapshot(userId: string): boolean {
  const queue = readJSON<Record<string, UserData>>(SNAPSHOT_QUEUE_KEY, {})
  return Boolean(queue[userId])
}
