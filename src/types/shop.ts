import type { PackCard } from '../types'

export type AppMode = 'free-rip' | 'shop-sim' | 'collection'
export type ShopTab = 'buy' | 'vault' | 'grading' | 'sell'

export type CardCondition = 'NM' | 'LP' | 'MP'
export type AceLabelStyle = 'standard' | 'ace_art'
export type AceServiceTier = 'economy' | 'standard' | 'express'
export type ShopItemType = 'raw_card' | 'graded_card' | 'sealed_pack' | 'graded_pack'
export type SealedProductFormat = 'pack' | 'etb' | 'box'
export type ShopItemStatus = 'inventory' | 'grading' | 'listed' | 'sold'

export interface AceSubgrades {
  centering: number
  corners: number
  edges: number
  surface: number
}

export interface AceGradeInfo {
  company: 'STEWLING' | 'ACE'
  score: number // 1-10
  labelStyle: AceLabelStyle
  subgrades: AceSubgrades
  certNumber: string
  gradedDay: number
  /** Extracted gradient colors for Stewling Art Slab */
  artAccentPrimary?: string
  artAccentSecondary?: string
}

export interface ShopInventoryItem {
  id: string
  itemType: ShopItemType
  setId: string
  setName: string
  /** Set pack cover art (for sealed/graded packs & booster boxes) */
  packArtUrl?: string
  /** Real official Elite Trainer Box image (for sealed/graded ETBs) */
  etbArtUrl?: string
  packFormatBadge?: string
  /** Distinguishes single pack vs sealed ETB (9) vs sealed Booster Box (36) */
  sealedFormat?: SealedProductFormat
  /** Card data (for raw_card and graded_card) */
  card?: PackCard
  condition: CardCondition
  purchasePriceGbp: number
  /** Base raw/sealed GBP market price at last sync */
  baseMarketGbp: number
  acquiredDay: number
  acquiredVia: 'ripped' | 'bought_sealed' | 'bought_single' | 'bought_slab'
  status: ShopItemStatus
  /** Populated when graded_card or graded_pack */
  grade?: AceGradeInfo
  /** Populated when status === 'listed' */
  askingPriceGbp?: number
  listedDay?: number
  /** Populated when status === 'sold' */
  soldPriceGbp?: number
  soldDay?: number
}

export interface AceGradingOrder {
  id: string
  inventoryItemId: string
  itemType: 'raw_card' | 'sealed_pack'
  itemName: string
  setName: string
  previewImageUrl: string
  tier: AceServiceTier
  labelStyle: AceLabelStyle
  feeGbp: number
  submittedDay: number
  readyDay: number
  status: 'in_progress' | 'ready_to_reveal' | 'completed'
  /** Pre-rolled grade revealed dramatically when ready */
  pendingGrade: AceGradeInfo
}

export interface DailyMarketMover {
  setId: string
  setName: string
  deltaPct: number // e.g. +0.14 or -0.09
  headline: string
}

export type DistributorAllocationTag =
  | 'In Print'
  | 'New Wave'
  | 'Reprint Wave'
  | 'Warehouse Find'
  | 'Vintage Allocation'

export interface DailyDistributorStockItem {
  setId: string
  setName: string
  allocationTag: DistributorAllocationTag
  discountPct: number // 0 or e.g. 0.14
  /** Available loose single packs (0 = not allocated in single-pack format today) */
  singlePacksLeft: number
  /** Available ETBs (9 packs each; 0 = not available today) */
  etbsLeft: number
  /** Available Booster Boxes (36 packs each; 0 = not available today) */
  boxesLeft: number
}

export interface DailyDistributorDeal {
  setId: string
  setName: string
  discountPct: number // e.g. 0.15
  stockLeft: number
}

export interface DailyCounterListing {
  id: string
  listingType: 'raw_card' | 'graded_card' | 'graded_pack'
  setId: string
  setName: string
  packArtUrl?: string
  card?: PackCard
  condition: CardCondition
  grade?: AceGradeInfo
  marketValueGbp: number
  askingPriceGbp: number
  tag: string // e.g. "Binder Find!", "Fresh Slab", "Stewling Art Slab"
  sellerName: string
  haggled: boolean
  sold: boolean
}

export interface ShopBuyerOffer {
  id: string
  inventoryItemId: string
  buyerName: string
  offerPriceGbp: number
  askingPriceGbp: number
  dayReceived: number
  expiresDay: number
  message: string
  status: 'pending' | 'accepted' | 'declined'
}

export interface ShopTransaction {
  id: string
  day: number
  type:
    | 'buy_pack'
    | 'buy_single'
    | 'buy_slab'
    | 'sell_quick'
    | 'sell_listing'
    | 'sell_offer'
    | 'grading_fee'
    | 'upgrade'
    | 'shift_income'
  description: string
  amountGbp: number // positive = income, negative = expense
  timestamp: number
}

export interface ShopUpgradesState {
  /** 0 -> 6 slots, 1 -> 12, 2 -> 18, 3 -> 24 */
  displayCaseLevel: number
  /** 0 -> 0%, 1 -> 15% off Stewling Grading fees, 2 -> 25% off + free Art Slabs */
  aceTradeLevel: number
  /** 0 -> 0%, 1 -> 8% off sealed packs, 2 -> 15% off sealed packs */
  wholesaleLevel: number
  /** 0 -> 0%, 1 -> +10% faster sales & better offers, 2 -> +20% */
  vipReputationLevel: number
}

export interface MorningReport {
  fromDay: number
  toDay: number
  outrightSales: Array<{
    itemName: string
    soldPriceGbp: number
    profitGbp: number
    buyerName: string
  }>
  newOffersCount: number
  gradesReadyCount: number
  marketMovers: DailyMarketMover[]
  totalOvernightRevenueGbp: number
}

export interface ShopSaveState {
  version: number
  cashGbp: number
  day: number
  shopXp: number
  totalRevenueGbp: number
  totalSpentGbp: number
  packsRipped: number
  cardsGraded: number
  packsGraded: number
  shiftsWorked: number
  upgrades: ShopUpgradesState
  inventory: ShopInventoryItem[]
  gradingOrders: AceGradingOrder[]
  offers: ShopBuyerOffer[]
  transactions: ShopTransaction[]
  /** Daily rotating state */
  dailyMovers: DailyMarketMover[]
  dailyDeals: DailyDistributorDeal[]
  /** ~10 sets allocated by the UK Sealed Distributor for the current day */
  dailyDistributorStock?: DailyDistributorStockItem[]
  dailyCounter: DailyCounterListing[]
  dailyCounterGeneratedForDay: number
  lastUpdatedAt: number
}

export interface AuthUserSummary {
  id: string
  email: string
  username: string
}
