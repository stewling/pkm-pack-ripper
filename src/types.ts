import type { SeriesId } from './lib/seriesCatalog'

export type PackTrickMode = 'modern' | 'classic'

export type CardFinish =
  | 'normal'
  | 'reverse-holo'
  | 'holo'
  | 'double-rare'
  | 'illustration-rare'
  | 'ultra-rare'
  | 'special-illustration-rare'
  | 'hyper-rare'

export type HitTier = 0 | 1 | 2 | 3 | 4

export interface PackCard {
  uid: string
  id: string
  localId: string
  name: string
  imageUrl: string
  lowImageUrl: string
  rarity: string
  displayRarity: string
  slotLabel: string
  finish: CardFinish
  hitTier: HitTier
  isReverseHolo: boolean
  setName: string
  setId: string
  setSymbol?: string
  illustrator?: string
  category: string
  hp?: number
  types?: string[]
  marketPriceUsd: number | null
  pulledAt: number
}

export interface PoolStats {
  totalCardsAvailable: number
  setsCount: number
  seriesCounts: Record<string, number>
}

export interface GeneratedPack {
  id: string
  setId: string
  setName: string
  seriesId: SeriesId
  seriesName: string
  trickMode: PackTrickMode
  rawOrder: PackCard[]
  revealOrder: PackCard[]
  trickMoveCount: number
  codeCardVariant: 'live-teal' | 'live-gold'
  totalValueUsd: number
  bestPull: PackCard
  hasBigHit: boolean
  poolStats: PoolStats
  /** Authentic set/era pack format label (e.g. "5-Card All-Foil • 100% Pikachu Rare") */
  packFormatBadge?: string
  /** Special pack event callout (e.g. "KANTO STARTER DEMI-GOD PACK!" or "EEVEELUTION GOD PACK!") */
  specialEventLabel?: string
}

export interface SavedBinderEntry {
  card: PackCard
  count: number
  firstPulledAt: number
  lastPulledAt: number
}
