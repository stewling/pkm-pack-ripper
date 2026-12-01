import type { CardFinish, HitTier, PackCard, SavedBinderEntry } from '../types'

const UID_COOKIE = 'stewling_uid'
const PACKS_COOKIE = 'stewling_packs'
const CHUNK_COUNT_COOKIE = 'stewling_bc'
const CHUNK_PREFIX = 'stewling_b'
const MAX_COOKIE_CHARS = 3200
const MAX_CHUNKS = 24
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365 // 1 year

const FINISH_LIST: CardFinish[] = [
  'normal',
  'reverse-holo',
  'holo',
  'double-rare',
  'illustration-rare',
  'ultra-rare',
  'special-illustration-rare',
  'hyper-rare',
]

const FINISH_TO_CODE = new Map<CardFinish, number>(
  FINISH_LIST.map((f, i) => [f, i]),
)

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null
  const prefix = `${name}=`
  const parts = document.cookie.split(';')
  for (const raw of parts) {
    const trimmed = raw.trim()
    if (trimmed.startsWith(prefix)) {
      try {
        return decodeURIComponent(trimmed.slice(prefix.length))
      } catch {
        return trimmed.slice(prefix.length)
      }
    }
  }
  return null
}

function writeCookie(name: string, value: string, maxAgeSec = COOKIE_MAX_AGE) {
  if (typeof document === 'undefined') return
  const encoded = encodeURIComponent(value)
  document.cookie = `${name}=${encoded}; Max-Age=${maxAgeSec}; Path=/; SameSite=Lax`
}

function deleteCookie(name: string) {
  if (typeof document === 'undefined') return
  document.cookie = `${name}=; Max-Age=0; Path=/; SameSite=Lax`
}

export function getOrCreateUserCookieId(): string {
  const existing = readCookie(UID_COOKIE)
  if (existing && /^[a-zA-Z0-9_-]{4,32}$/.test(existing)) {
    return existing
  }
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 10)
      : Math.random().toString(36).slice(2, 12)
  const fresh = `u_${rand}`
  writeCookie(UID_COOKIE, fresh)
  return fresh
}

