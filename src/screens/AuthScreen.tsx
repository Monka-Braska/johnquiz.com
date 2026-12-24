import { useEffect, useState, type FormEvent } from 'react'
import { useApp } from '@/store/AppStore'
import { cx } from '@/lib/utils'
import { APP_NAME, APP_TAGLINE } from '@/lib/share'
import { SacredArt } from '@/components/art/SacredArt'
import { Button, Field, inputClass } from '@/components/ui/primitives'
import { Icon } from '@/components/ui/Icon'

type Mode = 'signin' | 'signup' | 'forgot' | 'reset' | 'recovery'

export function AuthScreen() {
  const app = useApp()
  const [mode, setMode] = useState<Mode>(() => (app.recoveryMode ? 'recovery' : 'signin'))
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [code, setCode] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [demoCode, setDemoCode] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (app.recoveryMode) setMode('recovery')
  }, [app.recoveryMode])

  const switchMode = (next: Mode) => {
    setMode(next)
    setError(null)
    setInfo(null)
    setDemoCode(null)
    setPassword('')
    setConfirm('')
    setCode('')
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setInfo(null)
    setBusy(true)
    try {
      if (mode === 'signin') {
        const res = await app.login(email, password)
        if (!res.ok) setError(res.error ?? 'Unable to sign in.')
      } else if (mode === 'signup') {
        if (password !== confirm) {
          setError('The two passwords do not match.')
          return
        }
        const res = await app.register(displayName, email, password)
        if (!res.ok) setError(res.error ?? 'Unable to create your account.')
        else if (res.needsEmailConfirmation) {
          setInfo(res.message ?? 'Check your inbox to confirm your email, then sign in.')
          setMode('signin')
        }
      } else if (mode === 'forgot') {
        const res = await app.requestPasswordReset(email)
        if (!res.ok) {
          setError(res.error ?? 'Unable to start password reset.')
        } else {
          setInfo(res.message ?? null)
          if (res.demoCode) {
            setDemoCode(res.demoCode)
            setMode('reset')
          }
        }
      } else if (mode === 'reset') {
        if (password !== confirm) {
          setError('The two passwords do not match.')
          return
        }
        const res = await app.resetPassword(email, code, password)
        if (!res.ok) setError(res.error ?? 'Unable to reset your password.')
        else {
          setInfo(res.message ?? 'Password updated. Please sign in.')
          setMode('signin')
          setDemoCode(null)
          setCode('')
          setPassword('')
          setConfirm('')
        }
      } else if (mode === 'recovery') {
        if (password !== confirm) {
          setError('The two passwords do not match.')
          return
        }
        const res = await app.completeRecovery(password)
        if (!res.ok) setError(res.error ?? 'Unable to update your password.')
      }
    } finally {
      setBusy(false)
    }
  }

  const title: Record<Mode, string> = {
    signin: 'Welcome back',
    signup: 'Create your quiet place',
    forgot: 'Reset your password',
    reset: 'Choose a new password',
    recovery: 'Set a new password',
  }
  const subtitle: Record<Mode, string> = {
    signin: 'Sign in to continue your walk through the Word.',
    signup: 'Your progress, prayers and notes — kept safe and private.',
    forgot: 'Enter your email and we will help you get back in.',
    reset: 'Enter the 6-digit code and your new password.',
    recovery: 'You followed a reset link. Choose a new password for your account.',
  }

  return (
    <div className="relative flex min-h-dvh flex-col bg-bg">
      <div className="relative h-[38dvh] min-h-[270px] w-full overflow-hidden">
        <SacredArt variant="sunrise" className="absolute inset-0 h-full w-full" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#14261f]/45 via-transparent to-[#14261f]/80" />
        <div className="safe-top relative flex items-center justify-between px-6 pt-4 text-white">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-white/30 bg-white/15 backdrop-blur-md">
              <Icon name="leaf" className="h-4 w-4" />
            </span>
            <span className="text-[13px] font-bold uppercase tracking-[0.32em]">{APP_NAME}</span>
          </div>
          <span className="rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-semibold tracking-wide backdrop-blur-md">
            Daily Devotional · Bible Study
          </span>
        </div>
        <div className="absolute inset-x-0 bottom-0 px-6 pb-12 text-white">
          <h1 className="max-w-[300px] font-display text-[34px] font-medium leading-[1.08] tracking-[-0.02em] text-balance">{APP_TAGLINE}</h1>
        </div>
      </div>

      <div className="relative -mt-7 flex-1 rounded-t-[34px] bg-bg px-6 pb-10 pt-7">
        <div className="mx-auto w-full max-w-[400px]">
          <h2 className="font-display text-[26px] font-medium leading-tight tracking-[-0.01em] text-ink">{title[mode]}</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">{subtitle[mode]}</p>

          {info && (
            <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-sage-soft px-4 py-3 text-[13px] leading-relaxed text-forest dark:text-ink">
              <Icon name="info" className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{info}</span>
            </div>
          )}
          {demoCode && (
            <div className="mt-3 rounded-2xl border border-dashed border-gold/60 bg-gold-soft px-4 py-3">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-gold">Demo reset code</p>
              <p className="mt-1 font-display text-3xl tracking-[0.3em] text-ink">{demoCode}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">Local accounts have no email server, so the code is shown here. In production with Supabase, it arrives by email.</p>
            </div>
          )}
          {error && (
            <div role="alert" className="mt-4 flex items-start gap-2.5 rounded-2xl bg-rose-soft px-4 py-3 text-[13px] leading-relaxed text-rose">
              <Icon name="alert-circle" className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={submit} className="mt-5 space-y-3.5" noValidate>
            {mode === 'signup' && (
              <Field label="Your name">
                <input
                  className={inputClass}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Grace Mensah"
                  autoComplete="name"
                  maxLength={60}
                />
              </Field>
            )}
            {mode !== 'recovery' && (
              <Field label="Email address">
                <input
                  className={inputClass}
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  inputMode="email"
                />
              </Field>
            )}
            {mode === 'reset' && (
              <Field label="6-digit reset code" hint="Shown above in demo mode">
                <input
                  className={cx(inputClass, 'font-feature-numeric tracking-[0.3em]')}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="••••••"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                />
              </Field>
            )}
            {mode !== 'forgot' && (
              <Field label={mode === 'signin' ? 'Password' : 'New password'} hint={mode !== 'signin' ? 'At least 8 characters, with a number' : undefined}>
                <div className="relative">
                  <input
                    className={cx(inputClass, 'pr-12')}
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:bg-surface2"
                  >
                    <Icon name="eye" className="h-[18px] w-[18px]" />
                  </button>
                </div>
              </Field>
            )}
            {['signup', 'reset', 'recovery'].includes(mode) && (
              <Field label="Confirm password">
                <input
                  className={inputClass}
                  type={showPassword ? 'text' : 'password'}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="new-password"
                />
              </Field>
            )}

            {mode === 'signin' && (
              <div className="flex justify-end">
                <button type="button" onClick={() => switchMode('forgot')} className="text-[13px] font-semibold text-forest dark:text-sage">
                  Forgot password?
                </button>
              </div>
            )}

            <Button type="submit" size="lg" fullWidth loading={busy} iconRight={mode === 'signin' ? 'arrow-right' : undefined}>
              {mode === 'signin' && 'Sign in'}
              {mode === 'signup' && 'Create account'}
              {mode === 'forgot' && 'Send reset code'}
              {mode === 'reset' && 'Update password'}
              {mode === 'recovery' && 'Save new password'}
            </Button>
          </form>

          {mode === 'forgot' || mode === 'reset' ? (
            <button type="button" onClick={() => switchMode('signin')} className="mx-auto mt-4 flex items-center gap-1 text-[13px] font-semibold text-muted">
              <Icon name="arrow-left" className="h-4 w-4" /> Back to sign in
            </button>
          ) : (
            <>
              <div className="my-5 flex items-center gap-3">
                <span className="h-px flex-1 bg-line" />
                <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-faint">or</span>
                <span className="h-px flex-1 bg-line" />
              </div>
              <Button variant="secondary" size="lg" fullWidth icon="compass" onClick={app.continueGuest}>
                Continue as guest
              </Button>
              <p className="mt-2 text-center text-xs leading-relaxed text-faint">Guest progress is saved only on this device and is not synced across devices.</p>
              <p className="mt-6 text-center text-sm text-muted">
                {mode === 'signin' ? 'New to Girma? ' : 'Already have an account? '}
                <button type="button" onClick={() => switchMode(mode === 'signin' ? 'signup' : 'signin')} className="font-semibold text-forest dark:text-sage">
                  {mode === 'signin' ? 'Create an account' : 'Sign in'}
                </button>
              </p>
            </>
          )}

          <div className="mt-7 flex items-center justify-center gap-4 text-[11px] font-medium text-faint">
            <span className="inline-flex items-center gap-1"><Icon name="lock" className="h-3.5 w-3.5" /> Private by design</span>
            <span className="inline-flex items-center gap-1"><Icon name="wifi-off" className="h-3.5 w-3.5" /> Works offline</span>
            <span className="inline-flex items-center gap-1"><Icon name="book" className="h-3.5 w-3.5" /> 8 Bible versions · Public domain</span>
          </div>
        </div>
      </div>
    </div>
  )
}
