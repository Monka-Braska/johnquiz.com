import {
  useEffect,
  type ButtonHTMLAttributes,
  type ReactNode,
} from 'react'
import { cx } from '@/lib/utils'
import { Icon, type IconName } from './Icon'

/* ------------------------------- Button ------------------------------ */

type ButtonVariant = 'primary' | 'secondary' | 'soft' | 'ghost' | 'clay' | 'gold' | 'danger' | 'dark'
type ButtonSize = 'sm' | 'md' | 'lg'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  fullWidth?: boolean
  loading?: boolean
  icon?: IconName
  iconRight?: IconName
}

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-forest text-forest-ink hover:bg-forest2 active:bg-forest shadow-[0_10px_24px_-12px_rgba(31,61,50,0.7)]',
  secondary: 'bg-surface text-ink border border-line-strong hover:bg-surface2 active:bg-surface3',
  soft: 'bg-sage-soft text-forest hover:brightness-[0.97] dark:text-ink',
  ghost: 'bg-transparent text-ink2 hover:bg-surface2 active:bg-surface3',
  clay: 'bg-clay text-white hover:brightness-95 active:brightness-90',
  gold: 'bg-gold text-[#241a08] hover:brightness-95 active:brightness-90',
  danger: 'bg-rose-soft text-rose hover:brightness-95',
  dark: 'bg-ink text-bg hover:opacity-90',
}

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: 'h-9 px-3.5 text-[13px] gap-1.5 rounded-full',
  md: 'h-11 px-5 text-sm gap-2 rounded-full',
  lg: 'h-[52px] px-6 text-[15px] gap-2.5 rounded-full',
}

export function Button({
  variant = 'primary',
  size = 'md',
  fullWidth,
  loading,
  icon,
  iconRight,
  className,
  children,
  disabled,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cx(
        'tap inline-flex select-none items-center justify-center font-semibold tracking-[-0.01em] transition-all duration-200 active:scale-[0.98] disabled:opacity-50 disabled:active:scale-100',
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        fullWidth && 'w-full',
        className,
      )}
      {...rest}
    >
      {loading ? (
        <Spinner className="h-4 w-4 animate-spin" />
      ) : icon ? (
        <Icon name={icon} className={size === 'sm' ? 'h-4 w-4' : 'h-[18px] w-[18px]'} />
      ) : null}
      {children}
      {iconRight && <Icon name={iconRight} className={size === 'sm' ? 'h-4 w-4' : 'h-[18px] w-[18px]'} />}
    </button>
  )
}

export function Spinner({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.2" strokeWidth="2.5" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  )
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  name: IconName
  label: string
  variant?: 'soft' | 'ghost' | 'surface' | 'glass'
  size?: 'sm' | 'md' | 'lg'
  filled?: boolean
  active?: boolean
}

export function IconButton({ name, label, variant = 'soft', size = 'md', filled, active, className, ...rest }: IconButtonProps) {
  const sizes = { sm: 'h-8 w-8', md: 'h-10 w-10', lg: 'h-12 w-12' }
  const icons = { sm: 'h-4 w-4', md: 'h-[18px] w-[18px]', lg: 'h-5 w-5' }
  const variants = {
    soft: 'bg-surface2 text-ink2 hover:bg-surface3',
    ghost: 'bg-transparent text-ink2 hover:bg-surface2',
    surface: 'bg-surface text-ink border border-line hover:bg-surface2',
    glass: 'bg-black/25 text-white backdrop-blur-md hover:bg-black/35 border border-white/15',
  }
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(
        'tap inline-flex shrink-0 items-center justify-center rounded-full transition-all duration-200 active:scale-95',
        sizes[size],
        variants[variant],
        active && 'bg-forest text-forest-ink hover:bg-forest2',
        className,
      )}
      {...rest}
    >
      <Icon name={name} className={icons[size]} filled={filled} />
    </button>
  )
}

/* -------------------------------- Card ------------------------------- */

export function Card({
  children,
  className,
  onClick,
  as = 'div',
}: {
  children: ReactNode
  className?: string
  onClick?: () => void
  as?: 'div' | 'button' | 'article' | 'section'
}) {
  const classes = cx('rounded-[26px] bg-surface shadow-card border border-line/60', className)
  if (as === 'button' || onClick) {
    return (
      <button type="button" onClick={onClick} className={cx(classes, 'tap w-full text-left transition-transform duration-200 active:scale-[0.985]')}>
        {children}
      </button>
    )
  }
  const Tag = as
  return <Tag className={classes}>{children}</Tag>
}

