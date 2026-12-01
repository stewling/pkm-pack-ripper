import type { PackCard } from '../types'

const workingUrlByCardId = new Map<string, string>()

/**
 * Maps TCGdex set IDs (e.g. sv03.5, sv05, swsh12.5) to images.pokemontcg.io set codes
 * for secondary CDN fallback if assets.tcgdex.net temporarily rate-limits or lacks an image.
 */
function toPokemonTcgIoSetId(tcgdexSetId: string): string | null {
  const s = (tcgdexSetId || '').trim().toLowerCase()
  if (!s || s.startsWith('me') || s === '30th' || s.startsWith('fpi') || s.startsWith('tt') || s.startsWith('gm')) {
    return null
  }
  const exactMap: Record<string, string> = {
    'sv01': 'sv1',
    'sv02': 'sv2',
    'sv03': 'sv3',
    'sv03.5': 'sv3pt5',
    'sv04': 'sv4',
    'sv04.5': 'sv4pt5',
    'sv05': 'sv5',
    'sv06': 'sv6',
    'sv06.5': 'sv6pt5',
    'sv07': 'sv7',
    'sv08': 'sv8',
    'sv08.5': 'sv8pt5',
    'sv09': 'sv9',
    'sv10': 'sv10',
    'swsh3.5': 'swsh35',
    'swsh4.5': 'swsh45',
    'swsh10.5': 'pgo',
    'swsh12.5': 'swsh12pt5',
    'sm3.5': 'sm35',
    'sm7.5': 'sm75',
    'sm115': 'sm115',
    'cel25': 'cel25',
    'cel25cc': 'cel25c',
    'g1': 'g1',
    'mc21': 'mcd21',
    'mc22': 'mcd22',
  }
  if (exactMap[s]) return exactMap[s]
  if (/^(base|gym|neo|ecard|ex|dp|pl|hgss|col|bw|xy|sm|swsh|pop|det|dv|dc)/.test(s)) {
    return s.replace(/\.5$/, 'pt5')
  }
  return null
}

function normalizeLocalNumber(localId: string): string {
  const clean = (localId || '').trim()
  if (/^\d+$/.test(clean)) return String(Number.parseInt(clean, 10))
  return clean
}

export interface ImageAttempt {
  url: string
  delayMs: number
}

export function getRememberedCardUrl(cardId: string): string | undefined {
  return workingUrlByCardId.get(cardId)
}

export function rememberCardImageUrl(cardId: string, url: string): void {
  if (!cardId || !url) return
  workingUrlByCardId.set(cardId, url)
}

/**
 * Returns an ordered list of resilient image attempts with polite backoff delays:
 * 1. Remembered working URL (if already loaded once this session)
 * 2. Primary high.webp (immediate)
 * 3. Backoff retry of high.webp (650ms — recovers cleanly from Cloudflare burst hiccups)
 * 4. Lightweight low.webp (500ms)
 * 5. TCGdex high.png fallback (700ms)
 * 6. Secondary CDN images.pokemontcg.io hires/standard fallback (400ms)
 * 7. Final clean retry of high.webp (1600ms)
 */
export function buildCardImageAttempts(card: PackCard): ImageAttempt[] {
  const attempts: ImageAttempt[] = []
  const seenBase = new Set<string>()

  const pushUnique = (url: string | undefined, delayMs: number, allowDuplicateKey?: string) => {
    if (!url) return
    const key = allowDuplicateKey ?? url
    if (seenBase.has(key)) return
    seenBase.add(key)
    attempts.push({ url, delayMs })
  }

  const remembered = workingUrlByCardId.get(card.id)
  if (remembered) {
    pushUnique(remembered, 0)
  }

  const isLocal = card.imageUrl.startsWith('/')
  pushUnique(card.imageUrl, 0)

  if (isLocal) {
    if (card.lowImageUrl && card.lowImageUrl !== card.imageUrl) {
      pushUnique(card.lowImageUrl, 250)
    }
    return attempts
  }

  // Polite retry of primary URL (with tiny cache-buster query so browser actually re-requests after a 429/reset)
  const sep = card.imageUrl.includes('?') ? '&' : '?'
  pushUnique(`${card.imageUrl}${sep}retry=1`, 650, 'retry-1')

  // Lightweight low.webp fallback
  if (card.lowImageUrl && card.lowImageUrl !== card.imageUrl) {
    pushUnique(card.lowImageUrl, 550)
  }

  // PNG fallback on TCGdex CDN
  if (card.imageUrl.endsWith('/high.webp')) {
    pushUnique(card.imageUrl.replace(/\/high\.webp$/, '/high.png'), 600)
  }

  // Secondary CDN fallback (images.pokemontcg.io) for non-ME/30th sets
  const ptcgSet = toPokemonTcgIoSetId(card.setId)
  const num = normalizeLocalNumber(card.localId)
  if (ptcgSet && num) {
    pushUnique(`https://images.pokemontcg.io/${ptcgSet}/${encodeURIComponent(num)}_hires.png`, 350)
    pushUnique(`https://images.pokemontcg.io/${ptcgSet}/${encodeURIComponent(num)}.png`, 300)
  }

  // Final delayed retry of primary high.webp after Cloudflare rate-limit window clears
  pushUnique(`${card.imageUrl}${sep}retry=2`, 1600, 'retry-2')

  return attempts
}

/**
 * Global staggered preload queue (max 3 concurrent, 55ms spacing)
 * so opening packs never blasts Cloudflare/TCGdex with dozens of simultaneous requests.
 */
const MAX_CONCURRENT_PRELOADS = 3
const PRELOAD_STAGGER_MS = 55

let preloadQueue: Array<{ cardId: string; url: string }> = []
let activePreloads = 0
let preloadTimer: number | null = null

function pumpPreloadQueue() {
  if (typeof window === 'undefined') return
  while (activePreloads < MAX_CONCURRENT_PRELOADS && preloadQueue.length > 0) {
    const next = preloadQueue.shift()!
    if (workingUrlByCardId.has(next.cardId)) continue

    activePreloads += 1
    const img = new Image()
    img.decoding = 'async'
    const finish = (ok: boolean) => {
      if (ok) workingUrlByCardId.set(next.cardId, next.url)
      activePreloads = Math.max(0, activePreloads - 1)
      if (preloadQueue.length > 0 && preloadTimer === null) {
        preloadTimer = window.setTimeout(() => {
          preloadTimer = null
          pumpPreloadQueue()
        }, PRELOAD_STAGGER_MS)
      }
    }
    img.onload = () => finish(true)
    img.onerror = () => finish(false)
    img.src = next.url
  }
}

export function enqueueStaggeredPackPreload(cards: PackCard[]): void {
  if (typeof window === 'undefined') return
  // Keep only the latest single pack in the preload queue (never queue hundreds of box cards)
  if (cards.length > 15) return
  preloadQueue = cards
    .filter((c) => c.imageUrl && !workingUrlByCardId.has(c.id))
    .map((c) => ({ cardId: c.id, url: c.imageUrl }))
  pumpPreloadQueue()
}
