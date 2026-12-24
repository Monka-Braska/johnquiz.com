import { useMemo, useState } from 'react'
import { useApp } from '@/store/AppStore'
import { navigate, useRoute } from '@/lib/router'
import { cx } from '@/lib/utils'
import { BOOKS, BOOK_BY_ID, displayBookName, bookChapterIds } from '@/lib/bible'
import { formatShortDate, fromDateKey } from '@/lib/dates'
import { getPlanProgress, planDayDate, summarizePlanDay } from '@/lib/plans'
import { FEATURED_BOOK_PLANS, PLAN_CATEGORY_LABELS, defaultDaysForBook } from '@/data/plans'
import type { PlanCategory, PlanStatus, ReadingPlanDefinition } from '@/types'
import { SacredArt } from '@/components/art/SacredArt'
import { Icon } from '@/components/ui/Icon'
import { Badge, Button, Card, EmptyState, ProgressBar, SegmentedTabs } from '@/components/ui/primitives'
import { CustomPlanBuilder } from './CustomPlanBuilder'

type PlansTab = 'discover' | 'books' | 'mine' | 'custom'

const DISCOVER_FILTERS: Array<{ id: PlanCategory | 'all'; label: string }> = [
  { id: 'all', label: 'All plans' },
  { id: 'full-bible', label: 'Whole Bible' },
  { id: 'new-testament', label: 'New Testament' },
  { id: 'old-testament', label: 'Old Testament' },
  { id: 'gospels', label: 'Gospels' },
  { id: 'topical', label: 'Topical' },
]

const INTENSITY_LABEL: Record<ReadingPlanDefinition['intensity'], string> = {
  gentle: 'Gentle',
  steady: 'Steady',
  intensive: 'Intensive',
}

const STATUS_LABEL: Record<PlanStatus, string> = {
  active: 'Active',
  paused: 'Paused',
  completed: 'Completed',
  abandoned: 'Abandoned',
}