/* ------------------------------- Badge ------------------------------- */

type BadgeTone = 'neutral' | 'sage' | 'gold' | 'clay' | 'forest' | 'rose' | 'sky' | 'outline'

const BADGE_TONES: Record<BadgeTone, string> = {
  neutral: 'bg-surface2 text-ink2',
  sage: 'bg-sage-soft text-forest dark:text-ink',
  gold: 'bg-gold-soft text-gold',
  clay: 'bg-clay-soft text-clay',
  forest: 'bg-forest text-forest-ink',
  rose: 'bg-rose-soft text-rose',
  sky: 'bg-sky-soft text-sky',
  outline: 'border border-line-strong text-ink2',
}

export function Badge({ children, tone = 'neutral', className, icon }: { children: ReactNode; tone?: BadgeTone; className?: string; icon?: IconName }) {
  return (
    <span className={cx('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none tracking-wide', BADGE_TONES[tone], className)}>
      {icon && <Icon name={icon} className="h-3 w-3" />}
      {children}
    </span>
  )
}

/* ----------------------------- Progress ------------------------------ */

export function ProgressBar({
  value,
  className,
  barClassName,
  tone = 'forest',
}: {
  value: number
  className?: string
  barClassName?: string
  tone?: 'forest' | 'gold' | 'clay' | 'sage' | 'cream'
}) {
  const pct = Math.max(0, Math.min(100, value))
  const tones = {
    forest: 'bg-forest',
    gold: 'bg-gold',
    clay: 'bg-clay',
    sage: 'bg-sage',
    cream: 'bg-[#F3E7CF]',
  }
  return (
    <div
      className={cx('h-2 w-full overflow-hidden rounded-full bg-surface3', className)}
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div className={cx('h-full rounded-full transition-[width] duration-700 ease-out', tones[tone], barClassName)} style={{ width: `${pct}%` }} />
    </div>
  )
}