export function loadPacksRippedFromCookie(): number {
  const raw = readCookie(PACKS_COOKIE)
  if (!raw) return 0
  const parsed = Number.parseInt(raw, 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0
}

export function savePacksRippedToCookie(count: number) {
  writeCookie(PACKS_COOKIE, String(Math.max(0, Math.floor(count))))
}

interface CompactBinderRow {
  id: string
  finish: CardFinish
  hitTier: HitTier
  count: number
  priceCents: number
  lastPulledSec: number
  name: string
  setName: string
  imagePath: string
}

const IMAGE_BASE = 'https://assets.tcgdex.net/en/'

function compressImageUrl(url: string): string {
  if (url.startsWith(IMAGE_BASE) && url.endsWith('/high.webp')) {
    return url.slice(IMAGE_BASE.length, -'/high.webp'.length)
  }
  return url
}

function expandImageUrl(compressed: string): { high: string; low: string } {
  if (compressed.startsWith('http://') || compressed.startsWith('https://')) {
    return { high: compressed, low: compressed }
  }
  return {
    high: `${IMAGE_BASE}${compressed}/high.webp`,
    low: `${IMAGE_BASE}${compressed}/low.webp`,
  }
}

function cleanField(val: string): string {
  return val.replace(/[~|]/g, ' ').trim()
}

function serializeRows(entries: SavedBinderEntry[]): string {
  return entries
    .map((entry) => {
      const c = entry.card
      const fCode = FINISH_TO_CODE.get(c.finish) ?? 0
      const priceCents = c.marketPriceUsd !== null ? Math.round(c.marketPriceUsd * 100) : -1
      const tsSec = Math.floor((entry.lastPulledAt || Date.now()) / 1000)
      return [
        cleanField(c.id),
        String(fCode),
        String(c.hitTier),
        String(entry.count),
        String(priceCents),
        String(tsSec),
        cleanField(c.name).slice(0, 32),
        cleanField(c.setName).slice(0, 28),
        cleanField(compressImageUrl(c.imageUrl)),
      ].join('|')
    })
    .join('~')
}

function finishToDisplayRarity(finish: CardFinish): string {
  switch (finish) {
    case 'reverse-holo':
      return 'Reverse Holo'
    case 'holo':
      return 'Holo Rare'
    case 'double-rare':
      return 'Double Rare'
    case 'illustration-rare':
      return 'Illustration Rare'
    case 'ultra-rare':
      return 'Ultra Rare'
    case 'special-illustration-rare':
      return 'Special Illustration Rare'
    case 'hyper-rare':
      return 'Hyper / Secret Rare'
    default:
      return 'Standard'
  }
}

function deserializeRows(payload: string): SavedBinderEntry[] {
  if (!payload) return []
  const out: SavedBinderEntry[] = []
  const records = payload.split('~')

  for (const rec of records) {
    if (!rec) continue
    const parts = rec.split('|')
    if (parts.length < 9) continue

    const [id, fCodeStr, tierStr, countStr, priceStr, tsStr, name, setName, imgPath] = parts
    const finish = FINISH_LIST[Number.parseInt(fCodeStr, 10)] ?? 'normal'
    const rawTier = Number.parseInt(tierStr, 10)
    const hitTier = (rawTier >= 0 && rawTier <= 4 ? rawTier : 0) as HitTier
    const count = Math.max(1, Number.parseInt(countStr, 10) || 1)
    const priceCents = Number.parseInt(priceStr, 10)
    const marketPriceUsd =
      Number.isFinite(priceCents) && priceCents >= 0 ? priceCents / 100 : null
    const pulledAt = (Number.parseInt(tsStr, 10) || Math.floor(Date.now() / 1000)) * 1000
    const { high, low } = expandImageUrl(imgPath)

    const localId = id.includes('-') ? id.slice(id.lastIndexOf('-') + 1) : id
    const setId = id.includes('-') ? id.slice(0, id.lastIndexOf('-')) : ''
    const displayRarity = finishToDisplayRarity(finish)

    const row: CompactBinderRow = {
      id,
      finish,
      hitTier,
      count,
      priceCents,
      lastPulledSec: Math.floor(pulledAt / 1000),
      name,
      setName,
      imagePath: imgPath,
    }

    const card: PackCard = {
      uid: `cookie-${row.id}-${row.finish}`,
      id: row.id,
      localId,
      name: row.name || row.id,
      imageUrl: high,
      lowImageUrl: low,
      rarity: displayRarity,
      displayRarity,
      slotLabel: finish === 'reverse-holo' ? 'Reverse Holo' : displayRarity,
      finish: row.finish,
      hitTier: row.hitTier,
      isReverseHolo: row.finish === 'reverse-holo',
      setName: row.setName || 'Pokémon TCG',
      setId,
      category: 'Pokemon',
      marketPriceUsd,
      pulledAt,
    }

    out.push({
      card,
      count: row.count,
      firstPulledAt: pulledAt,
      lastPulledAt: pulledAt,
    })
  }

  return out
}

const LS_BINDER_KEY = 'stewling_binder_mirror_v1'

export function loadBinderFromCookies(): SavedBinderEntry[] {
  getOrCreateUserCookieId()
  // Prefer localStorage full mirror if present & larger (supports 36-pack Booster Boxes cleanly)
  let lsEntries: SavedBinderEntry[] = []
  try {
    const raw = localStorage.getItem(LS_BINDER_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as SavedBinderEntry[]
      if (Array.isArray(parsed)) lsEntries = parsed
    }
  } catch {
    // Ignore storage errors
  }

  const countRaw = readCookie(CHUNK_COUNT_COOKIE)
  const chunkCount = countRaw ? Number.parseInt(countRaw, 10) : 0
  let cookieEntries: SavedBinderEntry[] = []
  if (Number.isFinite(chunkCount) && chunkCount > 0) {
    const chunks: string[] = []
    for (let i = 0; i < Math.min(chunkCount, MAX_CHUNKS); i++) {
      const val = readCookie(`${CHUNK_PREFIX}${i}`)
      if (val) chunks.push(val)
    }
    cookieEntries = deserializeRows(chunks.join(''))
  }

  return lsEntries.length >= cookieEntries.length ? lsEntries : cookieEntries
}

export function saveBinderToCookies(entries: SavedBinderEntry[]): {
  savedEntries: number
  chunkCount: number
} {
  getOrCreateUserCookieId()

  // Mirror full unbounded collection in localStorage for Booster Box collectors
  try {
    localStorage.setItem(LS_BINDER_KEY, JSON.stringify(entries))
  } catch {
    // Ignore quota errors
  }

  // Prioritize highest-tier & newest pulls if a user ever exceeds cookie budget (~1,000+ unique cards)
  const prioritized = [...entries].sort((a, b) => {
    if (b.card.hitTier !== a.card.hitTier) return b.card.hitTier - a.card.hitTier
    return b.lastPulledAt - a.lastPulledAt
  })

  // Chunk cleanly while keeping every single cookie safely below 4KB after URL encoding
  let payload = serializeRows(prioritized)
  const maxTotalChars = MAX_COOKIE_CHARS * MAX_CHUNKS

  let kept = prioritized
  while (encodeURIComponent(payload).length > maxTotalChars && kept.length > 1) {
    kept = kept.slice(0, Math.floor(kept.length * 0.9))
    payload = serializeRows(kept)
  }

  const prevCount = Number.parseInt(readCookie(CHUNK_COUNT_COOKIE) || '0', 10) || 0

  const chunks: string[] = []
  let cursor = 0
  while (cursor < payload.length && chunks.length < MAX_CHUNKS) {
    // Take safe slice whose URI-encoded form fits within MAX_COOKIE_CHARS
    let end = Math.min(payload.length, cursor + 2400)
    while (end < payload.length && encodeURIComponent(payload.slice(cursor, end + 80)).length <= MAX_COOKIE_CHARS) {
      end = Math.min(payload.length, end + 80)
    }
    while (end > cursor + 1 && encodeURIComponent(payload.slice(cursor, end)).length > MAX_COOKIE_CHARS) {
      end -= 40
    }
    chunks.push(payload.slice(cursor, end))
    cursor = end
  }

  chunks.forEach((chunk, idx) => {
    writeCookie(`${CHUNK_PREFIX}${idx}`, chunk)
  })

  for (let i = chunks.length; i < prevCount; i++) {
    deleteCookie(`${CHUNK_PREFIX}${i}`)
  }

  writeCookie(CHUNK_COUNT_COOKIE, String(chunks.length))
  return { savedEntries: kept.length, chunkCount: chunks.length }
}

export function clearBinderCookies() {
  const prevCount = Number.parseInt(readCookie(CHUNK_COUNT_COOKIE) || '0', 10) || 0
  for (let i = 0; i < Math.max(prevCount, MAX_CHUNKS); i++) {
    deleteCookie(`${CHUNK_PREFIX}${i}`)
  }
  deleteCookie(CHUNK_COUNT_COOKIE)
  deleteCookie(PACKS_COOKIE)
  try {
    localStorage.removeItem(LS_BINDER_KEY)
  } catch {
    // Ignore
  }
}
