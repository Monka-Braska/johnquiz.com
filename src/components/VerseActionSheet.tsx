import { useEffect, useState } from 'react'
import { useApp } from '@/store/AppStore'
import type { HighlightColor } from '@/types'
import { cx } from '@/lib/utils'
import { formatReferenceLabel, getBibleVersion } from '@/lib/bible'
import { HIGHLIGHT_COLORS } from '@/lib/reading'
import { shareContent } from '@/lib/share'
import { Button, Sheet } from '@/components/ui/primitives'
import { Icon } from '@/components/ui/Icon'

export interface VerseSheetTarget {
  bookId: string
  chapter: number
  verse: number
  text: string
}

export function VerseActionSheet({
  target,
  open,
  onClose,
}: {
  target: VerseSheetTarget | null
  open: boolean
  onClose: () => void
}) {
  const app = useApp()
  const version = getBibleVersion(app.data.settings.translation)
  const [noteText, setNoteText] = useState('')
  const [showNote, setShowNote] = useState(false)

  const ref = target ? formatReferenceLabel({ bookId: target.bookId, chapter: target.chapter, verseStart: target.verse }) : ''
  const highlight = target
    ? app.data.highlights.find((h) => h.bookId === target.bookId && h.chapter === target.chapter && h.verse === target.verse)
    : undefined
  const bookmark = target
    ? app.data.bookmarks.find((b) => b.kind === 'verse' && b.bookId === target.bookId && b.chapter === target.chapter && b.verse === target.verse)
    : undefined
  const notes = target
    ? app.data.notes.filter((n) => n.bookId === target.bookId && n.chapter === target.chapter && n.verse === target.verse)
    : []

  useEffect(() => {
    if (open) {
      setShowNote(false)
      setNoteText('')
    }
  }, [open, target?.bookId, target?.chapter, target?.verse])

  if (!target) return null

  const applyHighlight = (color: HighlightColor) => {
    app.setHighlight(target, highlight?.color === color ? null : color)
    app.pushToast({ message: highlight?.color === color ? 'Highlight removed' : 'Verse highlighted', tone: 'success', icon: 'highlighter' })
  }

  const toggleBookmark = () => {
    const added = app.toggleVerseBookmark(target)
    app.pushToast({ message: added ? `${ref} bookmarked` : 'Bookmark removed', tone: 'success', icon: 'bookmark' })
  }

  const saveNote = () => {
    const body = noteText.trim()
    if (!body) return
    app.addNote({ ref, bookId: target.bookId, chapter: target.chapter, verse: target.verse, title: ref, body })
    app.pushToast({ message: 'Note saved', tone: 'success', icon: 'note' })
    setNoteText('')
    setShowNote(false)
  }

  const share = async () => {
    const result = await shareContent(ref, `“${target.text}” — ${ref} (${version.code})`)
    app.pushToast({
      message: result === 'copied' ? 'Verse copied to clipboard' : result === 'shared' ? 'Verse shared' : 'Sharing is not available on this device',
      tone: result === 'failed' ? 'error' : 'success',
      icon: 'share',
    })
  }

  return (
    <Sheet open={open} onClose={onClose} title={ref} subtitle={version.name}>
      <blockquote className="rounded-3xl bg-surface2 p-4 font-scripture text-[17px] leading-[1.75] text-ink">“{target.text}”</blockquote>

      <div className="mt-4">
        <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.14em] text-faint">Highlight</p>
        <div className="flex items-center gap-3">
          {HIGHLIGHT_COLORS.map((color) => {
            const active = highlight?.color === color.id
            return (
              <button
                key={color.id}
                type="button"
                aria-label={`${active ? 'Remove' : 'Apply'} ${color.label} highlight`}
                aria-pressed={active}
                onClick={() => applyHighlight(color.id)}
                className={cx(
                  'tap flex h-10 w-10 items-center justify-center rounded-full transition-transform active:scale-90',
                  color.swatch,
                  active && 'ring-2 ring-forest ring-offset-2 ring-offset-surface',
                )}
              >
                {active && <Icon name="check" className="h-4 w-4 text-forest" strokeWidth={2.5} />}
              </button>
            )
          })}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2.5">
        <Button variant={bookmark ? 'primary' : 'secondary'} icon="bookmark" onClick={toggleBookmark}>
          {bookmark ? 'Bookmarked' : 'Bookmark'}
        </Button>
        <Button variant={showNote ? 'primary' : 'secondary'} icon="note" onClick={() => setShowNote((v) => !v)}>
          Add note
        </Button>
        <Button variant="secondary" icon="highlighter" onClick={() => applyHighlight(highlight?.color ?? 'amber')}>
          {highlight ? 'Toggle highlight' : 'Highlight'}
        </Button>
        <Button variant="secondary" icon="share" onClick={share}>
          Share
        </Button>
      </div>

      {showNote && (
        <div className="mt-4 rounded-3xl border border-line bg-surface2 p-3 animate-fade-up">
          <textarea
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            rows={3}
            maxLength={1200}
            placeholder={`What is God showing you in ${ref}?`}
            className="w-full resize-none rounded-2xl border border-line-strong bg-surface px-3.5 py-3 text-sm leading-relaxed text-ink placeholder:text-faint focus:border-forest focus:outline-none"
          />
          <div className="mt-2 flex justify-end">
            <Button size="sm" icon="check" onClick={saveNote} disabled={!noteText.trim()}>
              Save note
            </Button>
          </div>
        </div>
      )}

      {notes.length > 0 && (
        <div className="mt-4 space-y-2">
          <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-faint">Your notes on this verse</p>
          {notes.map((note) => (
            <div key={note.id} className="rounded-2xl border border-line bg-surface2 p-3">
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink2">{note.body}</p>
              <div className="mt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    app.deleteNote(note.id)
                    app.pushToast({ message: 'Note deleted', tone: 'default', icon: 'trash' })
                  }}
                  className="text-xs font-semibold text-rose"
                >
                  Delete note
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </Sheet>
  )
}
