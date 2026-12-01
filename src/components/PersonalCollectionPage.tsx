import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  ArrowLeftRight,
  BookMarked,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Eye,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react'
import { formatGbp, formatUsdAsGbp } from '../lib/currency'
import {
  BINDER_COVER_THEMES,
  BINDER_PAGE_COUNT,
  getPageValueGbp,
  getTotalPlacedCards,
  moveCardToFirstEmptySlotOnPage,
  moveOrSwapBinderSlot,
  renderPersonalBinderPagePng,
  setCardInSlot,
  SLOTS_PER_PAGE,
  type BinderCoverStyle,
  type PersonalCollectionState,
} from '../lib/personalBinder'
import type { PackCard, SavedBinderEntry } from '../types'
import type { ShopInventoryItem } from '../types/shop'
import { PokemonCardView } from './PokemonCardView'

interface PersonalCollectionPageProps {
  collection: PersonalCollectionState
  freeRipEntries: SavedBinderEntry[]
  shopInventory: ShopInventoryItem[]
  onChangeCollection: (next: PersonalCollectionState) => void
  onInspectCard: (card: PackCard) => void
  onGoToFreeRip: () => void
}

interface OwnedCardCandidate {
  card: PackCard
  sourceLabel: string
}

export function PersonalCollectionPage({
  collection,
  freeRipEntries,
  shopInventory,
  onChangeCollection,
  onInspectCard,
  onGoToFreeRip,
}: PersonalCollectionPageProps) {
  const [activePage, setActivePage] = useState(0)
  const [screenshotMode, setScreenshotMode] = useState(false)
  const [movingSource, setMovingSource] = useState<{ page: number; slot: number } | null>(null)
  const [dragSource, setDragSource] = useState<{ page: number; slot: number } | null>(null)
  const [dragOverSlot, setDragOverSlot] = useState<number | null>(null)
  const [dragOverPageTab, setDragOverPageTab] = useState<number | null>(null)
  const [pickerTargetSlot, setPickerTargetSlot] = useState<number | null>(null)
  const [pickerSearch, setPickerSearch] = useState('')
  const [pickerHitsOnly, setPickerHitsOnly] = useState(false)
  const [pickerHidePlaced, setPickerHidePlaced] = useState(true)
  const [exportBusy, setExportBusy] = useState(false)
  const [copyDone, setCopyDone] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  const flashToast = (msg: string) => {
    setToast(msg)
    window.setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur))
    }, 3200)
  }

  // Merge all owned cards across Free Rip Binder + Card Shop Vault
  const allOwnedCards = useMemo<OwnedCardCandidate[]>(() => {
    const byId = new Map<string, OwnedCardCandidate>()
    for (const entry of freeRipEntries) {
      byId.set(entry.card.id, { card: entry.card, sourceLabel: 'Free Rip' })
    }
    for (const item of shopInventory) {
      if (item.status === 'sold' || !item.card) continue
      if (!byId.has(item.card.id)) {
        byId.set(item.card.id, {
          card: item.card,
          sourceLabel: item.grade ? `Shop · Stewling ${item.grade.score}` : 'Card Shop',
        })
      }
    }
    return Array.from(byId.values()).sort(
      (a, b) => (b.card.marketPriceUsd ?? 0) - (a.card.marketPriceUsd ?? 0),
    )
  }, [freeRipEntries, shopInventory])

  const placedCardIds = useMemo(() => {
    const ids = new Set<string>()
    for (const p of collection.pages) {
      for (const s of p.slots) {
        if (s) ids.add(s.id)
      }
    }
    return ids
  }, [collection.pages])

  const pickerCards = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase()
    return allOwnedCards.filter(({ card }) => {
      if (pickerHitsOnly && card.hitTier < 1) return false
      if (pickerHidePlaced && placedCardIds.has(card.id)) return false
      if (
        q &&
        !card.name.toLowerCase().includes(q) &&
        !card.setName.toLowerCase().includes(q) &&
        !card.displayRarity.toLowerCase().includes(q)
      ) {
        return false
      }
      return true
    })
  }, [allOwnedCards, pickerSearch, pickerHitsOnly, pickerHidePlaced, placedCardIds])

  const page = collection.pages[activePage]
  const pageValueGbp = useMemo(() => getPageValueGbp(page), [page])
  const pageFilledCount = useMemo(() => page.slots.filter(Boolean).length, [page])
  const totalPlaced = useMemo(() => getTotalPlacedCards(collection), [collection])

  const movingCard = movingSource
    ? collection.pages[movingSource.page]?.slots[movingSource.slot] ?? null
    : null

  const handleSlotClick = (slotIndex: number) => {
    if (screenshotMode) return

    if (movingSource) {
      const next = moveOrSwapBinderSlot(
        collection,
        movingSource.page,
        movingSource.slot,
        activePage,
        slotIndex,
      )
      onChangeCollection(next)
      setMovingSource(null)
      return
    }

    const existing = page.slots[slotIndex]
    if (!existing) {
      setPickerTargetSlot(slotIndex)
    }
  }

  const handleAutoFillPage = () => {
    const unplaced = allOwnedCards
      .map((c) => c.card)
      .filter((c) => !placedCardIds.has(c.id))
    if (unplaced.length === 0) {
      flashToast('No unplaced cards available — rip packs or buy singles to add more!')
      return
    }
    let next = collection
    let added = 0
    for (let s = 0; s < SLOTS_PER_PAGE; s++) {
      if (!next.pages[activePage].slots[s] && unplaced[added]) {
        next = setCardInSlot(next, activePage, s, unplaced[added])
        added += 1
      }
    }
    if (added === 0) {
      flashToast('This page is already full (9/9)! Switch to another page.')
      return
    }
    onChangeCollection(next)
    flashToast(`Placed your top ${added} unplaced cards onto Page ${activePage + 1}!`)
  }

  const handleClearCurrentPage = () => {
    if (pageFilledCount === 0) return
    if (!window.confirm(`Clear all ${pageFilledCount} cards from Page ${activePage + 1}? (Cards stay safe in your Binder/Vault)`)) {
      return
    }
    const nextPages = collection.pages.map((p, idx) =>
      idx === activePage ? { ...p, slots: Array.from({ length: SLOTS_PER_PAGE }, () => null) } : p,
    )
    onChangeCollection({ ...collection, pages: nextPages, updatedAt: Date.now() })
    setMovingSource(null)
  }

  const handleDownloadPng = async () => {
    if (exportBusy) return
    setExportBusy(true)
    try {
      const blob = await renderPersonalBinderPagePng(collection, activePage)
      if (!blob) {
        flashToast('Could not export binder PNG — please try again.')
        return
      }
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `stewling-collection-page-${activePage + 1}.png`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      window.setTimeout(() => URL.revokeObjectURL(url), 1500)
      flashToast(`Saved Page ${activePage + 1} high-res PNG!`)
    } finally {
      setExportBusy(false)
    }
  }

  const handleCopyPng = async () => {
    if (exportBusy) return
    setExportBusy(true)
    try {
      const blob = await renderPersonalBinderPagePng(collection, activePage)
      if (!blob) return
      if (navigator.clipboard && typeof ClipboardItem !== 'undefined') {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
        setCopyDone(true)
        flashToast(`Copied Page ${activePage + 1} PNG to clipboard — ready to paste online!`)
        window.setTimeout(() => setCopyDone(false), 2200)
      } else {
        await handleDownloadPng()
      }
    } catch {
      await handleDownloadPng()
    } finally {
      setExportBusy(false)
    }
  }

  return (
    <div className={`pcol-stage ${screenshotMode ? 'is-screenshot-mode' : ''}`}>
      {/* Top Toolbar (hidden in Clean Screenshot Mode) */}
      {!screenshotMode ? (
        <section className="pcol-toolbar">
          <div className="pcol-toolbar-left">
            <div className="pcol-title-edit-wrap">
              <BookMarked size={18} />
              <input
                type="text"
                className="pcol-title-input"
                value={collection.binderTitle}
                maxLength={44}
                aria-label="Personal Binder Name"
                onChange={(e) =>
                  onChangeCollection({
                    ...collection,
                    binderTitle: e.target.value,
                    updatedAt: Date.now(),
                  })
                }
              />
            </div>
            <span className="pcol-summary-meta tabular-nums">
              {totalPlaced}/{BINDER_PAGE_COUNT * SLOTS_PER_PAGE} slots filled · {allOwnedCards.length}{' '}
              owned cards available
            </span>
          </div>

          <div className="pcol-toolbar-right">
            <div className="pcol-cover-swatches" role="group" aria-label="Binder Cover Style">
              {BINDER_COVER_THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`pcol-swatch-btn ${collection.coverStyle === t.id ? 'active' : ''}`}
                  style={{ background: t.swatch }}
                  title={`Binder Cover: ${t.name}`}
                  aria-label={t.name}
                  onClick={() =>
                    onChangeCollection({
                      ...collection,
                      coverStyle: t.id as BinderCoverStyle,
                      updatedAt: Date.now(),
                    })
                  }
                />
              ))}
            </div>

            <button
              type="button"
              className="btn-ghost shop-sm-btn"
              onClick={handleAutoFillPage}
              title="Fill empty slots on this page with your highest-value unplaced cards"
            >
              <Wand2 size={14} /> Auto-Fill
            </button>

            <button
              type="button"
              className="btn-ghost shop-sm-btn"
              onClick={() => {
                setMovingSource(null)
                setScreenshotMode(true)
              }}
              title="Hide controls for a clean native screenshot of your 3×3 binder page"
            >
              <Camera size={14} /> Screenshot View
            </button>

            <button
              type="button"
              className="btn-primary shop-sm-btn"
              disabled={exportBusy}
              onClick={() => void handleDownloadPng()}
            >
              <Download size={14} /> {exportBusy ? 'Rendering…' : 'Save Page PNG'}
            </button>

            <button
              type="button"
              className="btn-ghost shop-sm-btn"
              disabled={exportBusy}
              onClick={() => void handleCopyPng()}
            >
              {copyDone ? <Check size={14} /> : <Copy size={14} />}
              {copyDone ? 'Copied!' : 'Copy PNG'}
            </button>
          </div>
        </section>
      ) : (
        <div className="pcol-screenshot-exit-bar">
          <span>Clean Screenshot Mode — capture this 3×3 binder page or download PNG</span>
          <div className="pcol-screenshot-exit-btns">
            <button
              type="button"
              className="btn-primary shop-sm-btn"
              disabled={exportBusy}
              onClick={() => void handleDownloadPng()}
            >
              <Download size={14} /> Save PNG
            </button>
            <button
              type="button"
              className="btn-ghost shop-sm-btn"
              onClick={() => setScreenshotMode(false)}
            >
              <X size={14} /> Exit Screenshot View
            </button>
          </div>
        </div>
      )}

      {toast && <div className="shop-toast-bar">{toast}</div>}

      {/* Active Move Banner (works across all 10 pages on desktop & mobile!) */}
      {movingSource && movingCard && !screenshotMode && (
        <div className="pcol-move-banner">
          <ArrowLeftRight size={16} />
          <span>
            Moving <strong>{movingCard.name}</strong> (Page {movingSource.page + 1}, Slot{' '}
            {movingSource.slot + 1}) — click any pocket on this page or switch to Pages 1–10 and
            tap a destination slot to move or swap.
          </span>
          <button
            type="button"
            className="btn-ghost shop-sm-btn"
            onClick={() => setMovingSource(null)}
          >
            Cancel
          </button>
        </div>
      )}

      {/* 10-Page Binder Strip (also acts as Drag & Drop target for cross-page moves!) */}
      {!screenshotMode && (
        <div className="pcol-pages-bar" role="tablist" aria-label="Binder Pages 1 to 10">
          <button
            type="button"
            className="icon-btn pcol-page-arrow"
            disabled={activePage === 0}
            onClick={() => setActivePage((p) => Math.max(0, p - 1))}
            aria-label="Previous binder page"
          >
            <ChevronLeft size={16} />
          </button>

          <div className="pcol-pages-pills">
            {collection.pages.map((pg, idx) => {
              const count = pg.slots.filter(Boolean).length
              return (
                <button
                  key={idx}
                  type="button"
                  role="tab"
                  aria-selected={activePage === idx}
                  className={`pcol-page-pill tabular-nums ${activePage === idx ? 'active' : ''} ${dragOverPageTab === idx ? 'is-drop-target' : ''}`}
                  onClick={() => setActivePage(idx)}
                  onDragOver={(e) => {
                    if (!dragSource || dragSource.page === idx) return
                    e.preventDefault()
                    setDragOverPageTab(idx)
                  }}
                  onDragLeave={() => setDragOverPageTab((cur) => (cur === idx ? null : cur))}
                  onDrop={(e) => {
                    e.preventDefault()
                    setDragOverPageTab(null)
                    if (!dragSource || dragSource.page === idx) return
                    const { nextState, moved } = moveCardToFirstEmptySlotOnPage(
                      collection,
                      dragSource.page,
                      dragSource.slot,
                      idx,
                    )
                    if (moved) {
                      onChangeCollection(nextState)
                      setActivePage(idx)
                      flashToast(`Moved card to Page ${idx + 1}!`)
                    } else {
                      flashToast(`Page ${idx + 1} is full (9/9) — switch to it to swap a slot.`)
                    }
                    setDragSource(null)
                  }}
                  title={`Page ${idx + 1}: ${pg.title} (${count}/9 cards)`}
                >
                  <strong>{idx + 1}</strong>
                  <span className={count > 0 ? 'has-cards' : ''}>{count}/9</span>
                </button>
              )
            })}
          </div>

          <button
            type="button"
            className="icon-btn pcol-page-arrow"
            disabled={activePage === BINDER_PAGE_COUNT - 1}
            onClick={() => setActivePage((p) => Math.min(BINDER_PAGE_COUNT - 1, p + 1))}
            aria-label="Next binder page"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      )}

      {/* Authentic Stitched Leather 3x3 9-Pocket Binder Page */}
      <div className={`pcol-binder-book cover-${collection.coverStyle}`}>
        <div className="pcol-binder-header">
          <div className="pcol-binder-header-left">
            {screenshotMode ? (
              <h2 className="pcol-binder-static-title">{collection.binderTitle}</h2>
            ) : (
              <span className="pcol-binder-eyebrow">{collection.binderTitle}</span>
            )}

            <div className="pcol-page-title-row">
              {screenshotMode ? (
                <span className="pcol-page-static-sub">
                  {page.title} · Page {activePage + 1} of {BINDER_PAGE_COUNT}
                </span>
              ) : (
                <>
                  <input
                    type="text"
                    className="pcol-page-title-input"
                    value={page.title}
                    maxLength={40}
                    aria-label="Page Title"
                    onChange={(e) => {
                      const nextPages = collection.pages.map((p, idx) =>
                        idx === activePage ? { ...p, title: e.target.value } : p,
                      )
                      onChangeCollection({ ...collection, pages: nextPages, updatedAt: Date.now() })
                    }}
                  />
                  <span className="pcol-page-num-badge tabular-nums">
                    Page {activePage + 1}/{BINDER_PAGE_COUNT}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="pcol-binder-header-right tabular-nums">
            <span className="pcol-page-value-pill">
              {pageFilledCount}/9 Cards · Est. {formatGbp(pageValueGbp)}
            </span>
            {!screenshotMode && pageFilledCount > 0 && (
              <button
                type="button"
                className="icon-btn pcol-clear-page-btn"
                onClick={handleClearCurrentPage}
                title="Clear cards from this page"
                aria-label="Clear current page"
              >
                <Trash2 size={14} />
              </button>
            )}
          </div>
        </div>

        <div className="pcol-binder-spread">
          {/* Realistic Metallic 3-Ring Binder Spine */}
          <div className="pcol-binder-spine" aria-hidden="true">
            <div className="pcol-ring-unit">
              <span className="pcol-ring-metal" />
              <span className="pcol-ring-hole" />
            </div>
            <div className="pcol-ring-unit">
              <span className="pcol-ring-metal" />
              <span className="pcol-ring-hole" />
            </div>
            <div className="pcol-ring-unit">
              <span className="pcol-ring-metal" />
              <span className="pcol-ring-hole" />
            </div>
          </div>

          {/* Matte Black Side-Loading 3x3 9-Pocket Sheet */}
          <div className="pcol-pocket-sheet">
            <div className="pcol-grid-3x3">
              {page.slots.map((card, slotIdx) => {
                const isMovingThis =
                  movingSource?.page === activePage && movingSource?.slot === slotIdx
                const isDropOver = dragOverSlot === slotIdx

                return (
                  <div
                    key={slotIdx}
                    className={`pcol-pocket ${card ? 'is-filled' : 'is-empty'} ${isMovingThis ? 'is-moving-source' : ''} ${movingSource && !isMovingThis ? 'is-move-dest' : ''} ${isDropOver ? 'is-drag-over' : ''}`}
                    draggable={Boolean(card) && !screenshotMode}
                    onClick={() => handleSlotClick(slotIdx)}
                    onDragStart={(e) => {
                      if (!card || screenshotMode) return
                      setDragSource({ page: activePage, slot: slotIdx })
                      e.dataTransfer.effectAllowed = 'move'
                      e.dataTransfer.setData('text/plain', `${activePage}:${slotIdx}`)
                    }}
                    onDragEnd={() => {
                      setDragSource(null)
                      setDragOverSlot(null)
                      setDragOverPageTab(null)
                    }}
                    onDragOver={(e) => {
                      if (!dragSource) return
                      e.preventDefault()
                      setDragOverSlot(slotIdx)
                    }}
                    onDragLeave={() => setDragOverSlot((cur) => (cur === slotIdx ? null : cur))}
                    onDrop={(e) => {
                      e.preventDefault()
                      setDragOverSlot(null)
                      if (!dragSource) return
                      const next = moveOrSwapBinderSlot(
                        collection,
                        dragSource.page,
                        dragSource.slot,
                        activePage,
                        slotIdx,
                      )
                      onChangeCollection(next)
                      setDragSource(null)
                    }}
                  >
                    <div className="pcol-pocket-gloss" aria-hidden="true" />
                    {card ? (
                      <>
                        <div className="pcol-pocket-card-wrap">
                          <PokemonCardView card={card} size="sm" />
                        </div>

                        {!screenshotMode && (
                          <div className="pcol-pocket-actions">
                            <button
                              type="button"
                              className="pcol-slot-btn"
                              title="Inspect 3D Card"
                              onClick={(e) => {
                                e.stopPropagation()
                                onInspectCard(card)
                              }}
                            >
                              <Eye size={13} />
                            </button>
                            <button
                              type="button"
                              className={`pcol-slot-btn ${isMovingThis ? 'active' : ''}`}
                              title="Move or swap this card to another slot or page"
                              onClick={(e) => {
                                e.stopPropagation()
                                setMovingSource(
                                  isMovingThis ? null : { page: activePage, slot: slotIdx },
                                )
                              }}
                            >
                              <ArrowLeftRight size={13} />
                            </button>
                            <button
                              type="button"
                              className="pcol-slot-btn is-remove"
                              title="Remove card from this binder slot"
                              onClick={(e) => {
                                e.stopPropagation()
                                onChangeCollection(setCardInSlot(collection, activePage, slotIdx, null))
                                if (isMovingThis) setMovingSource(null)
                              }}
                            >
                              <X size={13} />
                            </button>
                          </div>
                        )}
                      </>
                    ) : !screenshotMode ? (
                      <div className="pcol-empty-pocket-cta">
                        <Plus size={20} />
                        <span>{movingSource ? 'Place Here' : `Add Slot ${slotIdx + 1}`}</span>
                      </div>
                    ) : null}
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        <div className="pcol-binder-footer">
          <span>
            {screenshotMode
              ? 'Stewling Pack Ripper • Personal 9-Pocket Collection Binder'
              : 'Tip: Drag cards between pockets or onto Pages 1–10 above — or tap the Move icon to reorganize on mobile'}
          </span>
        </div>
      </div>

      {/* Add Card to Pocket Modal (Portalled to document.body above top-nav!) */}
      {pickerTargetSlot !== null &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="modal-backdrop" onClick={() => setPickerTargetSlot(null)}>
            <div
              className="modal-panel pcol-picker-modal"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-header">
                <div className="modal-title-row">
                  <Sparkles size={18} />
                  <div>
                    <h2>
                      Add Card to Page {activePage + 1}, Slot {pickerTargetSlot + 1}
                    </h2>
                    <p>Choose any favourite card pulled in Free Rip or owned in your Card Shop Vault</p>
                  </div>
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => setPickerTargetSlot(null)}
                  aria-label="Close card picker"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="pcol-picker-controls">
                <div className="set-search-box pcol-picker-search">
                  <Search size={14} />
                  <input
                    type="text"
                    placeholder="Search card name, set, or rarity…"
                    value={pickerSearch}
                    onChange={(e) => setPickerSearch(e.target.value)}
                  />
                </div>
                <label className="shop-affordable-check">
                  <input
                    type="checkbox"
                    checked={pickerHitsOnly}
                    onChange={(e) => setPickerHitsOnly(e.target.checked)}
                  />
                  <span>Holo+ Hits only</span>
                </label>
                <label className="shop-affordable-check">
                  <input
                    type="checkbox"
                    checked={pickerHidePlaced}
                    onChange={(e) => setPickerHidePlaced(e.target.checked)}
                  />
                  <span>Hide already placed</span>
                </label>
              </div>

              <div className="pcol-picker-body">
                {allOwnedCards.length === 0 ? (
                  <div className="shop-empty-state">
                    <Sparkles size={26} />
                    <h3>No Cards Pulled Yet</h3>
                    <p>
                      Rip a few packs in <strong>Free Rip</strong> or buy singles in{' '}
                      <strong>Card Shop</strong> to start filling your Personal Collection Binder!
                    </p>
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => {
                        setPickerTargetSlot(null)
                        onGoToFreeRip()
                      }}
                    >
                      Go to Free Rip
                    </button>
                  </div>
                ) : pickerCards.length === 0 ? (
                  <div className="shop-empty-state">
                    <Search size={24} />
                    <h3>No Matching Cards</h3>
                    <p>Try clearing your search or unchecking &ldquo;Hide already placed&rdquo;.</p>
                  </div>
                ) : (
                  <div className="pcol-picker-grid">
                    {pickerCards.slice(0, 90).map(({ card, sourceLabel }) => (
                      <button
                        key={card.id}
                        type="button"
                        className="pcol-picker-card-btn"
                        onClick={() => {
                          onChangeCollection(
                            setCardInSlot(collection, activePage, pickerTargetSlot, card),
                          )
                          setPickerTargetSlot(null)
                        }}
                      >
                        <PokemonCardView card={card} size="sm" />
                        <div className="pcol-picker-card-meta">
                          <strong title={card.name}>{card.name}</strong>
                          <span>
                            {card.setName} ·{' '}
                            {card.marketPriceUsd !== null
                              ? formatUsdAsGbp(card.marketPriceUsd)
                              : sourceLabel}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}
