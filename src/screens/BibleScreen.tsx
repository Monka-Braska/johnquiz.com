import { useState, type ReactNode } from 'react'
import { useApp } from '@/store/AppStore'
import { navigate, useRoute } from '@/lib/router'
import { cx, truncate } from '@/lib/utils'
import { formatShortDate, relativeTime } from '@/lib/dates'
import { BOOKS, formatReferenceLabel, getBibleVersion } from '@/lib/bible'
import { VersionPickerSheet } from '@/components/bible/VersionPickerSheet'
import { highlightVerseClass } from '@/lib/reading'
import type { BookMeta } from '@/types'
import { Icon } from '@/components/ui/Icon'
import { Badge, Button, Card, EmptyState, SegmentedTabs } from '@/components/ui/primitives'

type BibleTab = 'books' | 'saved' | 'recent'

export function BibleScreen() {
  const app = useApp()
  const route = useRoute()
  const version = getBibleVersion(app.data.settings.translation)
  const [versionPickerOpen, setVersionPickerOpen] = useState(false)
  const tabParam = route.query.get('tab')
  const tab: BibleTab = tabParam === 'saved' || tabParam === 'recent' ? tabParam : 'books'
  const setTab = (next: BibleTab) => route.setQuery({ tab: next === 'books' ? undefined : next })

  const continueTarget = app.data.readerPosition ?? app.data.recentPassages[0] ?? { bookId: 'john', chapter: 1 }
  const continueRef = formatReferenceLabel({ bookId: continueTarget.bookId, chapter: continueTarget.chapter })
  const { bookmarks, highlights, notes, recentPassages } = app.data
  const savedCount = bookmarks.length + highlights.length + notes.length

  return (
    <div className="pb-nav">
      <header className="safe-top px-5 pb-2 pt-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-faint">Holy Bible · {version.code}</p>
            <h1 className="mt-1 font-display text-[30px] font-medium leading-tight tracking-[-0.02em] text-ink">The Word</h1>
          </div>
          <Badge tone="sage" icon="book">
            66 books
          </Badge>
        </div>

        <button
          type="button"
          onClick={() => navigate('/bible/search')}
          className="tap mt-4 flex h-12 w-full items-center gap-2.5 rounded-full border border-line bg-surface px-4 text-left text-muted shadow-card"
        >
          <Icon name="search" className="h-[18px] w-[18px] text-faint" />
          <span className="text-sm">Search Scripture, e.g. “peace” or “John 3:16”</span>
        </button>

        <button
          type="button"
          onClick={() => setVersionPickerOpen(true)}
          className="tap mt-3 flex w-full items-center justify-between gap-2 rounded-2xl border border-line bg-surface px-3.5 py-2.5 text-left shadow-card hover:bg-surface2"
          aria-label={`Bible version: ${version.name}. Change version`}
        >
          <span className="flex min-w-0 items-center gap-2">
            <Icon name="book-open" className="h-4 w-4 shrink-0 text-forest dark:text-sage" />
            <span className="min-w-0 truncate text-[13px] font-semibold text-ink">{version.name}</span>
            <span className="shrink-0 text-[11px] font-medium text-muted">{version.code} · {version.year}</span>
          </span>
          <Icon name="chevron-down" className="h-4 w-4 shrink-0 text-faint" />
        </button>

        <SegmentedTabs<BibleTab>
          className="mt-4"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'books', label: 'Books', icon: 'library' },
            { value: 'saved', label: 'Saved', icon: 'bookmark', count: savedCount },
            { value: 'recent', label: 'Recent', icon: 'clock', count: recentPassages.length },
          ]}
        />
      </header>

      <main className="space-y-5 px-5 pt-4">
        {tab === 'books' && (
          <>
            <Card className="flex items-center gap-3.5 p-4" onClick={() => navigate(`/bible/read/${continueTarget.bookId}/${continueTarget.chapter}`)}>
              <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl bg-forest p-3 text-forest-ink">
                <Icon name="book" className="h-6 w-6" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">{app.data.readerPosition ? 'Continue reading' : 'Start reading'}</p>
                <p className="mt-0.5 truncate font-display text-[20px] font-medium text-ink">{continueRef}</p>
                <p className="text-[12px] text-muted">{version.name} · {app.data.recentPassages.length} recent</p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface2 text-forest dark:text-sage">
                <Icon name="arrow-right" className="h-[18px] w-[18px]" />
              </span>
            </Card>

            <BookSection title="Old Testament" subtitle="39 books · Genesis to Malachi" books={BOOKS.filter((b) => b.testament === 'OT')} />
            <BookSection title="New Testament" subtitle="27 books · Matthew to Revelation" books={BOOKS.filter((b) => b.testament === 'NT')} />
          </>
        )}

        {tab === 'saved' && (
          <>
            {savedCount === 0 ? (
              <EmptyState
                icon="bookmark"
                title="Nothing saved yet"
                message="Tap any verse while reading to highlight it, bookmark it, or write a note. Your saved verses, highlights and notes will gather here."
                action={<Button onClick={() => navigate(`/bible/read/${continueTarget.bookId}/${continueTarget.chapter}`)}>Open the Bible</Button>}
              />
            ) : (
              <>
                <SavedSection title="Bookmarks" icon="bookmark" count={bookmarks.length}>
                  {bookmarks.map((b) => (
                    <SavedItem
                      key={b.id}
                      refLabel={b.ref}
                      text={b.text}
                      meta={relativeTime(b.createdAt)}
                      onOpen={() => navigate(`/bible/read/${b.bookId ?? 'john'}/${b.chapter ?? 1}?verse=${b.verse ?? 1}`)}
                      onRemove={() => {
                        app.removeBookmark(b.id)
                        app.pushToast({ message: 'Bookmark removed', tone: 'default', icon: 'bookmark' })
                      }}
                    />
                  ))}
                </SavedSection>

                <SavedSection title="Highlights" icon="highlighter" count={highlights.length}>
                  {highlights.map((h) => (
                    <SavedItem
                      key={h.id}
                      refLabel={h.ref}
                      text={h.text}
                      meta={relativeTime(h.createdAt)}
                      verseClass={highlightVerseClass(h.color)}
                      onOpen={() => navigate(`/bible/read/${h.bookId}/${h.chapter}?verse=${h.verse}`)}
                      onRemove={() => {
                        app.setHighlight({ bookId: h.bookId, chapter: h.chapter, verse: h.verse, text: h.text }, null)
                        app.pushToast({ message: 'Highlight removed', tone: 'default', icon: 'highlighter' })
                      }}
                    />
                  ))}
                </SavedSection>

                <SavedSection title="Notes" icon="note" count={notes.length}>
                  {notes.map((n) => (
                    <div key={n.id} className="rounded-2xl border border-line bg-surface p-3.5">
                      <button
                        type="button"
                        onClick={() => navigate(n.bookId && n.chapter ? `/bible/read/${n.bookId}/${n.chapter}${n.verse ? `?verse=${n.verse}` : ''}` : '/bible')}
                        className="block w-full text-left"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-[15px] font-medium text-ink">{n.title}</span>
                          <span className="shrink-0 text-[11px] text-faint">{relativeTime(n.updatedAt)}</span>
                        </div>
                        <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-ink2">{n.body}</p>
                      </button>
                      <div className="mt-2.5 flex justify-end gap-2">
                        <button type="button" onClick={() => app.deleteNote(n.id)} className="tap rounded-full px-2.5 py-1 text-xs font-semibold text-rose hover:bg-rose-soft">
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </SavedSection>
              </>
            )}
          </>
        )}

        {tab === 'recent' && (
          <>
            {recentPassages.length === 0 ? (
              <EmptyState
                icon="clock"
                title="No recent readings"
                message="Chapters you open in the Bible reader will appear here so you can pick up right where you left off."
                action={<Button onClick={() => navigate('/bible/read/john/1')}>Read John 1</Button>}
              />
            ) : (
              <div className="space-y-2.5">
                {recentPassages.map((r) => {
                  const meta = BOOKS.find((b) => b.id === r.bookId)
                  return (
                    <Card
                      key={`${r.bookId}:${r.chapter}`}
                      className="flex items-center gap-3.5 p-4"
                      onClick={() => navigate(`/bible/read/${r.bookId}/${r.chapter}`)}
                    >
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sage-soft text-forest dark:text-ink">
                        <Icon name="book" className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-display text-[17px] font-medium text-ink">
                          {formatReferenceLabel({ bookId: r.bookId, chapter: r.chapter })}
                        </p>
                        <p className="truncate text-[12px] text-muted">
                          {meta?.testament === 'OT' ? 'Old Testament' : 'New Testament'} · Read {formatShortDate(r.readAt)}
                        </p>
                      </div>
                      <Icon name="chevron-right" className="h-4 w-4 shrink-0 text-faint" />
                    </Card>
                  )
                })}
              </div>
            )}
          </>
        )}
      </main>

      <VersionPickerSheet
        open={versionPickerOpen}
        onClose={() => setVersionPickerOpen(false)}
        current={app.data.settings.translation}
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

function BookSection({ title, subtitle, books }: { title: string; subtitle: string; books: BookMeta[] }) {
  const app = useApp()
  const [openBook, setOpenBook] = useState<string | null>(null)
  const today = app.todayKey
  const readToday = new Set(app.data.activity[today]?.chapterIds ?? [])
  return (
    <section>
      <div className="mb-2.5 flex items-end justify-between">
        <div>
          <h2 className="font-display text-[21px] font-medium leading-tight text-ink">{title}</h2>
          <p className="text-[12px] text-muted">{subtitle}</p>
        </div>
      </div>
      <div className="overflow-hidden rounded-[26px] border border-line bg-surface shadow-card">
        {books.map((book, index) => {
          const open = openBook === book.id
          return (
            <div key={book.id} className={cx(index > 0 && 'border-t border-line')}>
              <button
                type="button"
                onClick={() => setOpenBook(open ? null : book.id)}
                aria-expanded={open}
                className="tap flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface2"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface2 text-[12px] font-semibold text-muted">
                  {book.order}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-medium leading-tight text-ink">{book.name}</span>
                  <span className="text-[11.5px] text-faint">
                    {book.chapters} chapter{book.chapters === 1 ? '' : 's'} · {book.verses.toLocaleString()} verses
                  </span>
                </span>
                <Icon name={open ? 'chevron-up' : 'chevron-down'} className="h-4 w-4 shrink-0 text-faint" />
              </button>
              {open && (
                <div className="border-t border-line bg-surface2/60 px-4 py-3 animate-fade-in">
                  <div className="grid grid-cols-6 gap-1.5 xs:grid-cols-8 sm:grid-cols-10">
                    {Array.from({ length: book.chapters }, (_, i) => i + 1).map((ch) => {
                      const isRead = readToday.has(`${book.id}:${ch}`)
                      return (
                        <button
                          key={ch}
                          type="button"
                          onClick={() => navigate(`/bible/read/${book.id}/${ch}`)}
                          className={cx(
                            'tap flex h-9 items-center justify-center rounded-xl text-[13px] font-semibold transition-colors',
                            isRead ? 'bg-forest text-forest-ink' : 'bg-surface text-ink2 hover:bg-surface3',
                          )}
                        >
                          {ch}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}

function SavedSection({
  title,
  icon,
  count,
  children,
}: {
  title: string
  icon: 'bookmark' | 'highlighter' | 'note'
  count: number
  children: ReactNode
}) {
  if (count === 0) {
    return (
      <section>
        <div className="mb-2 flex items-center gap-2">
          <Icon name={icon} className="h-4 w-4 text-faint" />
          <h2 className="font-display text-[18px] font-medium text-ink">{title}</h2>
          <span className="rounded-full bg-surface2 px-2 py-0.5 text-[11px] font-semibold text-faint">0</span>
        </div>
        <p className="rounded-2xl border border-dashed border-line-strong px-4 py-4 text-[13px] text-muted">
          No {title.toLowerCase()} yet. Open a verse and save what stands out.
        </p>
      </section>
    )
  }
  return (
    <section>
      <div className="mb-2 flex items-center gap-2">
        <Icon name={icon} className="h-4 w-4 text-faint" />
        <h2 className="font-display text-[18px] font-medium text-ink">{title}</h2>
        <span className="rounded-full bg-surface2 px-2 py-0.5 text-[11px] font-semibold text-faint">{count}</span>
      </div>
      <div className="space-y-2.5">{children}</div>
    </section>
  )
}

function SavedItem({
  refLabel,
  text,
  meta,
  verseClass,
  onOpen,
  onRemove,
}: {
  refLabel: string
  text: string
  meta: string
  verseClass?: string
  onOpen: () => void
  onRemove: () => void
}) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-3.5">
      <button type="button" onClick={onOpen} className="block w-full text-left">
        <span className={cx('inline-block rounded-lg px-1.5 py-0.5 font-display text-[15px] font-medium text-forest dark:text-sage', verseClass)}>{refLabel}</span>
        <p className="mt-1.5 font-scripture text-[15px] leading-[1.7] text-ink2">“{truncate(text, 180)}”</p>
      </button>
      <div className="mt-2.5 flex items-center justify-between">
        <span className="text-[11px] text-faint">{meta}</span>
        <div className="flex items-center gap-1">
          <button type="button" onClick={onOpen} className="tap rounded-full px-2.5 py-1 text-xs font-semibold text-forest dark:text-sage hover:bg-surface2">
            Open
          </button>
          <button type="button" onClick={onRemove} className="tap rounded-full px-2.5 py-1 text-xs font-semibold text-rose hover:bg-rose-soft">
            Remove
          </button>
        </div>
      </div>
    </div>
  )
}