export function ProgressRing({
  value,
  size = 72,
  stroke = 6,
  className,
  trackClassName,
  children,
  label,
}: {
  value: number
  size?: number
  stroke?: number
  className?: string
  trackClassName?: string
  children?: ReactNode
  label?: string
}) {
  const pct = Math.max(0, Math.min(100, value))
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const offset = c * (1 - pct / 100)
  return (
    <div className={cx('relative inline-flex shrink-0 items-center justify-center', className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" role="img" aria-label={label ?? `${Math.round(pct)}%`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className={cx('stroke-current opacity-15', trackClassName)} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          stroke="currentColor"
          strokeDasharray={c}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 700ms cubic-bezier(0.22,1,0.36,1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">{children}</div>
    </div>
  )
}

/* ------------------------------ Tabs --------------------------------- */

export interface TabOption<T extends string> {
  value: T
  label: string
  icon?: IconName
  count?: number
}

export function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  className,
  scrollable,
  size = 'md',
}: {
  options: TabOption<T>[]
  value: T
  onChange: (value: T) => void
  className?: string
  scrollable?: boolean
  size?: 'sm' | 'md'
}) {
  return (
    <div
      role="tablist"
      className={cx(
        'no-scrollbar flex gap-1 rounded-full bg-surface2 p-1',
        scrollable ? 'overflow-x-auto' : '',
        className,
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={cx(
              'tap inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full font-semibold transition-all duration-200',
              size === 'sm' ? 'h-8 px-3 text-xs' : 'h-9 px-3.5 text-[13px]',
              active ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink2',
            )}
          >
            {opt.icon && <Icon name={opt.icon} className="h-3.5 w-3.5" />}
            {opt.label}
            {typeof opt.count === 'number' && (
              <span className={cx('rounded-full px-1.5 py-0.5 text-[10px] leading-none', active ? 'bg-forest text-forest-ink' : 'bg-surface3 text-muted')}>
                {opt.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

/* ------------------------------ Switch ------------------------------- */

export function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cx(
        'tap relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors duration-200 disabled:opacity-40',
        checked ? 'bg-forest' : 'bg-surface3',
      )}
    >
      <span
        className={cx(
          'inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200',
          checked ? 'translate-x-6' : 'translate-x-1',
        )}
      />
    </button>
  )
}

/* ----------------------------- EmptyState ---------------------------- */

export function EmptyState({
  icon = 'leaf',
  title,
  message,
  action,
  className,
}: {
  icon?: IconName
  title: string
  message?: string
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cx('flex flex-col items-center justify-center rounded-[26px] border border-dashed border-line-strong px-6 py-10 text-center', className)}>
      <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-sage-soft text-forest dark:text-ink">
        <Icon name={icon} className="h-6 w-6" />
      </div>
      <h3 className="font-display text-lg font-medium text-ink">{title}</h3>
      {message && <p className="mt-1.5 max-w-[260px] text-sm leading-relaxed text-muted">{message}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

/* ------------------------------ Sheet -------------------------------- */

export function Sheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
}: {
  open: boolean
  onClose: () => void
  title?: string
  subtitle?: string
  children: ReactNode
  footer?: ReactNode
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Close" className="absolute inset-0 bg-black/45 backdrop-blur-[2px] animate-fade-in" onClick={onClose} />
      <div className="relative flex max-h-[90dvh] w-full max-w-[480px] flex-col rounded-t-[30px] border border-line bg-surface shadow-float animate-slide-up">
        <div className="mx-auto mt-3 h-1.5 w-10 shrink-0 rounded-full bg-surface3" />
        {(title || subtitle) && (
          <div className="flex items-start justify-between gap-3 px-5 pb-2 pt-4">
            <div>
              {title && <h2 className="font-display text-[22px] font-medium leading-tight text-ink">{title}</h2>}
              {subtitle && <p className="mt-1 text-[13px] leading-relaxed text-muted">{subtitle}</p>}
            </div>
            <IconButton name="x" label="Close" variant="soft" size="sm" onClick={onClose} />
          </div>
        )}
        <div className="no-scrollbar flex-1 overflow-y-auto px-5 pb-5 pt-2">{children}</div>
        {footer && <div className="safe-bottom border-t border-line px-5 pb-4 pt-3">{footer}</div>}
      </div>
    </div>
  )
}

/* --------------------------- Section header -------------------------- */

export function SectionHeader({
  title,
  subtitle,
  actionLabel,
  onAction,
  className,
}: {
  title: string
  subtitle?: string
  actionLabel?: string
  onAction?: () => void
  className?: string
}) {
  return (
    <div className={cx('mb-3 flex items-end justify-between gap-3', className)}>
      <div>
        <h2 className="font-display text-[21px] font-medium leading-tight tracking-[-0.01em] text-ink">{title}</h2>
        {subtitle && <p className="mt-0.5 text-[13px] text-muted">{subtitle}</p>}
      </div>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="tap inline-flex shrink-0 items-center gap-0.5 pb-0.5 text-[13px] font-semibold text-forest dark:text-sage"
        >
          {actionLabel}
          <Icon name="chevron-right" className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  )
}

/* ------------------------------ Page header -------------------------- */

export function PageHeader({
  title,
  subtitle,
  onBack,
  right,
  className,
}: {
  title: string
  subtitle?: string
  onBack?: () => void
  right?: ReactNode
  className?: string
}) {
  return (
    <header className={cx('safe-top sticky top-0 z-30 bg-bg/85 backdrop-blur-xl', className)}>
      <div className="flex items-center gap-3 px-5 py-3.5">
        {onBack && <IconButton name="arrow-left" label="Go back" variant="surface" size="md" onClick={onBack} />}
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-[22px] font-medium leading-tight tracking-[-0.01em] text-ink">{title}</h1>
          {subtitle && <p className="truncate text-xs text-muted">{subtitle}</p>}
        </div>
        {right && <div className="flex shrink-0 items-center gap-2">{right}</div>}
      </div>
    </header>
  )
}

/* ------------------------------ Divider ------------------------------ */

export function Divider({ className, label }: { className?: string; label?: string }) {
  if (label) {
    return (
      <div className={cx('flex items-center gap-3', className)}>
        <span className="h-px flex-1 bg-line" />
        <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-faint">{label}</span>
        <span className="h-px flex-1 bg-line" />
      </div>
    )
  }
  return <hr className={cx('border-line', className)} />
}

/* ------------------------------ Field -------------------------------- */

export function Field({
  label,
  hint,
  error,
  children,
  className,
}: {
  label: string
  hint?: string
  error?: string
  children: ReactNode
  className?: string
}) {
  return (
    <label className={cx('block', className)}>
      <span className="mb-1.5 flex items-baseline justify-between gap-2">
        <span className="text-[13px] font-semibold text-ink2">{label}</span>
        {hint && <span className="text-[11px] text-faint">{hint}</span>}
      </span>
      {children}
      {error && <span className="mt-1 block text-xs text-rose">{error}</span>}
    </label>
  )
}

export const inputClass =
  'w-full rounded-2xl border border-line-strong bg-surface px-4 py-3 text-[15px] text-ink placeholder:text-faint transition-colors focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15'
