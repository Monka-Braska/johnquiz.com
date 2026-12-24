import { BIBLE_VERSIONS, getBibleVersion } from '@/lib/bible'
import type { BibleVersionId } from '@/types'
import { cx } from '@/lib/utils'
import { Icon } from '@/components/ui/Icon'
import { Button, Sheet } from '@/components/ui/primitives'

export function VersionPickerSheet({
  open,
  onClose,
  current,
  onSelect,
  onAbout,
}: {
  open: boolean
  onClose: () => void
  current: BibleVersionId
  onSelect: (code: BibleVersionId) => void
  onAbout?: () => void
}) {
  const active = getBibleVersion(current)
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Bible version"
      subtitle="Every version is bundled and works fully offline. Your choice is remembered."
      footer={
        onAbout ? (
          <div className="flex items-center justify-between gap-3">
            <p className="min-w-0 text-[11.5px] leading-snug text-faint">
              Current: <span className="font-semibold text-ink2">{active.name}</span>
            </p>
            <Button
              size="sm"
              variant="secondary"
              icon="book-open"
              onClick={() => {
                onClose()
                onAbout()
              }}
            >
              About versions
            </Button>
          </div>
        ) : undefined
      }
    >
      <div className="space-y-2">
        {BIBLE_VERSIONS.map((version) => {
          const selected = version.code === current
          return (
            <button
              key={version.code}
              type="button"
              onClick={() => {
                onSelect(version.code)
                onClose()
              }}
              className={cx(
                'tap flex w-full items-center gap-3 rounded-2xl border px-3.5 py-3 text-left transition-colors',
                selected ? 'border-forest bg-sage-soft/60' : 'border-line bg-surface hover:bg-surface2',
              )}
              aria-pressed={selected}
            >
              <span
                className={cx(
                  'flex h-10 w-12 shrink-0 items-center justify-center rounded-xl text-[11px] font-bold uppercase tracking-wide',
                  selected ? 'bg-forest text-forest-ink' : 'bg-surface2 text-ink2',
                )}
              >
                {version.shortName}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14.5px] font-semibold leading-snug text-ink">{version.name}</span>
                <span className="block text-[11.5px] text-muted">
                  {version.language} · {version.year} · {version.license}
                </span>
              </span>
              {selected && <Icon name="check-circle" className="h-5 w-5 shrink-0 text-forest dark:text-sage" />}
            </button>
          )
        })}
      </div>
    </Sheet>
  )
}
