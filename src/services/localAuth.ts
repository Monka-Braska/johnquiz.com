import type { AuthSession, UserProfile } from '@/types'
import { readJSON, removeKey, writeJSON } from '@/lib/storage'
import { uid } from '@/lib/utils'

const USERS_KEY = 'grace:auth:users'
const SESSION_KEY = 'grace:auth:session'

interface StoredUser {
  id: string
  email: string
  displayName: string
  salt: string
  passwordHash: string
  createdAt: string
  reset?: { codeSalt: string; codeHash: string; expiresAt: number }
}

export type AuthOutcome = { ok: true; user: UserProfile } | { ok: false; error: string }

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
export const MIN_PASSWORD_LENGTH = 8

function readUsers(): Record<string, StoredUser> {
  return readJSON<Record<string, StoredUser>>(USERS_KEY, {})
}

function writeUsers(users: Record<string, StoredUser>): void {
  writeJSON(USERS_KEY, users)
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

function randomHex(length = 16): string {
  const bytes = new Uint8Array(length)
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(bytes)
  else for (let i = 0; i < length; i++) bytes[i] = Math.floor(Math.random() * 256)
  return toHex(bytes)
}

/** Fallback digest for environments without WebCrypto subtle (non-HTTPS previews). */
function fallbackDigest(input: string): string {
  let h1 = 0xdeadbeef ^ input.length
  let h2 = 0x41c6ce57 ^ input.length
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0')
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const subtle = typeof crypto !== 'undefined' ? crypto.subtle : undefined
  if (subtle) {
    try {
      const enc = new TextEncoder()
      const key = await subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits'])
      const bits = await subtle.deriveBits(
        { name: 'PBKDF2', salt: enc.encode(salt), iterations: 120000, hash: 'SHA-256' },
        key,
        256,
      )
      return toHex(new Uint8Array(bits))
    } catch {
      /* fall through */
    }
  }
  // Iterated fallback — never used when WebCrypto is available.
  let digest = `${salt}:${password}`
  for (let i = 0; i < 5000; i++) digest = fallbackDigest(`${digest}:${salt}:${i}`)
  return `fb$${digest}`
}

function toProfile(user: StoredUser): UserProfile {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    createdAt: user.createdAt,
    provider: 'local',
  }
}

export function validateEmail(email: string): string | null {
  const trimmed = email.trim()
  if (!EMAIL_RE.test(trimmed)) return 'Please enter a valid email address.'
  return null
}

export function validatePassword(password: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) return 'Password must include at least one letter and one number.'
  return null
}

export async function registerLocal(input: { displayName: string; email: string; password: string }): Promise<AuthOutcome> {
  const displayName = input.displayName.trim()
  const email = input.email.trim().toLowerCase()
  if (displayName.length < 2) return { ok: false, error: 'Please enter your name (at least 2 characters).' }
  const emailError = validateEmail(email)
  if (emailError) return { ok: false, error: emailError }
  const passwordError = validatePassword(input.password)
  if (passwordError) return { ok: false, error: passwordError }

  const users = readUsers()
  if (users[email]) return { ok: false, error: 'An account with this email already exists. Try signing in instead.' }

  const salt = randomHex(16)
  const passwordHash = await hashPassword(input.password, salt)
  const stored: StoredUser = {
    id: uid('usr'),
    email,
    displayName,
    salt,
    passwordHash,
    createdAt: new Date().toISOString(),
  }
  users[email] = stored
  writeUsers(users)
  const session: AuthSession = { userId: stored.id, isGuest: false }
  writeJSON(SESSION_KEY, session)
  return { ok: true, user: toProfile(stored) }
}

export async function loginLocal(emailInput: string, password: string): Promise<AuthOutcome> {
  const email = emailInput.trim().toLowerCase()
  if (!email || !password) return { ok: false, error: 'Please enter your email and password.' }
  const users = readUsers()
  const stored = users[email]
  // Always run a hash to avoid revealing whether the account exists through timing.
  if (!stored) {
    await hashPassword(password, 'missing-account')
    return { ok: false, error: 'Incorrect email or password.' }
  }
  const hash = await hashPassword(password, stored.salt)
  if (hash !== stored.passwordHash) return { ok: false, error: 'Incorrect email or password.' }
  writeJSON(SESSION_KEY, { userId: stored.id, isGuest: false } satisfies AuthSession)
  return { ok: true, user: toProfile(stored) }
}

export function continueAsGuest(): UserProfile {
  writeJSON(SESSION_KEY, { userId: 'guest', isGuest: true } satisfies AuthSession)
  return {
    id: 'guest',
    email: '',
    displayName: 'Guest',
    createdAt: new Date().toISOString(),
    isGuest: true,
    provider: 'guest',
  }
}

