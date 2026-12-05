import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  ArrowLeftRight,
  BookMarked,
  BookOpen,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Eye,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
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

const TOTAL_DESKTOP_LEAVES = 6 // 0: Cover/P1, 1: P2/P3, 2: P4/P5, 3: P6/P7, 4: P8/P9, 5: P10/Back
const DESKTOP_SPREAD_LABELS = ['Cover', 'Pages 1–2', 'Pages 3–4', 'Pages 5–6', 'Pages 7–8', 'Pages 9–10']

function useIsMobileBinder(): boolean {
  const [isMobile, setIsMobile] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
    return window.matchMedia('(max-width: 767px)').matches
  })

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(max-width: 767px)')
    const onChange = (e: MediaQueryListEvent) => setIsMobile(e.matches)
    setIsMobile(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  return isMobile
}

export function PersonalCollectionPage({
  collection,
  freeRipEntries,
  shopInventory,
  onChangeCollection,
  onInspectCard,
  onGoToFreeRip,
}: PersonalCollectionPageProps) {
  const isMobile = useIsMobileBinder()

  // activePage (0..9) drives mobile single-page view & PNG export/picker focus
  const [activePage, setActivePage] = useState(0)
  // desktopSpread: 0 = Closed Cover, 1 = Pages 1-2, ..., 5 = Pages 9-10
  const [desktopSpread, setDesktopSpread] = useState(1)
  // Default to Viewing Mode so dragging/clicking/scrolling pages works freely like a real book!
  const [isEditMode, setIsEditMode] = useState(false)
  const [flipSoundOn, setFlipSoundOn] = useState(true)
  const [screenshotMode, setScreenshotMode] = useState(false)

  const canEdit = isEditMode && !screenshotMode

  const [movingSource, setMovingSource] = useState<{ page: number; slot: number } | null>(null)
  const [dragSource, setDragSource] = useState<{ page: number; slot: number } | null>(null)
  const [dragOverTarget, setDragOverTarget] = useState<{ page: number; slot: number } | null>(null)
  const [dragOverPageTab, setDragOverPageTab] = useState<number | null>(null)
  const [pickerTarget, setPickerTarget] = useState<{ page: number; slot: number } | null>(null)
  const [pickerSearch, setPickerSearch] = useState('')
  const [pickerHitsOnly, setPickerHitsOnly] = useState(false)
  const [pickerHidePlaced, setPickerHidePlaced] = useState(true)
  const [exportBusy, setExportBusy] = useState(false)
  const [copyDone, setCopyDone] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  // Live 3D page-drag state (Desktop & Mobile)
  const [desktopDrag, setDesktopDrag] = useState<{ leafIdx: number; angle: number } | null>(null)
  const [mobileDrag, setMobileDrag] = useState<{ leafIdx: number; angle: number; opacity: number } | null>(
    null,
  )

  const audioCtxRef = useRef<AudioContext | null>(null)
  const suppressClickUntilRef = useRef<number>(0)
  const wheelCooldownRef = useRef<number>(0)
  const desktopViewportRef = useRef<HTMLDivElement | null>(null)
  const desktopStageRef = useRef<HTMLDivElement | null>(null)
  const mobileStageRef = useRef<HTMLDivElement | null>(null)

  const desktopDragSessionRef = useRef<{
    leafIdx: number
    baseTurned: boolean
    startX: number
    startY: number
    pointerId: number
    engaged: boolean
    lastAngle: number
    targetEl: HTMLElement | null
  } | null>(null)

  const mobileDragSessionRef = useRef<{
    direction: 'next' | 'prev' | null
    leafIdx: number
    startX: number
    startY: number
    pointerId: number
    engaged: boolean
    lastAngle: number
    targetEl: HTMLElement | null
  } | null>(null)

  const playPageRustle = useCallback(() => {
    if (!flipSoundOn || typeof window === 'undefined') return
    try {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AudioCtor) return
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtor()
      }
      const ctx = audioCtxRef.current
      if (ctx.state === 'suspended') {
        void ctx.resume()
      }
      const dur = 0.16
      const bufferSize = Math.floor(ctx.sampleRate * dur)
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
      const data = buffer.getChannelData(0)
      for (let i = 0; i < bufferSize; i++) {
        const t = i / bufferSize
        const env = Math.sin(t * Math.PI) * (1 - t * 0.45)
        data[i] = (Math.random() * 2 - 1) * env * 0.2
      }
      const src = ctx.createBufferSource()
      src.buffer = buffer
      const filter = ctx.createBiquadFilter()
      filter.type = 'bandpass'
      filter.frequency.setValueAtTime(1650, ctx.currentTime)
      filter.frequency.exponentialRampToValueAtTime(640, ctx.currentTime + dur)
      filter.Q.value = 1.2
      const gain = ctx.createGain()
      gain.gain.setValueAtTime(0.32, ctx.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + dur)
      src.connect(filter)
      filter.connect(gain)
      gain.connect(ctx.destination)
      src.start()
    } catch {
      // Ignore audio autoplay blocks
    }
  }, [flipSoundOn])

  const flashToast = (msg: string) => {
    setToast(msg)
    window.setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur))
    }, 3200)
  }

  // Keep activePage synced with desktopSpread when switching views
  const goToDesktopSpread = useCallback(
    (nextSpread: number) => {
      const clamped = Math.max(0, Math.min(5, nextSpread))
      if (clamped !== desktopSpread) {
        playPageRustle()
      }
      setDesktopSpread(clamped)
      if (clamped >= 1) {
        const leftIdx = (clamped - 1) * 2
        setActivePage((cur) => (cur === leftIdx || cur === leftIdx + 1 ? cur : leftIdx))
      }
    },
    [desktopSpread, playPageRustle],
  )

  const goToMobilePage = useCallback(
    (nextPage: number) => {
      const clamped = Math.max(0, Math.min(BINDER_PAGE_COUNT - 1, nextPage))
      if (clamped !== activePage) {
        playPageRustle()
      }
      setActivePage(clamped)
      setDesktopSpread(Math.floor(clamped / 2) + 1)
    },
    [activePage, playPageRustle],
  )

  // Keyboard Left/Right arrow navigation (ignores inputs & modals)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (pickerTarget !== null) return
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase()
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return
      if (e.key === 'ArrowRight') {
        if (isMobile) {
          if (activePage < BINDER_PAGE_COUNT - 1) goToMobilePage(activePage + 1)
        } else {
          if (desktopSpread < 5) goToDesktopSpread(desktopSpread + 1)
        }
      } else if (e.key === 'ArrowLeft') {
        if (isMobile) {
          if (activePage > 0) goToMobilePage(activePage - 1)
        } else {
          if (desktopSpread > 0) goToDesktopSpread(desktopSpread - 1)
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [activePage, desktopSpread, goToDesktopSpread, goToMobilePage, isMobile, pickerTarget])

  // Mouse wheel / trackpad scroll over the desktop binder in Viewing Mode flips pages smoothly
  useEffect(() => {
    if (isMobile || isEditMode || screenshotMode) return
    const el = desktopViewportRef.current
    if (!el) return

    const onWheel = (e: WheelEvent) => {
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
      if (Math.abs(delta) < 12) return

      const wantsNext = delta > 0
      if (wantsNext && desktopSpread >= 5) return
      if (!wantsNext && desktopSpread <= 0) return

      e.preventDefault()
      const now = Date.now()
      if (now < wheelCooldownRef.current) return
      wheelCooldownRef.current = now + 420

      if (wantsNext) {
        goToDesktopSpread(desktopSpread + 1)
      } else {
        goToDesktopSpread(desktopSpread - 1)
      }
    }

    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [desktopSpread, goToDesktopSpread, isEditMode, isMobile, screenshotMode])

  const switchToViewMode = () => {
    setIsEditMode(false)
    setMovingSource(null)
    setDragSource(null)
    setDragOverTarget(null)
    setDragOverPageTab(null)
    setPickerTarget(null)
  }

  const switchToEditMode = () => {
    setIsEditMode(true)
    if (!isMobile && desktopSpread === 0) {
      goToDesktopSpread(1)
    }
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

  const totalPlaced = useMemo(() => getTotalPlacedCards(collection), [collection])
  const totalBinderValueGbp = useMemo(
    () =>
      Math.round(
        collection.pages.reduce((sum, pg) => sum + getPageValueGbp(pg), 0) * 100,
      ) / 100,
    [collection.pages],
  )

  const movingCard = movingSource
    ? collection.pages[movingSource.page]?.slots[movingSource.slot] ?? null
    : null

  const handleSlotClick = (pageIdx: number, slotIndex: number) => {
    if (!canEdit) return
    if (Date.now() < suppressClickUntilRef.current) return

    setActivePage(pageIdx)

    if (movingSource) {
      const next = moveOrSwapBinderSlot(
        collection,
        movingSource.page,
        movingSource.slot,
        pageIdx,
        slotIndex,
      )
      onChangeCollection(next)
      setMovingSource(null)
      return
    }

    const existing = collection.pages[pageIdx]?.slots[slotIndex]
    if (!existing) {
      setPickerTarget({ page: pageIdx, slot: slotIndex })
    }
  }

  const handleAutoFill = () => {
    const unplaced = allOwnedCards
      .map((c) => c.card)
      .filter((c) => !placedCardIds.has(c.id))
    if (unplaced.length === 0) {
      flashToast('No unplaced cards available — rip packs or buy singles to add more!')
      return
    }

    // Determine target page(s): mobile fills activePage; desktop fills visible spread (opens Spread 1 if on Cover)
    let targetPages: number[]
    if (isMobile) {
      targetPages = [activePage]
    } else {
      const openSpread = desktopSpread === 0 ? 1 : desktopSpread
      if (desktopSpread === 0) goToDesktopSpread(1)
      const leftIdx = (openSpread - 1) * 2
      targetPages = [leftIdx, leftIdx + 1]
    }

    let next = collection
    let added = 0
    for (const pIdx of targetPages) {
      for (let s = 0; s < SLOTS_PER_PAGE; s++) {
        if (!next.pages[pIdx].slots[s] && unplaced[added]) {
          next = setCardInSlot(next, pIdx, s, unplaced[added])
          added += 1
        }
      }
    }

    if (added === 0) {
      flashToast(
        isMobile
          ? 'This page is already full (9/9)! Flip to another page.'
          : 'Both pages on this spread are already full! Flip to the next spread.',
      )
      return
    }

    onChangeCollection(next)
    flashToast(
      targetPages.length === 2
        ? `Placed your top ${added} unplaced cards across Pages ${targetPages[0] + 1}–${targetPages[1] + 1}!`
        : `Placed your top ${added} unplaced cards onto Page ${targetPages[0] + 1}!`,
    )
  }

  const handleClearPage = (pageIdx: number) => {
    const filled = collection.pages[pageIdx]?.slots.filter(Boolean).length ?? 0
    if (filled === 0) return
    if (
      !window.confirm(
        `Clear all ${filled} cards from Page ${pageIdx + 1}? (Cards stay safe in your Binder/Vault)`,
      )
    ) {
      return
    }
    const nextPages = collection.pages.map((p, idx) =>
      idx === pageIdx ? { ...p, slots: Array.from({ length: SLOTS_PER_PAGE }, () => null) } : p,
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

  // ==================== DESKTOP 3D LEAF POINTER DRAG ====================
  const handleDesktopLeafPointerDown = (e: React.PointerEvent<HTMLDivElement>, leafIdx: number) => {
    if (e.button !== 0) return
    const isTopRight = leafIdx === desktopSpread
    const isTopLeft = leafIdx === desktopSpread - 1
    if (!isTopRight && !isTopLeft) return

    const target = e.target as HTMLElement | null
    const isCoverClosed = leafIdx === 0 && desktopSpread === 0

    // In Edit Mode, do not hijack card dragging/editing on open pages (only allow opening closed cover)
    if (canEdit && !isCoverClosed) {
      return
    }

    // In Viewing Mode, allow dragging/clicking ANYWHERE on the page except explicit buttons (e.g. Eye inspect / corner button)
    if (!isCoverClosed && target?.closest('button, input, .pcol-slot-btn, .pcol-corner-turn-btn')) {
      return
    }

    // Prevent browser text highlighting & native image drag while grabbing a page!
    e.preventDefault()
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // Ignore capture failure
    }

    desktopDragSessionRef.current = {
      leafIdx,
      baseTurned: isTopLeft,
      startX: e.clientX,
      startY: e.clientY,
      pointerId: e.pointerId,
      engaged: false,
      lastAngle: isTopLeft ? -180 : 0,
      targetEl: e.currentTarget,
    }
  }

  const handleDesktopLeafPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const sess = desktopDragSessionRef.current
    if (!sess) return
    const dx = e.clientX - sess.startX
    const dy = e.clientY - sess.startY

    if (!sess.engaged) {
      if (Math.abs(dx) < 5 || Math.abs(dx) < Math.abs(dy) * 0.65) return
      sess.engaged = true
    }

    const stageW = desktopStageRef.current?.getBoundingClientRect().width ?? 820
    const halfW = Math.max(160, stageW * 0.5)

    let deg: number
    if (!sess.baseTurned) {
      const prog = Math.max(0, Math.min(1, -dx / halfW))
      deg = -prog * 180
    } else {
      const prog = Math.max(0, Math.min(1, dx / halfW))
      deg = -180 + prog * 180
    }
    sess.lastAngle = deg
    setDesktopDrag({ leafIdx: sess.leafIdx, angle: deg })
  }

  const finishDesktopLeafDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const sess = desktopDragSessionRef.current
    if (!sess) return
    desktopDragSessionRef.current = null

    try {
      sess.targetEl?.releasePointerCapture(e.pointerId)
    } catch {
      // Ignore
    }

    if (sess.engaged) {
      suppressClickUntilRef.current = Date.now() + 260
      setDesktopDrag(null)

      if (!sess.baseTurned && sess.lastAngle < -26 && desktopSpread < 5) {
        goToDesktopSpread(desktopSpread + 1)
      } else if (sess.baseTurned && sess.lastAngle > -154 && desktopSpread > 0) {
        goToDesktopSpread(desktopSpread - 1)
      }
      return
    }

    // Simple click in Viewing Mode flips forward (right page / cover) or backward (left page)!
    if (!canEdit || (sess.leafIdx === 0 && desktopSpread === 0)) {
      if (!sess.baseTurned && desktopSpread < 5) {
        goToDesktopSpread(desktopSpread + 1)
      } else if (sess.baseTurned && desktopSpread > 0) {
        goToDesktopSpread(desktopSpread - 1)
      }
    }
  }

  // ==================== MOBILE 3D RINGLESS SLEEVE SWIPE/DRAG ====================
  const handleMobileStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (canEdit) return
    if (e.button !== 0 && e.pointerType === 'mouse') return
    const target = e.target as HTMLElement | null
    if (target?.closest('input, button, .pcol-slot-btn, .pcol-corner-turn-btn')) return

    if (e.pointerType === 'mouse') {
      e.preventDefault()
    }

    mobileDragSessionRef.current = {
      direction: null,
      leafIdx: activePage,
      startX: e.clientX,
      startY: e.clientY,
      pointerId: e.pointerId,
      engaged: false,
      lastAngle: 0,
      targetEl: e.currentTarget,
    }
  }

  const handleMobileStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const sess = mobileDragSessionRef.current
    if (!sess) return
    const dx = e.clientX - sess.startX
    const dy = e.clientY - sess.startY

    if (!sess.engaged) {
      if (Math.abs(dx) < 14) return
      if (Math.abs(dy) * 1.15 > Math.abs(dx)) {
        // User is scrolling vertically — cancel horizontal flip gesture
        mobileDragSessionRef.current = null
        return
      }
      const dir = dx < 0 ? 'next' : 'prev'
      if (dir === 'next' && activePage >= BINDER_PAGE_COUNT - 1) return
      if (dir === 'prev' && activePage <= 0) return

      sess.direction = dir
      sess.leafIdx = dir === 'next' ? activePage : activePage - 1
      sess.engaged = true
      try {
        sess.targetEl?.setPointerCapture(sess.pointerId)
      } catch {
        // Ignore
      }
    }

    const w = Math.max(200, mobileStageRef.current?.getBoundingClientRect().width ?? 340)
    if (sess.direction === 'next') {
      const prog = Math.max(0, Math.min(1, -dx / w))
      const angle = -prog * 158
      sess.lastAngle = angle
      setMobileDrag({ leafIdx: sess.leafIdx, angle, opacity: 1 - prog * 0.65 })
    } else if (sess.direction === 'prev') {
      const prog = Math.max(0, Math.min(1, dx / w))
      const angle = -158 + prog * 158
      sess.lastAngle = angle
      setMobileDrag({ leafIdx: sess.leafIdx, angle, opacity: 0.35 + prog * 0.65 })
    }
  }

  const finishMobileStageDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const sess = mobileDragSessionRef.current
    if (!sess) return
    mobileDragSessionRef.current = null

    if (sess.engaged) {
      try {
        sess.targetEl?.releasePointerCapture(e.pointerId)
      } catch {
        // Ignore
      }
      suppressClickUntilRef.current = Date.now() + 260
      setMobileDrag(null)

      if (sess.direction === 'next' && sess.lastAngle < -26 && activePage < BINDER_PAGE_COUNT - 1) {
        goToMobilePage(activePage + 1)
      } else if (sess.direction === 'prev' && sess.lastAngle > -132 && activePage > 0) {
        goToMobilePage(activePage - 1)
      }
    }
  }

  // ==================== SHARED 3x3 ARCHIVAL POCKET SHEET RENDERER ====================
  const renderPageSheet = (
    pageIdx: number,
    options: {
      cornerSide: 'right' | 'left'
      canTurnCorner: boolean
      onCornerTurn: () => void
      cornerTitle: string
    },
  ) => {
    const pg = collection.pages[pageIdx]
    const filledCount = pg.slots.filter(Boolean).length
    const valGbp = getPageValueGbp(pg)

    return (
      <>
        <div className="pcol-sheet-meta-bar">
          <div className="pcol-sheet-meta-left">
            {canEdit ? (
              <input
                type="text"
                className="pcol-sheet-title-input"
                value={pg.title}
                maxLength={36}
                aria-label={`Page ${pageIdx + 1} Title`}
                onFocus={() => setActivePage(pageIdx)}
                onChange={(e) => {
                  const nextPages = collection.pages.map((item, idx) =>
                    idx === pageIdx ? { ...item, title: e.target.value } : item,
                  )
                  onChangeCollection({ ...collection, pages: nextPages, updatedAt: Date.now() })
                }}
              />
            ) : (
              <span className="pcol-sheet-title-static">{pg.title}</span>
            )}
          </div>

          <div className="pcol-sheet-meta-right tabular-nums">
            <span className="pcol-sheet-val-pill">{formatGbp(valGbp)}</span>
            <span className="pcol-sheet-pg-pill">
              P{pageIdx + 1} · {filledCount}/9
            </span>
            {canEdit && filledCount > 0 && (
              <button
                type="button"
                className="pcol-sheet-clear-btn"
                onClick={(e) => {
                  e.stopPropagation()
                  handleClearPage(pageIdx)
                }}
                title={`Clear cards from Page ${pageIdx + 1}`}
                aria-label={`Clear Page ${pageIdx + 1}`}
              >
                <Trash2 size={12} />
              </button>
            )}
          </div>
        </div>

        <div className="pcol-grid-3x3">
          {pg.slots.map((card, slotIdx) => {
            const isMovingThis =
              canEdit && movingSource?.page === pageIdx && movingSource?.slot === slotIdx
            const isDropOver =
              canEdit && dragOverTarget?.page === pageIdx && dragOverTarget?.slot === slotIdx

            return (
              <div
                key={slotIdx}
                className={`pcol-pocket ${card ? 'is-filled' : 'is-empty'} ${canEdit ? 'is-editable' : 'is-view-only'} ${isMovingThis ? 'is-moving-source' : ''} ${canEdit && movingSource && !isMovingThis ? 'is-move-dest' : ''} ${isDropOver ? 'is-drag-over' : ''}`}
                draggable={Boolean(card) && canEdit}
                onClick={() => handleSlotClick(pageIdx, slotIdx)}
                onDragStart={(e) => {
                  if (!card || !canEdit) {
                    e.preventDefault()
                    return
                  }
                  setDragSource({ page: pageIdx, slot: slotIdx })
                  e.dataTransfer.effectAllowed = 'move'
                  e.dataTransfer.setData('text/plain', `${pageIdx}:${slotIdx}`)
                }}
                onDragEnd={() => {
                  setDragSource(null)
                  setDragOverTarget(null)
                  setDragOverPageTab(null)
                }}
                onDragOver={(e) => {
                  if (!dragSource || !canEdit) return
                  e.preventDefault()
                  setDragOverTarget({ page: pageIdx, slot: slotIdx })
                }}
                onDragLeave={() =>
                  setDragOverTarget((cur) =>
                    cur?.page === pageIdx && cur?.slot === slotIdx ? null : cur,
                  )
                }
                onDrop={(e) => {
                  if (!canEdit) return
                  e.preventDefault()
                  setDragOverTarget(null)
                  if (!dragSource) return
                  const next = moveOrSwapBinderSlot(
                    collection,
                    dragSource.page,
                    dragSource.slot,
                    pageIdx,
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
                      <PokemonCardView card={card} size="sm" interactive={false} />
                    </div>

                    {!screenshotMode && (
                      <div className="pcol-pocket-actions">
                        <button
                          type="button"
                          className="pcol-slot-btn is-inspect"
                          title="Inspect 3D Card"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation()
                            onInspectCard(card)
                          }}
                        >
                          <Eye size={12} />
                        </button>
                        {canEdit && (
                          <>
                            <button
                              type="button"
                              className={`pcol-slot-btn ${isMovingThis ? 'active' : ''}`}
                              title="Move or swap this card to another slot or page"
                              onClick={(e) => {
                                e.stopPropagation()
                                setMovingSource(
                                  isMovingThis ? null : { page: pageIdx, slot: slotIdx },
                                )
                              }}
                            >
                              <ArrowLeftRight size={12} />
                            </button>
                            <button
                              type="button"
                              className="pcol-slot-btn is-remove"
                              title="Remove card from this binder slot"
                              onClick={(e) => {
                                e.stopPropagation()
                                onChangeCollection(
                                  setCardInSlot(collection, pageIdx, slotIdx, null),
                                )
                                if (isMovingThis) setMovingSource(null)
                              }}
                            >
                              <X size={12} />
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </>
                ) : canEdit ? (
                  <div className="pcol-empty-pocket-cta">
                    <Plus size={16} />
                    <span>{movingSource ? 'Place' : `+${slotIdx + 1}`}</span>
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>

        <div className="pcol-leaf-glare" aria-hidden="true" />
        <div className="pcol-leaf-turn-shade" aria-hidden="true" />

        {!screenshotMode && options.canTurnCorner && (
          <button
            type="button"
            className={`pcol-corner-turn-btn side-${options.cornerSide}`}
            title={options.cornerTitle}
            aria-label={options.cornerTitle}
            onClick={(e) => {
              e.stopPropagation()
              options.onCornerTurn()
            }}
          />
        )}
      </>
    )
  }

  return (
    <div
      className={`pcol-stage ${screenshotMode ? 'is-screenshot-mode' : ''} ${canEdit ? 'is-edit-mode' : 'is-view-mode'}`}
    >
      {/* Top Toolbar (hidden in Clean Screenshot Mode) */}
      {!screenshotMode ? (
        <section className="pcol-toolbar">
          <div className="pcol-toolbar-left">
            <div className="pcol-title-edit-wrap">
              <BookMarked size={18} />
              {canEdit ? (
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
              ) : (
                <h2 className="pcol-title-static">{collection.binderTitle}</h2>
              )}
            </div>
            <span className="pcol-summary-meta tabular-nums">
              {totalPlaced}/{BINDER_PAGE_COUNT * SLOTS_PER_PAGE} slots · Est.{' '}
              {formatGbp(totalBinderValueGbp)} · {allOwnedCards.length} owned cards
            </span>
          </div>

          <div className="pcol-toolbar-right">
            {/* Prominent Viewing vs Edit Mode Switcher */}
            <div className="pcol-mode-switcher" role="group" aria-label="Binder Interaction Mode">
              <button
                type="button"
                className={`pcol-mode-btn ${!isEditMode ? 'active' : ''}`}
                onClick={switchToViewMode}
                title="Browse, scroll, and drag-flip binder pages freely"
              >
                <BookOpen size={14} /> Viewing
              </button>
              <button
                type="button"
                className={`pcol-mode-btn is-edit-tab ${isEditMode ? 'active' : ''}`}
                onClick={switchToEditMode}
                title="Add, move, remove cards, rename pages, and customize cover"
              >
                <Pencil size={13} /> Edit Binder
              </button>
            </div>

            {canEdit && (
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
            )}

            <button
              type="button"
              className="btn-ghost shop-sm-btn"
              onClick={() => setFlipSoundOn((v) => !v)}
              title={flipSoundOn ? 'Mute page-flip sound' : 'Enable page-flip sound'}
              aria-label={flipSoundOn ? 'Mute page-flip sound' : 'Enable page-flip sound'}
            >
              {flipSoundOn ? <Volume2 size={14} /> : <VolumeX size={14} />}
            </button>

            {!isMobile && !canEdit && (
              <button
                type="button"
                className="btn-ghost shop-sm-btn"
                onClick={() => goToDesktopSpread(desktopSpread === 0 ? 1 : 0)}
                title={desktopSpread === 0 ? 'Open binder cover' : 'Close binder cover'}
              >
                <BookOpen size={14} /> {desktopSpread === 0 ? 'Open Cover' : 'Close Cover'}
              </button>
            )}

            {canEdit && (
              <button
                type="button"
                className="btn-ghost shop-sm-btn"
                onClick={handleAutoFill}
                title="Fill empty slots on the current page/spread with your highest-value unplaced cards"
              >
                <Wand2 size={14} /> Auto-Fill
              </button>
            )}

            {!canEdit && (
              <>
                <button
                  type="button"
                  className="btn-ghost shop-sm-btn"
                  onClick={() => {
                    setMovingSource(null)
                    if (!isMobile && desktopSpread === 0) {
                      setDesktopSpread(1)
                      setActivePage(0)
                    }
                    setScreenshotMode(true)
                  }}
                  title="Hide controls for a clean native screenshot of your binder"
                >
                  <Camera size={14} /> Screenshot View
                </button>

                <button
                  type="button"
                  className="btn-primary shop-sm-btn"
                  disabled={exportBusy}
                  onClick={() => void handleDownloadPng()}
                >
                  <Download size={14} />{' '}
                  {exportBusy ? 'Rendering…' : `Save P${activePage + 1} PNG`}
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
              </>
            )}
          </div>
        </section>
      ) : (
        <div className="pcol-screenshot-exit-bar">
          <span>
            Clean Screenshot Mode — {collection.binderTitle} (
            {isMobile
              ? `Page ${activePage + 1}`
              : `Pages ${(Math.max(1, desktopSpread) - 1) * 2 + 1}–${Math.max(1, desktopSpread) * 2}`}
            )
          </span>
          <div className="pcol-screenshot-exit-btns">
            <button
              type="button"
              className="btn-primary shop-sm-btn"
              disabled={exportBusy}
              onClick={() => void handleDownloadPng()}
            >
              <Download size={14} /> Save P{activePage + 1} PNG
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

      {/* Subtle Edit Mode Banner */}
      {canEdit && !movingSource && (
        <div className="pcol-edit-mode-banner">
          <Pencil size={15} />
          <span>
            <strong>Edit Mode:</strong> Tap empty pockets to add cards, drag or move cards between
            slots, rename pages, or change cover color.
          </span>
          <button type="button" className="btn-primary shop-sm-btn" onClick={switchToViewMode}>
            <Check size={14} /> Done Editing
          </button>
        </div>
      )}

      {/* Active Move Banner (works across all 10 pages on desktop & mobile!) */}
      {canEdit && movingSource && movingCard && (
        <div className="pcol-move-banner">
          <ArrowLeftRight size={16} />
          <span>
            Moving <strong>{movingCard.name}</strong> (Page {movingSource.page + 1}, Slot{' '}
            {movingSource.slot + 1}) — click any pocket on this spread or flip pages and tap a
            destination slot to move or swap.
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

      {/* Navigation Bar: Spread Controls on Desktop, 10-Page Strip on Mobile */}
      {!screenshotMode && (
        <div className="pcol-pages-bar" role="tablist" aria-label="Binder Page Navigation">
          <button
            type="button"
            className="icon-btn pcol-page-arrow"
            disabled={isMobile ? activePage === 0 : desktopSpread === 0}
            onClick={() =>
              isMobile ? goToMobilePage(activePage - 1) : goToDesktopSpread(desktopSpread - 1)
            }
            aria-label="Previous binder page"
          >
            <ChevronLeft size={16} />
          </button>

          {isMobile ? (
            <div className="pcol-pages-pills">
              {collection.pages.map((pg, idx) => {
                const count = pg.slots.filter(Boolean).length
                return (
                  <button
                    key={idx}
                    type="button"
                    role="tab"
                    aria-selected={activePage === idx}
                    className={`pcol-page-pill tabular-nums ${activePage === idx ? 'active' : ''}`}
                    onClick={() => goToMobilePage(idx)}
                    title={`Page ${idx + 1}: ${pg.title} (${count}/9 cards)`}
                  >
                    <strong>P{idx + 1}</strong>
                    <span className={count > 0 ? 'has-cards' : ''}>{count}/9</span>
                  </button>
                )
              })}
            </div>
          ) : (
            <div className="pcol-spread-pills">
              {DESKTOP_SPREAD_LABELS.map((label, sIdx) => {
                const leftIdx = (sIdx - 1) * 2
                const rightIdx = leftIdx + 1
                const spreadCount =
                  sIdx === 0
                    ? totalPlaced
                    : (collection.pages[leftIdx]?.slots.filter(Boolean).length ?? 0) +
                      (collection.pages[rightIdx]?.slots.filter(Boolean).length ?? 0)
                const isDropTarget = dragOverPageTab === sIdx && sIdx > 0

                return (
                  <button
                    key={sIdx}
                    type="button"
                    role="tab"
                    aria-selected={desktopSpread === sIdx}
                    className={`pcol-page-pill pcol-spread-pill tabular-nums ${desktopSpread === sIdx ? 'active' : ''} ${isDropTarget ? 'is-drop-target' : ''}`}
                    onClick={() => goToDesktopSpread(sIdx)}
                    onDragOver={(e) => {
                      if (!dragSource || sIdx === 0) return
                      e.preventDefault()
                      setDragOverPageTab(sIdx)
                    }}
                    onDragLeave={() => setDragOverPageTab((cur) => (cur === sIdx ? null : cur))}
                    onDrop={(e) => {
                      e.preventDefault()
                      setDragOverPageTab(null)
                      if (!dragSource || sIdx === 0) return
                      // Try left page first, then right page of the target spread
                      const tryLeft = moveCardToFirstEmptySlotOnPage(
                        collection,
                        dragSource.page,
                        dragSource.slot,
                        leftIdx,
                      )
                      if (tryLeft.moved) {
                        onChangeCollection(tryLeft.nextState)
                        goToDesktopSpread(sIdx)
                        flashToast(`Moved card to Page ${leftIdx + 1}!`)
                      } else {
                        const tryRight = moveCardToFirstEmptySlotOnPage(
                          collection,
                          dragSource.page,
                          dragSource.slot,
                          rightIdx,
                        )
                        if (tryRight.moved) {
                          onChangeCollection(tryRight.nextState)
                          goToDesktopSpread(sIdx)
                          flashToast(`Moved card to Page ${rightIdx + 1}!`)
                        } else {
                          flashToast(
                            `Pages ${leftIdx + 1}–${rightIdx + 1} are full (18/18) — open them to swap a slot.`,
                          )
                        }
                      }
                      setDragSource(null)
                    }}
                  >
                    <strong>{label}</strong>
                    <span className={spreadCount > 0 ? 'has-cards' : ''}>
                      {sIdx === 0 ? `${totalPlaced}/90` : `${spreadCount}/18`}
                    </span>
                  </button>
                )
              })}
            </div>
          )}

          <button
            type="button"
            className="icon-btn pcol-page-arrow"
            disabled={isMobile ? activePage === BINDER_PAGE_COUNT - 1 : desktopSpread === 5}
            onClick={() =>
              isMobile ? goToMobilePage(activePage + 1) : goToDesktopSpread(desktopSpread + 1)
            }
            aria-label="Next binder page"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      )}

      {/* ==================== BINDER BOOK VIEWPORT ==================== */}
      {!isMobile ? (
        /* DESKTOP: Vault-X Ringless Zip Portfolio (2-Page 3D Flipping Book Spread) */
        <div className="pcol-book-viewport" ref={desktopViewportRef}>
          <div
            className={`pcol-zip-board cover-${collection.coverStyle} ${desktopSpread === 0 ? 'is-closed' : ''}`}
            style={{ transform: desktopSpread === 0 ? 'translateX(-25%)' : 'translateX(0)' }}
          >
            {/* Two stitched leather halves so left half hides cleanly when cover is closed */}
            <div className={`pcol-board-half left cover-${collection.coverStyle}`} aria-hidden="true" />
            <div className={`pcol-board-half right cover-${collection.coverStyle}`} aria-hidden="true" />
            <div className="pcol-zip-teeth-rim" aria-hidden="true" />
            <div className="pcol-zip-pull-tab" aria-hidden="true" />
            <div className="pcol-page-stack-edge left" aria-hidden="true" />
            <div className="pcol-page-stack-edge right" aria-hidden="true" />

            <div className="pcol-book-stage" ref={desktopStageRef}>
              <div className="pcol-inside-lining left" aria-hidden="true">
                Stewling Archival Vault-X
              </div>
              <div className="pcol-inside-lining right" aria-hidden="true">
                End of Portfolio
              </div>
              <div className="pcol-sewn-gutter" aria-hidden="true" />

              {Array.from({ length: TOTAL_DESKTOP_LEAVES }, (_, leafIdx) => {
                const isTurned = leafIdx < desktopSpread
                const isBeingDragged = desktopDrag?.leafIdx === leafIdx
                const angle = isBeingDragged ? desktopDrag.angle : isTurned ? -180 : 0
                const zIndex = isBeingDragged ? 45 : isTurned ? 10 + leafIdx : 30 - leafIdx
                const isInteractiveLeaf =
                  leafIdx === desktopSpread || leafIdx === desktopSpread - 1

                return (
                  <div
                    key={leafIdx}
                    className={`pcol-zip-leaf ${isBeingDragged ? 'is-dragging' : ''} ${isInteractiveLeaf ? 'is-interactive' : ''}`}
                    style={{
                      transform: `rotateY(${angle.toFixed(1)}deg)`,
                      zIndex,
                    }}
                    onDragStart={(e) => {
                      if (!canEdit) e.preventDefault()
                    }}
                    onPointerDown={(e) => handleDesktopLeafPointerDown(e, leafIdx)}
                    onPointerMove={handleDesktopLeafPointerMove}
                    onPointerUp={finishDesktopLeafDrag}
                    onPointerCancel={finishDesktopLeafDrag}
                  >
                    {/* FRONT FACE (Right side when unturned) */}
                    <div
                      className={`pcol-leaf-face front ${leafIdx === 0 ? `is-leather-cover cover-${collection.coverStyle}` : ''}`}
                    >
                      {leafIdx === 0 ? (
                        <>
                          <div className="pcol-cover-front-inner">
                            <div className="pcol-cover-crest" aria-hidden="true">
                              <span className="pcol-cover-crest-core" />
                            </div>
                            <span className="pcol-cover-series">Stewling Collector Series</span>
                            <h2 className="pcol-cover-title">{collection.binderTitle}</h2>
                            <p className="pcol-cover-sub tabular-nums">
                              Ringless Zip Portfolio · {totalPlaced}/90 Slots · Est.{' '}
                              {formatGbp(totalBinderValueGbp)}
                            </p>
                            <span className="pcol-cover-open-cta">
                              Click or Drag to Open Portfolio →
                            </span>
                          </div>
                          <div className="pcol-leaf-glare" aria-hidden="true" />
                        </>
                      ) : (
                        renderPageSheet(leafIdx * 2 - 1, {
                          cornerSide: 'right',
                          canTurnCorner: leafIdx < TOTAL_DESKTOP_LEAVES - 1,
                          onCornerTurn: () => goToDesktopSpread(desktopSpread + 1),
                          cornerTitle: 'Flip to next spread',
                        })
                      )}
                    </div>

                    {/* BACK FACE (Left side when turned) */}
                    <div className="pcol-leaf-face back">
                      {leafIdx < 5 ? (
                        renderPageSheet(leafIdx * 2, {
                          cornerSide: 'left',
                          canTurnCorner: true,
                          onCornerTurn: () => goToDesktopSpread(desktopSpread - 1),
                          cornerTitle:
                            leafIdx === 0 ? 'Close binder cover' : 'Flip to previous spread',
                        })
                      ) : (
                        <div className="pcol-back-cover-lining">
                          <span>Stewling Archival Vault-X Portfolio</span>
                          <small>90 Archival Side-Loading Pockets</small>
                          <div className="pcol-leaf-glare" aria-hidden="true" />
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      ) : (
        /* MOBILE: Single-Page 3x3 Sleeve Flip — Ringless Vault-X Zip Portfolio Style */
        <div className="pcol-book-viewport is-mobile">
          <div className={`pcol-mobile-zip-board cover-${collection.coverStyle}`}>
            <div className="pcol-zip-teeth-rim" aria-hidden="true" />
            <div className="pcol-zip-pull-tab" aria-hidden="true" />
            <div className="pcol-page-stack-edge right" aria-hidden="true" />
            <div className="pcol-mobile-sewn-gutter" aria-hidden="true" />

            <div
              className="pcol-mobile-sheets-stage"
              ref={mobileStageRef}
              onPointerDown={handleMobileStagePointerDown}
              onPointerMove={handleMobileStagePointerMove}
              onPointerUp={finishMobileStageDrag}
              onPointerCancel={finishMobileStageDrag}
            >
              {collection.pages.map((_, pIdx) => {
                const isTurned = pIdx < activePage
                const isBeingDragged = mobileDrag?.leafIdx === pIdx
                const angle = isBeingDragged ? mobileDrag.angle : isTurned ? -162 : 0
                const opacity = isBeingDragged ? mobileDrag.opacity : isTurned ? 0 : 1
                const zIndex = isBeingDragged ? 50 : isTurned ? 10 + pIdx : 30 - pIdx
                const isCurrent = pIdx === activePage

                return (
                  <div
                    key={pIdx}
                    className={`pcol-mobile-leaf ${isBeingDragged ? 'is-dragging' : ''}`}
                    style={{
                      transform: `rotateY(${angle.toFixed(1)}deg)`,
                      opacity,
                      zIndex,
                      pointerEvents: isCurrent ? 'auto' : 'none',
                    }}
                  >
                    <div className="pcol-leaf-face front">
                      {renderPageSheet(pIdx, {
                        cornerSide: 'right',
                        canTurnCorner: pIdx < BINDER_PAGE_COUNT - 1,
                        onCornerTurn: () => goToMobilePage(pIdx + 1),
                        cornerTitle: 'Flip to next page',
                      })}
                    </div>
                    <div className="pcol-leaf-face back pcol-mobile-leaf-back">
                      <span>PAGE {pIdx + 1}</span>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {!screenshotMode && (
        <div className="pcol-binder-footer">
          <span>
            {canEdit
              ? isMobile
                ? 'Edit Mode: Tap any empty pocket to add a card, or use the Move/Remove icons on cards'
                : 'Edit Mode: Click empty pockets to add cards, drag cards between pockets or onto spreads above, or click Done Editing to flip freely'
              : isMobile
                ? 'Viewing Mode: Swipe left or right anywhere on the sheet to flip pages · Switch to Edit Binder to make changes'
                : 'Viewing Mode: Drag anywhere on a page, click either page, scroll with your mouse wheel, or use ← / → arrow keys to flip pages'}
          </span>
        </div>
      )}

      {/* Add Card to Pocket Modal (Portalled to document.body above top-nav!) */}
      {pickerTarget !== null &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="modal-backdrop" onClick={() => setPickerTarget(null)}>
            <div
              className="modal-panel pcol-picker-modal"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-header">
                <div className="modal-title-row">
                  <Sparkles size={18} />
                  <div>
                    <h2>
                      Add Card to Page {pickerTarget.page + 1}, Slot {pickerTarget.slot + 1}
                    </h2>
                    <p>Choose any favourite card pulled in Free Rip or owned in your Card Shop Vault</p>
                  </div>
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => setPickerTarget(null)}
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
                        setPickerTarget(null)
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
                            setCardInSlot(collection, pickerTarget.page, pickerTarget.slot, card),
                          )
                          setPickerTarget(null)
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
