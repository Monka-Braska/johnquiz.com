import { useEffect, useRef, useState, type FormEvent } from 'react'
import { navigate } from '@/lib/router'
import { cx } from '@/lib/utils'
import { parseReference, formatReferenceLabel, getBibleVersion, searchBible, type BibleSearchHit } from '@/lib/bible'
import { useApp } from '@/store/AppStore'
import type { Testament } from '@/types'
import { Icon } from '@/components/ui/Icon'
import { Button, Card, EmptyState, IconButton, SegmentedTabs, Spinner } from '@/components/ui/primitives'

const SUGGESTIONS = ['love', 'peace', 'shepherd', 'grace', 'fear not', 'living water', 'light', 'hope']

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function HighlightedText({ text, query }: { text: string; query: string }) {
  const phrase = query.trim()
  if (!phrase) return <>{text}</>
  const words = phrase.split(/\s+/).filter((w) => w.length >= 2).map(escapeRegExp)
  if (words.length === 0) return <>{text}</>
  const regex = new RegExp(`(${words.join('|')})`, 'gi')
  const parts = text.split(regex)
  return (
    <>
      {parts.map((part, i) =>
        regex.test(part) ? (
          <mark key={i} className="rounded bg-gold-soft px-0.5 text-ink">
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  )
}

export function BibleSearchScreen() {
  const app = useApp()
  const version = app.data.settings.translation
  const versionInfo = getBibleVersion(version)
  const [query, setQuery] = useState('')
  const [submitted, setSubmitted] = useState('')
  const [testament, setTestament] = useState<Testament | 'ALL'>('ALL')
  const [results, setResults] = useState<BibleSearchHit[]>([])
  const [searching, setSearching] = useState(false)
  const [progress, setProgress] = useState<{ loaded: number; total: number } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const runId = useRef(0)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const parsedRef = parseReference(submitted)
  const refLabel = parsedRef ? formatReferenceLabel(parsedRef) : null

  const runSearch = async (raw: string, scope: Testament | 'ALL') => {
    const text = raw.trim()
    setSubmitted(text)
    setError(null)
    if (text.length < 2) {
      setResults([])
      setSearching(false)
      setProgress(null)
      return
    }
    const id = ++runId.current
    setSearching(true)
    setResults([])
    setProgress({ loaded: 0, total: 66 })
    try {
      const hits = await searchBible(text, {
        testament: scope,
        version,
        limit: 120,
        onProgress: (loaded, total) => {
          if (runId.current === id) setProgress({ loaded, total })
        },
      })
      if (runId.current === id) setResults(hits)
    } catch (err) {
      if (runId.current === id) setError(err instanceof Error ? err.message : 'Search failed. Please try again.')
    } finally {
      if (runId.current === id) {
        setSearching(false)
        setProgress(null)
      }
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    void runSearch(query, testament)
  }

  const changeTestament = (next: Testament | 'ALL') => {
    setTestament(next)
    if (submitted.trim().length >= 2) void runSearch(submitted, next)
  }

  const openReference = () => {
    if (!parsedRef) return
    navigate(`/bible/read/${parsedRef.bookId}/${parsedRef.chapter}${parsedRef.verseStart ? `?verse=${parsedRef.verseStart}` : ''}`)
  }

  return (
    <div className="min-h-dvh bg-bg pb-spotify-safe">
      <header className="safe-top sticky top-0 z-30 border-b border-line/60 bg-bg/90 backdrop-blur-xl">
        <div className="mx-auto w-full max-w-[520px] px-4 pb-3 pt-3.5">
          <div className="flex items-center gap-2">
            <IconButton name="arrow-left" label="Back" variant="surface" onClick={() => navigate('/bible')} />
            <form onSubmit={submit} className="relative min-w-0 flex-1">
              <Icon name="search" className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-faint" />
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search words, verses or references…"
                aria-label="Search the Bible"
                className="h-11 w-full rounded-full border border-line-strong bg-surface pl-11 pr-4 text-[15px] text-ink placeholder:text-faint focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15"
              />
            </form>
          </div>
          <SegmentedTabs<Testament | 'ALL'>
            className="mt-3"
            size="sm"
            value={testament}
            onChange={changeTestament}
            options={[
              { value: 'ALL', label: 'All books' },
              { value: 'OT', label: 'Old Testament' },
              { value: 'NT', label: 'New Testament' },
            ]}
          />
          <p className="mt-2 px-1 text-[11px] text-faint">
            Searching {versionInfo.name} ({versionInfo.code}) · offline
          </p>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[520px] space-y-4 px-5 pt-4">
        {!submitted && (
          <>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-faint">Try searching for</p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => {
                      setQuery(s)
                      void runSearch(s, testament)
                    }}
                    className="tap rounded-full border border-line bg-surface px-3.5 py-1.5 text-[13px] font-medium text-ink2 shadow-card hover:bg-surface2"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
            <Card className="flex items-start gap-3.5 p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sage-soft text-forest dark:text-ink">
                <Icon name="compass" className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[14px] font-semibold text-ink">Search by reference too</p>
                <p className="mt-0.5 text-[13px] leading-relaxed text-muted">
                  Type a reference like “John 3:16”, “Psalm 23”, or “Romans 8:28-30” to jump straight to the passage.
                </p>
              </div>
            </Card>
          </>
        )}

        {searching && (
          <div className="rounded-[24px] border border-line bg-surface p-5">
            <div className="flex items-center gap-2.5 text-sm text-ink2">
              <Spinner className="h-4 w-4 animate-spin text-forest dark:text-sage" />
              <span>Searching all 66 books…</span>
            </div>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-surface3">
              <div
                className="h-full rounded-full bg-forest transition-[width] duration-200"
                style={{ width: `${progress ? Math.round((progress.loaded / Math.max(1, progress.total)) * 100) : 8}%` }}
              />
            </div>
            <p className="mt-2 text-[11px] text-faint">
              {progress ? `${progress.loaded} of ${progress.total} books checked` : 'Opening the library…'}
            </p>
          </div>
        )}

        {error && (
          <div className="rounded-2xl border border-rose/30 bg-rose-soft p-4 text-sm font-medium text-rose">{error}</div>
        )}

        {!searching && submitted && (
          <>
            {parsedRef && refLabel && (
              <Card className="flex items-center gap-3.5 border-forest/20 bg-sage-soft/50 p-4" onClick={openReference}>
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-forest text-forest-ink">
                  <Icon name="book-open" className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">Go to passage</p>
                  <p className="font-display text-[19px] font-medium leading-tight text-ink">{refLabel}</p>
                </div>
                <Icon name="arrow-right" className="h-5 w-5 shrink-0 text-forest dark:text-sage" />
              </Card>
            )}

            {!searching && results.length > 0 && (
              <p className="text-[12px] font-medium text-muted">
                {results.length >= 120 ? 'Showing the first 120' : results.length} result{results.length === 1 ? '' : 's'} for “{submitted}”
                {testament !== 'ALL' ? ` in the ${testament === 'OT' ? 'Old' : 'New'} Testament` : ''} · {versionInfo.code}
              </p>
            )}

            {results.length === 0 && submitted.trim().length >= 2 && !searching && (
              <EmptyState
                icon="search"
                title="No verses found"
                message="Try a shorter word, check the spelling, or search a different testament."
                action={
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setQuery('')
                      setSubmitted('')
                      setResults([])
                    }}
                  >
                    Clear search
                  </Button>
                }
              />
            )}

            <div className="space-y-2.5">
              {results.map((hit) => (
                <button
                  key={`${hit.bookId}:${hit.chapter}:${hit.verse}`}
                  type="button"
                  onClick={() => navigate(`/bible/read/${hit.bookId}/${hit.chapter}?verse=${hit.verse}`)}
                  className={cx(
                    'tap block w-full rounded-[22px] border border-line bg-surface p-4 text-left shadow-card transition-transform active:scale-[0.99]',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-[15px] font-medium text-forest dark:text-sage">
                      {hit.bookName} {hit.chapter}:{hit.verse}
                    </span>
                    <Icon name="chevron-right" className="h-4 w-4 shrink-0 text-faint" />
                  </div>
                  <p className="mt-1.5 font-scripture text-[16px] leading-[1.7] text-ink2">
                    <HighlightedText text={hit.text} query={submitted} />
                  </p>
                </button>
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  )
}
