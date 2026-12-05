import { formatGbp, usdToGbp } from './currency'
import { buildCardImageAttempts } from './cardImageLoader'
import type { PackCard } from '../types'

export const BINDER_PAGE_COUNT = 10
export const SLOTS_PER_PAGE = 9
const STORAGE_KEY = 'stewling_personal_collection_v1'

export type BinderCoverStyle = 'obsidian' | 'royal' | 'crimson' | 'emerald' | 'gold'

export interface BinderCoverTheme {
  id: BinderCoverStyle
  name: string
  bg: string
  border: string
  ringColor: string
  swatch: string
}

export const BINDER_COVER_THEMES: BinderCoverTheme[] = [
  {
    id: 'obsidian',
    name: 'Obsidian Leather',
    bg: '#111624',
    border: '#334155',
    ringColor: '#94a3b8',
    swatch: '#1e293b',
  },
  {
    id: 'royal',
    name: 'Royal Sapphire',
    bg: '#0f1d3a',
    border: '#3b82f6',
    ringColor: '#bfdbfe',
    swatch: '#2563eb',
  },
  {
    id: 'crimson',
    name: 'Charizard Crimson',
    bg: '#2b1016',
    border: '#ef4444',
    ringColor: '#fecaca',
    swatch: '#dc2626',
  },
  {
    id: 'emerald',
    name: 'Rayquaza Emerald',
    bg: '#0c261d',
    border: '#10b981',
    ringColor: '#a7f3d0',
    swatch: '#059669',
  },
  {
    id: 'gold',
    name: 'Grail Vault Gold',
    bg: '#241b0c',
    border: '#f59e0b',
    ringColor: '#fde68a',
    swatch: '#d97706',
  },
]

export interface PersonalBinderPage {
  title: string
  /** Always length 9 (3x3 grid), null = empty pocket */
  slots: Array<PackCard | null>
}

export interface PersonalCollectionState {
  version: number
  binderTitle: string
  coverStyle: BinderCoverStyle
  pages: PersonalBinderPage[]
  updatedAt: number
}

export function createEmptyPersonalCollection(): PersonalCollectionState {
  const pages: PersonalBinderPage[] = Array.from({ length: BINDER_PAGE_COUNT }, (_, i) => ({
    title: i === 0 ? 'Favourite Pulls' : `Page ${i + 1}`,
    slots: Array.from({ length: SLOTS_PER_PAGE }, () => null),
  }))
  return {
    version: 1,
    binderTitle: 'My Personal Collection',
    coverStyle: 'obsidian',
    pages,
    updatedAt: Date.now(),
  }
}

export function loadPersonalCollection(): PersonalCollectionState {
  if (typeof window === 'undefined') return createEmptyPersonalCollection()
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return createEmptyPersonalCollection()
    const parsed = JSON.parse(raw) as Partial<PersonalCollectionState>
    const base = createEmptyPersonalCollection()
    if (!Array.isArray(parsed.pages)) return base

    const normalizedPages: PersonalBinderPage[] = Array.from(
      { length: BINDER_PAGE_COUNT },
      (_, pIdx) => {
        const src = parsed.pages?.[pIdx]
        const rawSlots = Array.isArray(src?.slots) ? src.slots : []
        const slots: Array<PackCard | null> = Array.from({ length: SLOTS_PER_PAGE }, (__, sIdx) => {
          const card = rawSlots[sIdx]
          return card && typeof card === 'object' && typeof card.id === 'string' ? card : null
        })
        return {
          title:
            typeof src?.title === 'string' && src.title.trim().length > 0
              ? src.title.slice(0, 40)
              : base.pages[pIdx].title,
          slots,
        }
      },
    )

    return {
      version: 1,
      binderTitle:
        typeof parsed.binderTitle === 'string' && parsed.binderTitle.trim().length > 0
          ? parsed.binderTitle.slice(0, 44)
          : base.binderTitle,
      coverStyle: BINDER_COVER_THEMES.some((t) => t.id === parsed.coverStyle)
        ? (parsed.coverStyle as BinderCoverStyle)
        : 'obsidian',
      pages: normalizedPages,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    }
  } catch {
    return createEmptyPersonalCollection()
  }
}

