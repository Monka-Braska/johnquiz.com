import { cx } from '@/lib/utils'
import { Icon, type IconName } from '@/components/ui/Icon'

export interface NavItem {
  label: string
  path: string
  icon: IconName
  match: string[]
}

export const NAV_ITEMS: NavItem[] = [
  { label: 'Home', path: '/home', icon: 'home', match: ['/home', '/devotional', '/prayer', '/growth', '/notifications', '/bookmarks', '/notes', '/history'] },
  { label: 'Bible', path: '/bible', icon: 'book', match: ['/bible'] },
  { label: 'Plans', path: '/plans', icon: 'map', match: ['/plans'] },
  { label: 'Quizzes', path: '/quizzes', icon: 'help', match: ['/quizzes'] },
  { label: 'Profile', path: '/profile', icon: 'user', match: ['/profile', '/settings', '/achievements'] },
]

export function isTabActive(path: string): boolean {
  return NAV_ITEMS.some((item) => item.match.some((m) => path === m || path.startsWith(`${m}/`)))
}

export function BottomNav({ path, onNavigate }: { path: string; onNavigate: (to: string) => void }) {
  return (
    <nav
      aria-label="Primary"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      <div className="pointer-events-auto flex w-full max-w-[456px] items-center gap-0.5 rounded-[28px] border border-line bg-surface/95 px-2 py-2 shadow-float backdrop-blur-xl">
        {NAV_ITEMS.map((item) => {
          const active = item.match.some((m) => path === m || path.startsWith(`${m}/`))
          return (
            <button
              key={item.path}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => onNavigate(item.path)}
              className={cx(
                'tap group relative flex flex-1 flex-col items-center justify-center gap-0.5 rounded-[22px] py-2 transition-all duration-300',
                active ? 'bg-forest text-forest-ink shadow-[0_8px_20px_-10px_rgba(31,61,50,0.8)]' : 'text-muted hover:text-ink',
              )}
            >
              <Icon name={item.icon} className="h-[21px] w-[21px]" strokeWidth={active ? 2 : 1.7} />
              <span className={cx('text-[10px] leading-none tracking-wide', active ? 'font-semibold' : 'font-medium')}>{item.label}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
