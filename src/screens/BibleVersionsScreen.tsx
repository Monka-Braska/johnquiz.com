import { useApp } from '@/store/AppStore'
import { navigate } from '@/lib/router'
import { BIBLE_VERSIONS, getBibleVersion } from '@/lib/bible'
import { cx } from '@/lib/utils'
import { Icon } from '@/components/ui/Icon'
import { Badge, Button, Card, PageHeader } from '@/components/ui/primitives'

export function BibleVersionsScreen() {
  const app = useApp()
  const current = app.data.settings.translation
  const active = getBibleVersion(current)

  const choose = (code: (typeof BIBLE_VERSIONS)[number]['code']) => {
    app.updateSettings({ translation: code })
    app.pushToast({
      title: 'Bible version changed',
      message: `${getBibleVersion(code).name} is now your reading and search version.`,
      tone: 'success',
      icon: 'book-open',
    })
  }

  return (
    <div className="min-h-dvh bg-bg pb-spotify-safe">
      <PageHeader
        title="About / Bible versions"
        subtitle="Public-domain texts bundled for offline use"
        onBack={() => navigate(-1)}
      />

      <main className="mx-auto w-full max-w-[520px] space-y-4 px-5 pt-3">
        <Card className="p-4">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sage-soft text-forest dark:text-ink">
              <Icon name="wifi-off" className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-semibold text-ink">Offline by design</p>
              <p className="mt-0.5 text-[12.5px] leading-relaxed text-muted">
                All {BIBLE_VERSIONS.length} versions are stored inside the app. Reading, search and switching versions make no network call. Each version keeps its own book names, chapter numbers and verse order.
              </p>
            </div>
          </div>
        </Card>

        <div className="space-y-3">
          {BIBLE_VERSIONS.map((version) => {
            const selected = version.code === current
            return (
              <Card key={version.code} className={cx('p-4', selected && 'border-forest/40 bg-sage-soft/35')}>
                <div className="flex items-start gap-3">
                  <span
                    className={cx(
                      'flex h-11 w-14 shrink-0 items-center justify-center rounded-2xl text-[11px] font-bold uppercase tracking-wide',
                      selected ? 'bg-forest text-forest-ink' : 'bg-surface2 text-ink2',
                    )}
                  >
                    {version.shortName}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-[18px] font-medium leading-tight text-ink">{version.name}</h2>
                      {selected && <Badge tone="sage">Current</Badge>}
                    </div>
                    <p className="mt-0.5 text-[12px] text-muted">
                      {version.language} · {version.year} · {version.books} books · {version.chapters.toLocaleString()} chapters
                    </p>
                  </div>
                </div>

                <dl className="mt-3 space-y-2 border-t border-line pt-3 text-[12.5px] leading-relaxed">
                  <div className="flex gap-2">
                    <dt className="w-16 shrink-0 font-semibold text-faint">Source</dt>
                    <dd className="min-w-0 flex-1 text-ink2">
                      {version.source}
                      {version.sourceUrl && (
                        <>
                          {' · '}
                          <a
                            href={version.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-semibold text-forest underline decoration-forest/30 underline-offset-2 dark:text-sage"
                          >
                            Visit source
                          </a>
                        </>
                      )}
                    </dd>
                  </div>
                  <div className="flex gap-2">
                    <dt className="w-16 shrink-0 font-semibold text-faint">Licence</dt>
                    <dd className="min-w-0 flex-1 text-ink2">
                      <span className="font-semibold text-ink">{version.license}.</span> {version.licenseNote}
                    </dd>
                  </div>
                </dl>

                <div className="mt-3 flex justify-end">
                  <Button
                    size="sm"
                    variant={selected ? 'secondary' : 'primary'}
                    icon={selected ? 'check' : 'book-open'}
                    disabled={selected}
                    onClick={() => choose(version.code)}
                  >
                    {selected ? 'In use' : 'Use this version'}
                  </Button>
                </div>
              </Card>
            )
          })}
        </div>

        <p className="px-1 text-center text-[11.5px] leading-relaxed text-faint">
          Only public-domain translations are included. Copyrighted versions such as NIV, ESV, NKJV, NLT, CSB and NASB are not bundled. Current version: {active.name} ({active.code}).
        </p>
      </main>
    </div>
  )
}