export function PlansScreen() {
  const app = useApp()
  const route = useRoute()
  const rawTab = route.query.get('tab')
  const tab: PlansTab = rawTab === 'books' || rawTab === 'mine' || rawTab === 'custom' ? rawTab : 'discover'
  const setTab = (next: PlansTab) => route.setQuery({ tab: next === 'discover' ? undefined : next })

  const [filter, setFilter] = useState<PlanCategory | 'all'>('all')
  const [bookScope, setBookScope] = useState<'ALL' | 'OT' | 'NT'>('ALL')

  const curatedPlans = useMemo(() => app.content.plans.filter((p) => p.category !== 'book'), [app.content.plans])
  const visiblePlans = filter === 'all' ? curatedPlans : curatedPlans.filter((p) => p.category === filter)

  const activeCount = app.data.plans.filter((p) => p.status === 'active' || p.status === 'paused').length
  const sortedUserPlans = useMemo(() => {
    const order: Record<PlanStatus, number> = { active: 0, paused: 1, completed: 2, abandoned: 3 }
    return [...app.data.plans].sort((a, b) => order[a.status] - order[b.status] || b.updatedAt.localeCompare(a.updatedAt))
  }, [app.data.plans])

  return (
    <div className="pb-nav">
      <header className="safe-top px-5 pb-2 pt-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-faint">Read with intention</p>
        <h1 className="mt-1 font-display text-[30px] font-medium leading-tight tracking-[-0.02em] text-ink">Reading Plans</h1>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">A gentle structure for every season — from a single book to the whole Bible.</p>
        <SegmentedTabs<PlansTab>
          className="mt-4"
          value={tab}
          onChange={setTab}
          scrollable
          options={[
            { value: 'discover', label: 'Discover', icon: 'compass' },
            { value: 'books', label: 'By book', icon: 'library' },
            { value: 'mine', label: 'My plans', icon: 'bookmark', count: activeCount },
            { value: 'custom', label: 'Custom', icon: 'edit' },
          ]}
        />
      </header>

      <main className="space-y-5 px-5 pt-4">
        {tab === 'discover' && (
          <>
            <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
              {DISCOVER_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  className={cx(
                    'tap shrink-0 rounded-full px-3.5 py-2 text-[12.5px] font-semibold transition-colors',
                    filter === f.id ? 'bg-forest text-forest-ink' : 'border border-line bg-surface text-ink2 hover:bg-surface2',
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {filter === 'all' && (
              <Card className="flex items-center gap-3.5 overflow-hidden border-forest/20 bg-forest p-4 text-forest-ink" onClick={() => setTab('custom')}>
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/10">
                  <Icon name="edit" className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-[18px] font-medium leading-tight">Want something different?</p>
                  <p className="mt-0.5 text-[12.5px] leading-relaxed text-white/70">Build a custom plan from any books and chapters.</p>
                </div>
                <Icon name="arrow-right" className="h-5 w-5 shrink-0 text-white/80" />
              </Card>
            )}

            <div className="stagger space-y-3">
              {visiblePlans.map((plan) => (
                <PlanCard key={plan.id} plan={plan} onClick={() => navigate(`/plans/plan/${plan.id}?source=${plan.source}`)} />
              ))}
            </div>
            {visiblePlans.length === 0 && (
              <EmptyState
                icon="map"
                title="No plans in this category yet"
                message="Try another category, or build a custom plan for exactly what you want to read."
                action={<Button onClick={() => setTab('custom')}>Build a custom plan</Button>}
              />
            )}

            {app.content.plans.some((p) => p.category === 'book') && filter === 'book' && (
              <div className="stagger space-y-3">
                {app.content.plans
                  .filter((p) => p.category === 'book')
                  .map((plan) => (
                    <PlanCard key={plan.id} plan={plan} onClick={() => navigate(`/plans/plan/${plan.id}?source=${plan.source}`)} />
                  ))}
              </div>
            )}
          </>
        )}

        {tab === 'books' && (
          <>
            <section>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-faint">Popular book journeys</p>
              <div className="no-scrollbar -mx-5 mt-2.5 flex gap-3 overflow-x-auto px-5 pb-1">
                {FEATURED_BOOK_PLANS.map((f) => {
                  const book = BOOK_BY_ID.get(f.bookId)
                  if (!book) return null
                  return (
                    <button
                      key={f.bookId}
                      type="button"
                      onClick={() => navigate(`/plans/book/${f.bookId}?days=${f.days}`)}
                      className="tap relative w-[168px] shrink-0 overflow-hidden rounded-[24px] border border-line bg-surface text-left shadow-card active:scale-[0.98]"
                    >
                      <div className="relative h-[96px]">
                        <SacredArt variant={book.order % 2 === 0 ? 'olive-branch' : 'sunrise'} className="absolute inset-0 h-full w-full" />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#0f211b]/80 via-transparent to-transparent" />
                        <span className="absolute left-3 top-3 rounded-full bg-black/30 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-white backdrop-blur-md">{f.tag}</span>
                        <p className="absolute inset-x-3 bottom-2 font-display text-[19px] font-medium leading-tight text-white">{book.name}</p>
                      </div>
                      <div className="p-3">
                        <p className="text-[12.5px] font-semibold text-ink">{f.days} days</p>
                        <p className="text-[11px] text-muted">{book.chapters} chapters · about {Math.ceil(book.chapters / f.days)} a day</p>
                      </div>
                    </button>
                  )
                })}
              </div>
            </section>

            <section>
              <div className="mb-2.5 flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-[20px] font-medium leading-tight text-ink">Any book of the Bible</h2>
                  <p className="text-[12px] text-muted">Choose a book, then set your own pace</p>
                </div>
              </div>
              <SegmentedTabs<'ALL' | 'OT' | 'NT'>
                size="sm"
                value={bookScope}
                onChange={setBookScope}
                options={[
                  { value: 'ALL', label: 'All 66' },
                  { value: 'OT', label: 'Old Testament' },
                  { value: 'NT', label: 'New Testament' },
                ]}
              />
              <div className="mt-3 grid grid-cols-2 gap-2.5">
                {BOOKS.filter((b) => bookScope === 'ALL' || b.testament === bookScope).map((book) => {
                  const suggested = defaultDaysForBook(book)
                  return (
                    <button
                      key={book.id}
                      type="button"
                      onClick={() => navigate(`/plans/book/${book.id}?days=${suggested}`)}
                      className="tap rounded-[20px] border border-line bg-surface p-3.5 text-left shadow-card transition-transform active:scale-[0.97]"
                    >
                      <span className="flex items-center justify-between">
                        <span className="text-[14.5px] font-semibold leading-tight text-ink">{book.name}</span>
                        <Icon name="chevron-right" className="h-3.5 w-3.5 shrink-0 text-faint" />
                      </span>
                      <span className="mt-1 block text-[11.5px] text-muted">
                        {book.chapters} chapter{book.chapters === 1 ? '' : 's'} · {book.testament}
                      </span>
                      <span className="mt-1.5 block text-[11px] font-semibold text-forest dark:text-sage">{suggested} day plan →</span>
                    </button>
                  )
                })}
              </div>
            </section>
          </>
        )}

        {tab === 'mine' && (
          <>
            {sortedUserPlans.length === 0 ? (
              <EmptyState
                icon="map"
                title="No plans yet"
                message="When you start a reading plan it will live here, with today’s reading and your progress."
                action={<Button onClick={() => setTab('discover')}>Find a plan</Button>}
              />
            ) : (
              <>
                <p className="text-[12px] font-medium text-muted">
                  {activeCount > 0 ? `${activeCount} plan${activeCount === 1 ? '' : 's'} in progress` : 'Your finished and past plans'} · {sortedUserPlans.length} total
                </p>
                <div className="stagger space-y-3">
                  {sortedUserPlans.map((plan) => {
                    const progress = getPlanProgress(plan, app.todayKey)
                    return (
                      <Card key={plan.id} className="p-4" onClick={() => navigate(`/plans/active/${plan.id}`)}>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate font-display text-[19px] font-medium leading-tight text-ink">{plan.title}</p>
                            <p className="mt-0.5 text-[12px] text-muted">
                              {PLAN_CATEGORY_LABELS[plan.category]} · Started {formatShortDate(fromDateKey(plan.startDate))}
                            </p>
                          </div>
                          <Badge
                            tone={plan.status === 'active' ? 'sage' : plan.status === 'completed' ? 'gold' : plan.status === 'paused' ? 'clay' : 'neutral'}
                          >
                            {STATUS_LABEL[plan.status]}
                          </Badge>
                        </div>
                        <div className="mt-3">
                          <ProgressBar value={progress.percent} tone={plan.status === 'completed' ? 'gold' : 'forest'} />
                          <div className="mt-1.5 flex items-center justify-between text-[12px] text-muted">
                            <span>
                              {progress.completedDays} of {progress.totalDays} days · {progress.chaptersCompleted}/{progress.chaptersTotal} chapters
                            </span>
                            <span className="font-semibold text-ink2">{progress.percent}%</span>
                          </div>
                        </div>
                        {plan.status === 'active' && progress.currentDay !== null && (
                          <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl bg-surface2 px-3.5 py-2.5">
                            <div className="min-w-0">
                              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-faint">
                                Next · Day {progress.currentDay} · {formatShortDate(fromDateKey(planDayDate(plan.startDate, progress.currentDay)))}
                              </p>
                              <p className="truncate text-[13px] font-medium text-ink">{summarizePlanDay(plan.schedule[progress.currentDay - 1])}</p>
                            </div>
                            <Icon name="chevron-right" className="h-4 w-4 shrink-0 text-faint" />
                          </div>
                        )}
                      </Card>
                    )
                  })}
                </div>
              </>
            )}
          </>
        )}

        {tab === 'custom' && <CustomPlanBuilder />}
      </main>
    </div>
  )
}

function PlanCard({ plan, onClick }: { plan: ReadingPlanDefinition; onClick: () => void }) {
  const chapters = bookChapterIdsCount(plan)
  return (
    <button
      type="button"
      onClick={onClick}
      className="tap flex w-full items-stretch gap-0 overflow-hidden rounded-[26px] border border-line bg-surface text-left shadow-card transition-transform active:scale-[0.985]"
    >
      <div className="relative w-[104px] shrink-0 overflow-hidden">
        <SacredArt variant={plan.art} className="absolute inset-0 h-full w-full" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0f211b]/70 via-transparent to-transparent" />
        <span className="absolute bottom-2.5 left-2.5 rounded-full bg-black/35 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-md">{plan.days}d</span>
      </div>
      <div className="min-w-0 flex-1 p-4">
        <div className="flex items-center gap-1.5">
          <Badge tone={plan.intensity === 'intensive' ? 'clay' : plan.intensity === 'steady' ? 'sage' : 'neutral'}>{INTENSITY_LABEL[plan.intensity]}</Badge>
          <span className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-faint">{PLAN_CATEGORY_LABELS[plan.category]}</span>
          {plan.source === 'sample' && <span className="ml-auto text-[10px] font-medium uppercase tracking-[0.08em] text-faint">Sample</span>}
        </div>
        <p className="mt-1.5 font-display text-[19px] font-medium leading-[1.15] text-ink">{plan.title}</p>
        <p className="mt-0.5 text-[12.5px] leading-snug text-muted">{plan.subtitle}</p>
        <div className="mt-2 flex items-center gap-1.5 text-[11.5px] font-medium text-ink2">
          <Icon name="book-open" className="h-3.5 w-3.5 text-faint" />
          {chapters} chapter{chapters === 1 ? '' : 's'} · {plan.paceLabel}
        </div>
      </div>
    </button>
  )
}

function bookChapterIdsCount(plan: ReadingPlanDefinition): number {
  return new Set(plan.chapters).size
}

export function planBookLabel(bookId: string): string {
  return displayBookName(bookId, true)
}

export function allChaptersForBook(bookId: string): string[] {
  return bookChapterIds(bookId)
}