export function signOutLocal(): void {
  removeKey(SESSION_KEY)
}

export function getActiveSession(): { profile: UserProfile; isGuest: boolean } | null {
  const session = readJSON<AuthSession | null>(SESSION_KEY, null)
  if (!session) return null
  if (session.isGuest) {
    return {
      profile: {
        id: 'guest',
        email: '',
        displayName: 'Guest',
        createdAt: new Date().toISOString(),
        isGuest: true,
        provider: 'guest',
      },
      isGuest: true,
    }
  }
  const users = readUsers()
  const stored = Object.values(users).find((u) => u.id === session.userId)
  if (!stored) return null
  return { profile: toProfile(stored), isGuest: false }
}

/**
 * Creates a 6-digit reset code. This local mode has no mail server, so the code
 * is returned to the caller for demonstration. With Supabase configured the
 * reset email is sent by Supabase Auth instead.
 */
export async function requestLocalPasswordReset(emailInput: string): Promise<{ ok: boolean; error?: string; demoCode?: string }> {
  const email = emailInput.trim().toLowerCase()
  const emailError = validateEmail(email)
  if (emailError) return { ok: false, error: emailError }
  const users = readUsers()
  const stored = users[email]
  if (!stored) {
    // Do not reveal whether the address is registered.
    return { ok: true }
  }
  const code = String(Math.floor(100000 + Math.random() * 900000))
  const codeSalt = randomHex(12)
  stored.reset = {
    codeSalt,
    codeHash: await hashPassword(code, codeSalt),
    expiresAt: Date.now() + 15 * 60 * 1000,
  }
  users[email] = stored
  writeUsers(users)
  return { ok: true, demoCode: code }
}

export async function resetLocalPassword(emailInput: string, code: string, newPassword: string): Promise<{ ok: boolean; error?: string }> {
  const email = emailInput.trim().toLowerCase()
  const passwordError = validatePassword(newPassword)
  if (passwordError) return { ok: false, error: passwordError }
  const users = readUsers()
  const stored = users[email]
  if (!stored || !stored.reset) return { ok: false, error: 'No reset request was found for this email. Please request a new code.' }
  if (Date.now() > stored.reset.expiresAt) return { ok: false, error: 'That reset code has expired. Please request a new one.' }
  const hash = await hashPassword(code.trim(), stored.reset.codeSalt)
  if (hash !== stored.reset.codeHash) return { ok: false, error: 'That reset code is not correct. Please check and try again.' }
  const salt = randomHex(16)
  stored.salt = salt
  stored.passwordHash = await hashPassword(newPassword, salt)
  delete stored.reset
  users[email] = stored
  writeUsers(users)
  return { ok: true }
}

export function updateLocalProfile(userId: string, patch: Partial<Pick<UserProfile, 'displayName' | 'avatarDataUrl' | 'avatarColor' | 'bio'>>): UserProfile | null {
  const users = readUsers()
  const entry = Object.values(users).find((u) => u.id === userId)
  if (!entry) return null
  if (patch.displayName !== undefined) {
    const name = patch.displayName.trim()
    if (name.length >= 2) entry.displayName = name
  }
  users[entry.email] = entry
  writeUsers(users)
  return toProfile(entry)
}

/** Persists profile extras (avatar/bio) alongside the auth record store. */
export function saveProfileExtras(userId: string, extras: { avatarDataUrl?: string; bio?: string; avatarColor?: string }): void {
  writeJSON(`grace:profile-extras:${userId}`, extras)
}

export function loadProfileExtras(userId: string): { avatarDataUrl?: string; bio?: string; avatarColor?: string } {
  return readJSON(`grace:profile-extras:${userId}`, {})
}

export async function changeLocalPassword(userId: string, currentPassword: string, newPassword: string): Promise<{ ok: boolean; error?: string }> {
  const passwordError = validatePassword(newPassword)
  if (passwordError) return { ok: false, error: passwordError }
  const users = readUsers()
  const entry = Object.values(users).find((u) => u.id === userId)
  if (!entry) return { ok: false, error: 'Account not found.' }
  const currentHash = await hashPassword(currentPassword, entry.salt)
  if (currentHash !== entry.passwordHash) return { ok: false, error: 'Your current password is not correct.' }
  const salt = randomHex(16)
  entry.salt = salt
  entry.passwordHash = await hashPassword(newPassword, salt)
  users[entry.email] = entry
  writeUsers(users)
  return { ok: true }
}

/** Removes the stored credential record for an account (used by account deletion). */
export function removeLocalAccount(userId: string): void {
  const users = readUsers()
  for (const [email, user] of Object.entries(users)) {
    if (user.id === userId) delete users[email]
  }
  writeUsers(users)
  removeKey(SESSION_KEY)
  removeKey(`grace:profile-extras:${userId}`)
}