export function savePersonalCollection(state: PersonalCollectionState): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Ignore storage quota errors
  }
}

export function setCardInSlot(
  state: PersonalCollectionState,
  pageIndex: number,
  slotIndex: number,
  card: PackCard | null,
): PersonalCollectionState {
  if (pageIndex < 0 || pageIndex >= BINDER_PAGE_COUNT) return state
  if (slotIndex < 0 || slotIndex >= SLOTS_PER_PAGE) return state
  const pages = state.pages.map((p, idx) => {
    if (idx !== pageIndex) return p
    const nextSlots = [...p.slots]
    nextSlots[slotIndex] = card
    return { ...p, slots: nextSlots }
  })
  return { ...state, pages, updatedAt: Date.now() }
}

export function moveOrSwapBinderSlot(
  state: PersonalCollectionState,
  fromPage: number,
  fromSlot: number,
  toPage: number,
  toSlot: number,
): PersonalCollectionState {
  if (fromPage === toPage && fromSlot === toSlot) return state
  if (
    fromPage < 0 ||
    fromPage >= BINDER_PAGE_COUNT ||
    toPage < 0 ||
    toPage >= BINDER_PAGE_COUNT ||
    fromSlot < 0 ||
    fromSlot >= SLOTS_PER_PAGE ||
    toSlot < 0 ||
    toSlot >= SLOTS_PER_PAGE
  ) {
    return state
  }

  const sourceCard = state.pages[fromPage].slots[fromSlot]
  if (!sourceCard) return state
  const destCard = state.pages[toPage].slots[toSlot]

  const pages = state.pages.map((p, pIdx) => {
    if (pIdx !== fromPage && pIdx !== toPage) return p
    const nextSlots = [...p.slots]
    if (pIdx === fromPage) nextSlots[fromSlot] = destCard
    if (pIdx === toPage) nextSlots[toSlot] = sourceCard
    return { ...p, slots: nextSlots }
  })

  return { ...state, pages, updatedAt: Date.now() }
}

export function moveCardToFirstEmptySlotOnPage(
  state: PersonalCollectionState,
  fromPage: number,
  fromSlot: number,
  targetPage: number,
): { nextState: PersonalCollectionState; moved: boolean } {
  if (fromPage === targetPage) return { nextState: state, moved: false }
  const emptyIdx = state.pages[targetPage]?.slots.findIndex((s) => s === null) ?? -1
  if (emptyIdx === -1) return { nextState: state, moved: false }
  return {
    nextState: moveOrSwapBinderSlot(state, fromPage, fromSlot, targetPage, emptyIdx),
    moved: true,
  }
}

export function getPageValueGbp(page: PersonalBinderPage): number {
  let sum = 0
  for (const card of page.slots) {
    if (card?.marketPriceUsd && card.marketPriceUsd > 0) {
      sum += usdToGbp(card.marketPriceUsd)
    }
  }
  return Math.round(sum * 100) / 100
}

export function getTotalPlacedCards(state: PersonalCollectionState): number {
  let total = 0
  for (const p of state.pages) {
    for (const s of p.slots) {
      if (s) total += 1
    }
  }
  return total
}

/* ============================================================================
 * High-Resolution Shareable 3x3 Binder Page PNG Generator (<canvas>)
 * ============================================================================ */

function loadCorsImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    const timer = window.setTimeout(() => resolve(null), 9000)
    img.onload = () => {
      window.clearTimeout(timer)
      resolve(img)
    }
    img.onerror = () => {
      window.clearTimeout(timer)
      resolve(null)
    }
    img.src = url
  })
}

