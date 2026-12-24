import { useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from '@/store/AppStore'
import { navigate, useRoute } from '@/lib/router'
import { cx } from '@/lib/utils'
import { BOOKS, BOOK_BY_ID, displayBookName, getBibleVersion, getLoadedBook, loadBook } from '@/lib/bible'
import { VersionPickerSheet } from '@/components/bible/VersionPickerSheet'
import { FONT_SCALE_LABEL, FONT_SCALE_ORDER, FONT_SCALE_PX, highlightVerseClass } from '@/lib/reading'
import type { Book, HighlightColor } from '@/types'
import { Icon } from '@/components/ui/Icon'
import { Button, IconButton, Sheet, Spinner } from '@/components/ui/primitives'
import { VerseActionSheet, type VerseSheetTarget } from '@/components/VerseActionSheet'

export function BibleReaderScreen() {
  const app = useApp()
  const route = useRoute()
  const bookId = route.segments[2] ?? 'john'
  const chapterParam = Number(route.segments[3] ?? '1')
  const meta = BOOK_BY_ID.get(bookId)
  const chapter = Number.isFinite(chapterParam) ? Math.max(1, Math.min(chapterParam, meta?.chapters ?? 1)) : 1
  const focusVerse = Number(route.query.get('verse') ?? '0') || 0
  const versionCode = app.data.settings.translation
  const versionInfo = getBibleVersion(versionCode)

  const [book, setBook] = useState<Book | null>(() => getLoadedBook(bookId, versionCode) ?? null)
  const [loading, setLoading] = useState(!getLoadedBook(bookId, versionCode))
  const [error, setError] = useState<string | null>(null)
  const [sheetTarget, setSheetTarget] = useState<VerseSheetTarget | null>(null)
  const [chapterPickerOpen, setChapterPickerOpen] = useState(false)
  const [pickerBook, setPickerBook] = useState(bookId)
  const [displayOpen, setDisplayOpen] = useState(false)
  const [selectedVerse, setSelectedVerse] = useState<number | null>(null)
  const [versionPickerOpen, setVersionPickerOpen] = useState(false)
  const verseRefs = useRef<Record<number, HTMLButtonElement | null>>({})

  // Load the requested book in the active version.
  useEffect(() => {
    let cancelled = false
    const cached = getLoadedBook(bookId, versionCode)
    if (cached) {
      setBook(cached)
      setLoading(false)
      setError(null)
      return
    }
    setBook(null)
    setLoading(true)
    setError(null)
    loadBook(bookId, versionCode)
      .then((b) => {
        if (!cancelled) setBook(b)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to open this book.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [bookId, versionCode])

  // Persist reading position + recent passage.
  useEffect(() => {
    if (!meta) return
    app.setReaderPosition(bookId, chapter)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookId, chapter])

  // Scroll to the focused verse once the chapter is rendered.
  useEffect(() => {
    if (loading || !focusVerse) return
    const timer = window.setTimeout(() => {
      verseRefs.current[focusVerse]?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 120)
    return () => window.clearTimeout(timer)
  }, [loading, focusVerse, bookId, chapter])

  // Keyboard navigation between chapters.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (e.key === 'ArrowLeft' && chapter > 1) navigate(`/bible/read/${bookId}/${chapter - 1}`, { replace: true })
      if (e.key === 'ArrowRight' && meta && chapter < meta.chapters) navigate(`/bible/read/${bookId}/${chapter + 1}`, { replace: true })
      if (e.key === 'Escape') navigate('/bible')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [bookId, chapter, meta])

  const highlightByVerse = useMemo(() => {
    const map = new Map<number, HighlightColor>()
    for (const h of app.data.highlights) {
      if (h.bookId === bookId && h.chapter === chapter) map.set(h.verse, h.color)
    }
    return map
  }, [app.data.highlights, bookId, chapter])

  const bookmarkedVerses = useMemo(() => {
    const set = new Set<number>()
    for (const b of app.data.bookmarks) {
      if (b.bookId === bookId && b.chapter === chapter && b.verse) set.add(b.verse)
    }
    return set
  }, [app.data.bookmarks, bookId, chapter])

  const noteVerses = useMemo(() => {
    const set = new Set<number>()
    for (const n of app.data.notes) {
      if (n.bookId === bookId && n.chapter === chapter && n.verse) set.add(n.verse)
    }
    return set
  }, [app.data.notes, bookId, chapter])

  const todayChapterIds = new Set(app.data.activity[app.todayKey]?.chapterIds ?? [])
  const readToday = todayChapterIds.has(`${bookId}:${chapter}`)
  const settings = app.data.settings
  const fontPx = FONT_SCALE_PX[settings.fontScale]
  const bookName = displayBookName(bookId, true)
  const chapterVerses = book?.chapters[chapter - 1] ?? []
  const focusedVerseNumber = selectedVerse ?? focusVerse

  if (!meta) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-[520px] flex-col items-center justify-center gap-4 px-6 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-rose-soft text-rose">
          <Icon name="alert-circle" className="h-6 w-6" />
        </div>
        <h1 className="font-display text-[24px] font-medium text-ink">Book not found</h1>
        <p className="text-sm text-muted">That book isn’t part of the Bible library.</p>
        <Button onClick={() => navigate('/bible')}>Back to Bible</Button>
      </div>
    )
  }

  const goToChapter = (bId: string, ch: number) => {
    setChapterPickerOpen(false)
    setSelectedVerse(null)
    navigate(`/bible/read/${bId}/${ch}`)
  }

  const openPicker = () => {
    setPickerBook(bookId)
    setChapterPickerOpen(true)
  }

  const pickerMeta = BOOK_BY_ID.get(pickerBook) ?? meta

  const markRead = () => {
    const added = app.markChapterRead(bookId, chapter)
    app.pushToast(
      added
        ? { title: 'Chapter marked as read', message: `${bookName} ${chapter} added to today’s reading.`, tone: 'success', icon: 'check-circle' }
        : { message: 'You already marked this chapter as read today.', tone: 'default', icon: 'info' },
    )
  }

  const prevBook = meta.order > 1 ? BOOKS[meta.order - 2] : null
  const nextBook = meta.order < BOOKS.length ? BOOKS[meta.order] : null

  return (
    <div className="relative min-h-dvh bg-bg">
      {/* Header */}
      <header className="safe-top sticky top-0 z-30 border-b border-line/60 bg-bg/90 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-[520px] items-center gap-2 px-4 py-3">
          <IconButton name="arrow-left" label="Back to Bible" variant="surface" onClick={() => navigate('/bible')} />
          <div className="min-w-0 flex-1">
            <button type="button" onClick={openPicker} className="tap block w-full rounded-xl px-2 text-left">
              <h1 className="truncate font-display text-[21px] font-medium leading-tight tracking-[-0.01em] text-ink">
                {bookName} {chapter}
              </h1>
            </button>
            <button
              type="button"
              onClick={() => setVersionPickerOpen(true)}
              className="tap inline-flex max-w-full items-center gap-1 rounded-xl px-2 text-left text-[11px] font-medium uppercase tracking-[0.1em] text-muted hover:text-ink"
              aria-label={`Bible version: ${versionInfo.name}. Change version`}
            >
              <span className="truncate">{versionInfo.name}</span>
              <Icon name="chevron-down" className="h-3 w-3 shrink-0" />
            </button>
          </div>
          <IconButton name="search" label="Search the Bible" variant="soft" onClick={() => navigate('/bible/search')} />
          <IconButton name="type" label="Reading settings" variant="soft" onClick={() => setDisplayOpen(true)} />
        </div>
      </header>

      <main className="mx-auto w-full max-w-[520px] px-5 pb-spotify-safe pt-5">
        {/* Chapter heading */}
        <div className="mb-5 text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-faint">
            {meta.testament === 'OT' ? 'Old Testament' : 'New Testament'} · {meta.name}
          </p>
          <h2 className="mt-1 font-display text-[30px] font-medium leading-tight tracking-[-0.02em] text-ink">
            {bookName} {chapter}
          </h2>
          <div className="mx-auto mt-3 h-px w-16 bg-line-strong" />
        </div>

        {loading && (
          <div className="flex flex-col items-center gap-3 py-16 text-muted">
            <Spinner className="h-6 w-6 animate-spin" />
            <p className="text-sm">Opening {bookName}…</p>
          </div>
        )}

        {error && (
          <div className="rounded-3xl border border-rose/30 bg-rose-soft p-5 text-center">
            <p className="text-sm font-medium text-rose">{error}</p>
            <div className="mt-3 flex justify-center">
              <Button size="sm" variant="secondary" onClick={() => goToChapter(bookId, chapter)}>
                Try again
              </Button>
            </div>
          </div>
        )}

        {!loading && !error && (
          <article className="space-y-0.5">
            {chapterVerses.map((text, index) => {
              if (!text) return null
              const verse = index + 1
              const highlight = highlightByVerse.get(verse)
              const active = focusedVerseNumber === verse
              return (
                <button
                  key={verse}
                  ref={(el) => {
                    verseRefs.current[verse] = el
                  }}
                  type="button"
                  onClick={() => {
                    setSelectedVerse(verse)
                    setSheetTarget({ bookId, chapter, verse, text })
                  }}
                  className={cx(
                    'tap group flex w-full items-start gap-2.5 rounded-2xl px-2 py-1.5 text-left transition-colors',
                    highlight ? highlightVerseClass(highlight) : 'hover:bg-surface2/70',
                    active && 'ring-2 ring-forest/25',
                    settings.scriptureFont === 'serif' ? 'font-scripture' : 'font-sans',
                  )}
                  style={{ fontSize: fontPx, lineHeight: settings.scriptureFont === 'serif' ? 1.78 : 1.68 }}
                >
                  <span className="mt-[0.35em] w-6 shrink-0 text-right font-sans text-[11px] font-bold leading-none text-faint">{verse}</span>
                  <span className={cx('flex-1', highlight ? 'text-ink' : 'text-ink')}>{text}</span>
                  {(bookmarkedVerses.has(verse) || noteVerses.has(verse)) && (
                    <span className="mt-1.5 flex shrink-0 items-center gap-1 text-faint">
                      {bookmarkedVerses.has(verse) && <Icon name="bookmark" className="h-3 w-3 text-gold" filled />}
                      {noteVerses.has(verse) && <Icon name="note" className="h-3 w-3 text-forest dark:text-sage" />}
                    </span>
                  )}
                </button>
              )
            })}
          </article>
        )}

        {!loading && !error && (
          <>
            {/* Mark as read */}
            <div className="mt-7 rounded-[24px] border border-line bg-surface p-4 shadow-card">
              <div className="flex items-center gap-3">
                <div className={cx('flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl', readToday ? 'bg-forest text-forest-ink' : 'bg-sage-soft text-forest dark:text-ink')}>
                  <Icon name={readToday ? 'check' : 'book-open'} className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-semibold text-ink">{readToday ? 'Read today' : 'Finished this chapter?'}</p>
                  <p className="text-[12px] leading-snug text-muted">
                    {readToday ? 'This chapter counts toward today’s reading and streaks.' : 'Confirm when you have read it to count it in your growth.'}
                  </p>
                </div>
                <Button size="sm" variant={readToday ? 'secondary' : 'primary'} icon={readToday ? 'check' : 'check-circle'} onClick={markRead}>
                  {readToday ? 'Read' : 'Mark read'}
                </Button>
              </div>
            </div>

            {/* Prev / next chapter */}
            <nav className="mt-5 flex items-center justify-between gap-3">
              {chapter > 1 ? (
                <Button variant="secondary" icon="arrow-left" onClick={() => goToChapter(bookId, chapter - 1)}>
                  {bookName} {chapter - 1}
                </Button>
              ) : prevBook ? (
                <Button variant="secondary" icon="arrow-left" onClick={() => goToChapter(prevBook.id, prevBook.chapters)}>
                  {displayBookName(prevBook.id)} {prevBook.chapters}
                </Button>
              ) : (
                <span />
              )}
              {chapter < meta.chapters ? (
                <Button iconRight="arrow-right" onClick={() => goToChapter(bookId, chapter + 1)}>
                  {bookName} {chapter + 1}
                </Button>
              ) : nextBook ? (
                <Button iconRight="arrow-right" onClick={() => goToChapter(nextBook.id, 1)}>
                  {displayBookName(nextBook.id)} 1
                </Button>
              ) : (
                <span />
              )}
            </nav>
            <p className="mt-4 text-center text-[11px] text-faint">
              Tap any verse to highlight, bookmark, add a note, or share. · {chapterVerses.filter(Boolean).length} verses
            </p>
          </>
        )}
      </main>

      {/* Verse actions */}
      <VerseActionSheet target={sheetTarget} open={Boolean(sheetTarget)} onClose={() => setSheetTarget(null)} />

      {/* Chapter picker */}
      <Sheet open={chapterPickerOpen} onClose={() => setChapterPickerOpen(false)} title="Choose a chapter" subtitle={`${pickerMeta.name} · ${pickerMeta.chapters} chapter${pickerMeta.chapters === 1 ? '' : 's'}`}>
        <label className="block">
          <span className="mb-1.5 block text-[12px] font-semibold text-ink2">Book</span>
          <select
            value={pickerBook}
            onChange={(e) => setPickerBook(e.target.value)}
            className="w-full rounded-2xl border border-line-strong bg-surface px-3.5 py-3 text-[15px] font-medium text-ink focus:border-forest focus:outline-none"
          >
            <optgroup label="Old Testament">
              {BOOKS.filter((b) => b.testament === 'OT').map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.chapters})
                </option>
              ))}
            </optgroup>
            <optgroup label="New Testament">
              {BOOKS.filter((b) => b.testament === 'NT').map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.chapters})
                </option>
              ))}
            </optgroup>
          </select>
        </label>
        <div className="mt-4 grid grid-cols-5 gap-2">
          {Array.from({ length: pickerMeta.chapters }, (_, i) => i + 1).map((ch) => {
            const current = pickerBook === bookId && ch === chapter
            return (
              <button
                key={ch}
                type="button"
                onClick={() => goToChapter(pickerBook, ch)}
                className={cx(
                  'tap flex h-11 items-center justify-center rounded-2xl text-[15px] font-semibold transition-colors',
                  current ? 'bg-forest text-forest-ink' : 'bg-surface2 text-ink2 hover:bg-surface3',
                )}
              >
                {ch}
              </button>
            )
          })}
        </div>
      </Sheet>

      {/* Display settings */}
      <Sheet open={displayOpen} onClose={() => setDisplayOpen(false)} title="Reading display" subtitle="Tune the text to your liking">
        <div>
          <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.14em] text-faint">Text size</p>
          <div className="flex items-center gap-3">
            <IconButton name="minus" label="Smaller text" variant="soft" onClick={() => app.updateSettings({ fontScale: FONT_SCALE_ORDER[Math.max(0, FONT_SCALE_ORDER.indexOf(settings.fontScale) - 1)] })} />
            <div className="flex-1 text-center">
              <p className="font-display text-[20px] font-medium text-ink">{FONT_SCALE_LABEL[settings.fontScale]}</p>
              <p className="text-[11px] text-faint">{fontPx}px Scripture text</p>
            </div>
            <IconButton name="plus" label="Larger text" variant="soft" onClick={() => app.updateSettings({ fontScale: FONT_SCALE_ORDER[Math.min(FONT_SCALE_ORDER.length - 1, FONT_SCALE_ORDER.indexOf(settings.fontScale) + 1)] })} />
          </div>
          <div className="mt-3 flex justify-between px-1">
            {FONT_SCALE_ORDER.map((scale) => (
              <button
                key={scale}
                type="button"
                onClick={() => app.updateSettings({ fontScale: scale })}
                className={cx('tap flex h-8 flex-1 flex-col items-center justify-center rounded-xl', settings.fontScale === scale && 'bg-surface2')}
                aria-label={FONT_SCALE_LABEL[scale]}
              >
                <span className="font-scripture leading-none text-ink" style={{ fontSize: 11 + FONT_SCALE_ORDER.indexOf(scale) * 3 }}>
                  Aa
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5">
          <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.14em] text-faint">Scripture typeface</p>
          <div className="grid grid-cols-2 gap-2">
            {(['serif', 'sans'] as const).map((font) => (
              <button
                key={font}
                type="button"
                onClick={() => app.updateSettings({ scriptureFont: font })}
                className={cx(
                  'tap rounded-2xl border px-4 py-3 text-left transition-colors',
                  settings.scriptureFont === font ? 'border-forest bg-sage-soft/60' : 'border-line bg-surface hover:bg-surface2',
                )}
              >
                <span className={cx('block text-[17px] text-ink', font === 'serif' ? 'font-scripture' : 'font-sans')}>In the beginning</span>
                <span className="mt-0.5 block text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">{font === 'serif' ? 'Serif' : 'Sans-serif'}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5">
          <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.14em] text-faint">Bible version</p>
          <button
            type="button"
            onClick={() => {
              setDisplayOpen(false)
              setVersionPickerOpen(true)
            }}
            className="tap flex w-full items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-left hover:bg-surface2"
          >
            <span className="min-w-0">
              <span className="block truncate text-[14px] font-semibold text-ink">{versionInfo.name}</span>
              <span className="block text-[11px] text-muted">{versionInfo.code} · {versionInfo.language} · {versionInfo.year} · offline</span>
            </span>
            <Icon name="chevron-right" className="h-4 w-4 shrink-0 text-faint" />
          </button>
        </div>

        <div className="mt-5 rounded-2xl bg-surface2 p-4">
          <p className="font-scripture text-[17px] leading-[1.8] text-ink" style={{ fontSize: fontPx }}>
            “Thy word is a lamp unto my feet, and a light unto my path.” <span className="font-sans text-[11px] font-semibold text-faint">Psalm 119:105</span>
          </p>
        </div>
        <div className="mt-4 flex justify-end">
          <Button icon="check" onClick={() => setDisplayOpen(false)}>
            Done
          </Button>
        </div>
      </Sheet>

      <VersionPickerSheet
        open={versionPickerOpen}
        onClose={() => setVersionPickerOpen(false)}
        current={versionCode}
        onSelect={(code) => {
          app.updateSettings({ translation: code })
          app.pushToast({
            title: 'Bible version changed',
            message: `${getBibleVersion(code).name} is now your reading and search version.`,
            tone: 'success',
            icon: 'book-open',
          })
        }}
        onAbout={() => navigate('/bible/versions')}
      />
    </div>
  )
}
