import { useApp } from '@/store/AppStore'
import { cx } from '@/lib/utils'
import { Icon, type IconName } from '@/components/ui/Icon'

const TONE_STYLES = {
  default: 'bg-forest text-forest-ink border-white/10',
  success: 'bg-forest text-forest-ink border-white/10',
  achievement: 'bg-[#2a2317] text-[#F6E7C6] border-gold/40 dark:bg-[#2a2317]',
  error: 'bg-rose text-white border-white/10',
}

export function ToastHost() {
  const { toasts, dismissToast } = useApp()
  if (toasts.length === 0) return null
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[95] flex justify-center px-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
      <div className="flex w-full max-w-[456px] flex-col gap-2">
        {toasts.map((toast) => (
          <button
            key={toast.id}
            type="button"
            onClick={() => dismissToast(toast.id)}
            className={cx(
              'pointer-events-auto flex w-full items-start gap-3 rounded-[22px] border px-4 py-3 text-left shadow-float animate-[fade-up_0.35s_cubic-bezier(0.22,1,0.36,1)_both]',
              TONE_STYLES[toast.tone],
            )}
          >
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10">
              <Icon name={(toast.icon ?? (toast.tone === 'achievement' ? 'award' : toast.tone === 'error' ? 'alert-circle' : 'bell')) as IconName} className="h-4 w-4" />
            </span>
            <span className="min-w-0 flex-1">
              {toast.title && <span className="block text-[13px] font-bold leading-snug">{toast.title}</span>}
              <span className="block text-[13px] leading-relaxed opacity-90">{toast.message}</span>
            </span>
            <Icon name="x" className="mt-1 h-4 w-4 shrink-0 opacity-60" />
          </button>
        ))}
      </div>
    </div>
  )
}