async function loadBestCardImg(card: PackCard): Promise<HTMLImageElement | null> {
  const attempts = buildCardImageAttempts(card)
  const tried = new Set<string>()
  for (const attempt of attempts) {
    if (tried.has(attempt.url)) continue
    tried.add(attempt.url)
    const img = await loadCorsImage(attempt.url)
    if (img && img.naturalWidth > 0) return img
    if (tried.size >= 4) break
  }
  return null
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + r)
  ctx.lineTo(x + w, y + h - r)
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  ctx.lineTo(x + r, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}

export async function renderPersonalBinderPagePng(
  state: PersonalCollectionState,
  pageIndex: number,
): Promise<Blob | null> {
  const page = state.pages[pageIndex]
  if (!page) return null

  const theme =
    BINDER_COVER_THEMES.find((t) => t.id === state.coverStyle) || BINDER_COVER_THEMES[0]

  const W = 1320
  const H = 1780
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  // Studio backdrop
  const bgGrad = ctx.createLinearGradient(0, 0, W, H)
  bgGrad.addColorStop(0, '#070b16')
  bgGrad.addColorStop(1, '#111827')
  ctx.fillStyle = bgGrad
  ctx.fillRect(0, 0, W, H)

  // Outer stitched leather binder cover
  const padX = 48
  const padY = 44
  const binderW = W - padX * 2
  const binderH = H - padY * 2

  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.62)'
  ctx.shadowBlur = 46
  ctx.shadowOffsetY = 20
  drawRoundedRect(ctx, padX, padY, binderW, binderH, 34)
  ctx.fillStyle = theme.bg
  ctx.fill()
  ctx.restore()

  // Metallic zipper teeth rim around outer portfolio edge
  ctx.save()
  drawRoundedRect(ctx, padX - 8, padY - 8, binderW + 16, binderH + 16, 40)
  ctx.setLineDash([4, 7])
  ctx.strokeStyle = 'rgba(203, 213, 225, 0.42)'
  ctx.lineWidth = 5
  ctx.stroke()
  ctx.restore()

  // Metallic zipper pull tab on right edge
  ctx.save()
  const pullX = padX + binderW + 2
  const pullY = padY + binderH / 2 - 44
  const pullGrad = ctx.createLinearGradient(pullX, pullY, pullX, pullY + 88)
  pullGrad.addColorStop(0, '#cbd5e1')
  pullGrad.addColorStop(0.55, '#475569')
  pullGrad.addColorStop(1, '#0f172a')
  drawRoundedRect(ctx, pullX, pullY, 22, 88, 9)
  ctx.fillStyle = pullGrad
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.restore()

  // Outer cover rim & inner dashed stitching
  drawRoundedRect(ctx, padX, padY, binderW, binderH, 34)
  ctx.strokeStyle = '#262e3e'
  ctx.lineWidth = 5
  ctx.stroke()

  ctx.save()
  drawRoundedRect(ctx, padX + 14, padY + 14, binderW - 28, binderH - 28, 24)
  ctx.setLineDash([10, 8])
  ctx.strokeStyle = 'rgba(255,255,255,0.18)'
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.restore()

  // Header typography
  const headerY = padY + 62
  ctx.fillStyle = '#f8fafc'
  ctx.font = '800 36px system-ui, -apple-system, sans-serif'
  ctx.fillText(state.binderTitle, padX + 58, headerY)

  ctx.fillStyle = '#94a3b8'
  ctx.font = '600 22px system-ui, -apple-system, sans-serif'
  ctx.fillText(`${page.title}  •  Page ${pageIndex + 1} of ${BINDER_PAGE_COUNT}`, padX + 58, headerY + 36)

  const pageVal = getPageValueGbp(page)
  const filledCount = page.slots.filter(Boolean).length
  const valText = `${filledCount}/9 Cards  •  Est. ${formatGbp(pageVal)}`
  ctx.textAlign = 'right'
  ctx.fillStyle = '#34d399'
  ctx.font = '700 24px system-ui, -apple-system, sans-serif'
  ctx.fillText(valText, W - padX - 44, headerY + 18)
  ctx.textAlign = 'left'

  // Ringless Vault-X matte black archival pocket sheet with sewn left gutter
  const sheetX = padX + 52
  const sheetY = padY + 128
  const sheetW = binderW - 96
  const sheetH = binderH - 200

  drawRoundedRect(ctx, sheetX, sheetY, sheetW, sheetH, 22)
  ctx.fillStyle = '#090d16'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'
  ctx.lineWidth = 2
  ctx.stroke()

  // Deep sewn book gutter shadow along left binding edge (ringless)
  ctx.save()
  const gutterGrad = ctx.createLinearGradient(sheetX, sheetY, sheetX + 44, sheetY)
  gutterGrad.addColorStop(0, 'rgba(0,0,0,0.82)')
  gutterGrad.addColorStop(0.55, 'rgba(0,0,0,0.28)')
  gutterGrad.addColorStop(1, 'rgba(0,0,0,0)')
  drawRoundedRect(ctx, sheetX, sheetY, 44, sheetH, 22)
  ctx.fillStyle = gutterGrad
  ctx.fill()
  ctx.restore()

  // Load all 9 card images concurrently
  const loadedImgs = await Promise.all(
    page.slots.map((card) => (card ? loadBestCardImg(card) : Promise.resolve(null))),
  )

  // Draw 3x3 pockets
  const innerPadX = 48
  const innerPadY = 38
  const gapX = 28
  const gapY = 26
  const pocketW = Math.floor((sheetW - innerPadX * 2 - gapX * 2) / 3)
  const pocketH = Math.floor((sheetH - innerPadY * 2 - gapY * 2) / 3)

  for (let i = 0; i < SLOTS_PER_PAGE; i++) {
    const row = Math.floor(i / 3)
    const col = i % 3
    const px = sheetX + innerPadX + col * (pocketW + gapX)
    const py = sheetY + innerPadY + row * (pocketH + gapY)

    // Matte pocket recess
    drawRoundedRect(ctx, px, py, pocketW, pocketH, 16)
    ctx.fillStyle = 'rgba(255,255,255,0.035)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(148,163,184,0.22)'
    ctx.lineWidth = 2
    ctx.stroke()

    const card = page.slots[i]
    const img = loadedImgs[i]
    if (card && img) {
      const cardPad = 10
      const availW = pocketW - cardPad * 2
      const availH = pocketH - cardPad * 2
      const ratio = img.naturalWidth / img.naturalHeight
      let drawW = availW
      let drawH = drawW / ratio
      if (drawH > availH) {
        drawH = availH
        drawW = drawH * ratio
      }
      const dx = px + (pocketW - drawW) / 2
      const dy = py + (pocketH - drawH) / 2

      ctx.save()
      ctx.shadowColor = 'rgba(0,0,0,0.55)'
      ctx.shadowBlur = 18
      ctx.shadowOffsetY = 8
      drawRoundedRect(ctx, dx, dy, drawW, drawH, 12)
      ctx.clip()
      ctx.drawImage(img, dx, dy, drawW, drawH)
      ctx.restore()

      // Subtle glossy sleeve sheen over pocket
      const sheen = ctx.createLinearGradient(px, py, px + pocketW, py + pocketH)
      sheen.addColorStop(0, 'rgba(255,255,255,0.12)')
      sheen.addColorStop(0.28, 'rgba(255,255,255,0.02)')
      sheen.addColorStop(1, 'transparent')
      drawRoundedRect(ctx, px, py, pocketW, pocketH, 16)
      ctx.fillStyle = sheen
      ctx.fill()
    } else if (!card) {
      ctx.fillStyle = 'rgba(148,163,184,0.25)'
      ctx.font = '600 18px system-ui, -apple-system, sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(`Slot ${i + 1}`, px + pocketW / 2, py + pocketH / 2 + 6)
      ctx.textAlign = 'left'
    }
  }

  // Footer watermark
  ctx.fillStyle = 'rgba(148,163,184,0.65)'
  ctx.font = '600 18px system-ui, -apple-system, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('Stewling Pack Ripper  •  Personal 9-Pocket Collection Binder', W / 2, H - padY - 22)
  ctx.textAlign = 'left'

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png', 0.96)
  })
}
