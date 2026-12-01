import type { BoosterSetOption } from './seriesCatalog'
import { getPackPricingGbp } from './packPricing'
import { usdToGbp } from './currency'
import { getTopChaseCardsForSet } from './tcgdex'
import type { GeneratedPack, PackCard } from '../types'
import type {
  AceGradeInfo,
  AceGradingOrder,
  AceLabelStyle,
  AceServiceTier,
  AceSubgrades,
  CardCondition,
  DailyCounterListing,
  DailyDistributorDeal,
  DailyDistributorStockItem,
  DailyMarketMover,
  DistributorAllocationTag,
  MorningReport,
  ShopBuyerOffer,
  ShopInventoryItem,
  ShopSaveState,
  ShopTransaction,
  ShopUpgradesState,
} from '../types/shop'

export const STARTING_CASH_GBP = 250
export const QUICK_SELL_RATE = 0.72
export const SHIFT_INCOME_GBP = 25
export const ACE_ART_LABEL_FEE_GBP = 3

export interface AceTierConfig {
  id: AceServiceTier
  label: string
  days: number
  baseFeeGbp: number
  tagline: string
}

export const ACE_TIERS: AceTierConfig[] = [
  {
    id: 'economy',
    label: 'Stewling Standard',
    days: 4,
    baseFeeGbp: 12,
    tagline: 'Best margin for £15–£60 hits',
  },
  {
    id: 'standard',
    label: 'Stewling Plus',
    days: 2,
    baseFeeGbp: 20,
    tagline: 'Balanced 2-day turnaround',
  },
  {
    id: 'express',
    label: 'Stewling Ultra Express',
    days: 1,
    baseFeeGbp: 35,
    tagline: 'Next-morning slab delivery',
  },
]

export interface ShopUpgradeConfig {
  key: keyof ShopUpgradesState
  name: string
  description: string
  maxLevel: number
  costs: number[]
  levelLabels: string[]
}

export const SHOP_UPGRADE_CONFIGS: ShopUpgradeConfig[] = [
  {
    key: 'displayCaseLevel',
    name: 'Display Case Expansion',
    description: 'List more raw cards, sealed packs & Stewling slabs simultaneously.',
    maxLevel: 3,
    costs: [65, 160, 340],
    levelLabels: ['6 Slots', '12 Slots', '18 Slots', '24 Slots'],
  },
  {
    key: 'aceTradeLevel',
    name: 'Stewling Grading Trade Account',
    description: 'Discounted Stewling Grading fees — Lv.2 unlocks FREE Stewling Art Slabs!',
    maxLevel: 2,
    costs: [95, 240],
    levelLabels: ['Standard Fees', '-15% Grading Fees', '-25% + Free Art Slabs'],
  },
  {
    key: 'wholesaleLevel',
    name: 'Wholesale Distributor License',
    description: 'Permanent discount on all sealed booster packs, ETBs & Booster Boxes.',
    maxLevel: 2,
    costs: [110, 290],
    levelLabels: ['Retail Cost', '-8% Sealed Packs', '-15% Sealed Packs'],
  },
  {
    key: 'vipReputationLevel',
    name: 'VIP Collector Lounge',
    description: 'Attract serious UK collectors for faster Display Case sales & stronger offers.',
    maxLevel: 2,
    costs: [120, 310],
    levelLabels: ['Local Walk-Ins', '+10% Demand & Offers', '+20% Demand & Offers'],
  },
]

const NPC_BUYER_NAMES = [
  'Callum (Manchester)',
  'Sophie TCG',
  'Liam_SlabsUK',
  'Hannah Collects',
  'Ollie PokeVault',
  'Chloe — London',
  'Marcus Graded',
  'NadiaBinder',
  'Benji_99',
  'Kieran Cards',
  'FreyaMint10',
  'SammyTradeUK',
]

const NPC_SELLER_NAMES = [
  'Car Boot Find',
  'Local League Trader',
  'Bristol Binder Clearout',
  'Sheffield Card Show',
  'Retro Attic Box',
  'Leeds Collector',
  'Cardiff Trade Table',
  'Birmingham LCS',
]

const OFFER_MESSAGES = [
  'Would you take this for a quick deal today?',
  'Been chasing this for my binder — can pay right away!',
  'Saw your Display Case listing, happy to meet here.',
  'Fair UK comp price — let me know!',
  'Love the look of this piece. Quick cash offer!',
]

function uid(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10)
  return `${prefix}_${Date.now().toString(36)}_${rand}`
}

export function roundGbp(val: number): number {
  return Math.max(0, Math.round(val * 100) / 100)
}

export function getShopRank(xp: number): { level: number; title: string; nextXp: number } {
  const tiers = [
    { min: 0, level: 1, title: 'Garage Collector' },
    { min: 100, level: 2, title: 'Car Boot Flipper' },
    { min: 260, level: 3, title: 'Local Trade Vendor' },
    { min: 520, level: 4, title: 'Boutique Card Shop' },
    { min: 900, level: 5, title: 'Premier Card Lounge' },
    { min: 1450, level: 6, title: 'Legendary Grading House' },
  ]
  let current = tiers[0]
  let nextXp = tiers[1].min
  for (let i = 0; i < tiers.length; i++) {
    if (xp >= tiers[i].min) {
      current = tiers[i]
      nextXp = tiers[i + 1]?.min ?? tiers[i].min
    }
  }
  return { level: current.level, title: current.title, nextXp }
}

export function getMaxDisplaySlots(upgrades: ShopUpgradesState): number {
  return 6 + upgrades.displayCaseLevel * 6
}

export function getWholesaleDiscountPct(upgrades: ShopUpgradesState): number {
  if (upgrades.wholesaleLevel >= 2) return 0.15
  if (upgrades.wholesaleLevel === 1) return 0.08
  return 0
}

export function getAceSubmissionFeeGbp(
  tier: AceServiceTier,
  labelStyle: AceLabelStyle,
  upgrades: ShopUpgradesState,
): number {
  const tierCfg = ACE_TIERS.find((t) => t.id === tier) || ACE_TIERS[0]
  const discount = upgrades.aceTradeLevel >= 2 ? 0.25 : upgrades.aceTradeLevel === 1 ? 0.15 : 0
  const labelFee = labelStyle === 'ace_art' && upgrades.aceTradeLevel < 2 ? ACE_ART_LABEL_FEE_GBP : 0
  return roundGbp(tierCfg.baseFeeGbp * (1 - discount) + labelFee)
}

export function getConditionMultiplier(condition: CardCondition): number {
  if (condition === 'LP') return 0.8
  if (condition === 'MP') return 0.62
  return 1.0
}

export function getAceGradeMultiplier(
  itemType: 'raw_card' | 'graded_card' | 'sealed_pack' | 'graded_pack',
  score: number,
  labelStyle: AceLabelStyle,
): number {
  const isPack = itemType === 'sealed_pack' || itemType === 'graded_pack'
  let mult: number
  if (isPack) {
    if (score >= 10) mult = 2.45
    else if (score === 9) mult = 1.6
    else if (score === 8) mult = 1.12
    else if (score === 7) mult = 0.86
    else mult = 0.72
  } else {
    if (score >= 10) mult = 3.25
    else if (score === 9) mult = 1.45
    else if (score === 8) mult = 1.04
    else if (score === 7) mult = 0.78
    else if (score === 6) mult = 0.64
    else mult = 0.5
  }

  if (labelStyle === 'ace_art') {
    if (score >= 10) mult *= 1.12
    else if (score === 9) mult *= 1.08
    else if (score === 8) mult *= 1.04
  }
  return mult
}

export function getSetMarketMultiplier(state: ShopSaveState, setId: string): number {
  const mover = state.dailyMovers.find((m) => m.setId === setId)
  return mover ? 1 + mover.deltaPct : 1
}

export function getSealedFormatPackCount(format?: 'pack' | 'etb' | 'box'): 1 | 9 | 36 {
  if (format === 'box') return 36
  if (format === 'etb') return 9
  return 1
}

export function getSealedFormatLabel(format?: 'pack' | 'etb' | 'box'): string {
  if (format === 'box') return 'Booster Box (36)'
  if (format === 'etb') return 'ETB (9 Packs)'
  return 'Booster Pack'
}

export function getItemDisplayName(item: ShopInventoryItem): string {
  if (item.itemType === 'sealed_pack' || item.itemType === 'graded_pack') {
    return `${item.setName} ${getSealedFormatLabel(item.sealedFormat)}`
  }
  return item.card?.name || `${item.setName} Card`
}

export function getItemCurrentValueGbp(item: ShopInventoryItem, state: ShopSaveState): number {
  const moverMult = getSetMarketMultiplier(state, item.setId)
  if (item.itemType === 'graded_card' && item.grade) {
    const gradeMult = getAceGradeMultiplier('graded_card', item.grade.score, item.grade.labelStyle)
    return roundGbp(Math.max(0.5, item.baseMarketGbp * gradeMult * moverMult))
  }
  if (item.itemType === 'graded_pack' && item.grade) {
    const gradeMult = getAceGradeMultiplier('graded_pack', item.grade.score, item.grade.labelStyle)
    return roundGbp(Math.max(1.5, item.baseMarketGbp * gradeMult * moverMult))
  }
  if (item.itemType === 'sealed_pack') {
    return roundGbp(Math.max(0.4, item.baseMarketGbp * moverMult))
  }
  const condMult = getConditionMultiplier(item.condition)
  return roundGbp(Math.max(0.05, item.baseMarketGbp * condMult * moverMult))
}

export function getQuickSellValueGbp(item: ShopInventoryItem, state: ShopSaveState): number {
  return roundGbp(Math.max(0.05, getItemCurrentValueGbp(item, state) * QUICK_SELL_RATE))
}

export function getShopInventoryValueGbp(state: ShopSaveState): number {
  return roundGbp(
    state.inventory
      .filter((it) => it.status !== 'sold')
      .reduce((sum, it) => sum + getItemCurrentValueGbp(it, state), 0),
  )
}

export function getShopNetWorthGbp(state: ShopSaveState): number {
  return roundGbp(state.cashGbp + getShopInventoryValueGbp(state))
}

export function estimateDailySaleChance(
  askingPriceGbp: number,
  marketValueGbp: number,
  vipLevel: number,
): number {
  const ratio = askingPriceGbp / Math.max(0.1, marketValueGbp)
  let base: number
  if (ratio <= 0.85) base = 0.84
  else if (ratio <= 0.95) base = 0.64
  else if (ratio <= 1.02) base = 0.46
  else if (ratio <= 1.1) base = 0.3
  else if (ratio <= 1.2) base = 0.16
  else base = 0.07

  const vipBoost = vipLevel * 0.08
  return Math.min(0.95, Math.max(0.04, base + vipBoost))
}

export function getSealedPackUnitPriceGbp(
  setOption: BoosterSetOption,
  state: ShopSaveState,
): { unitPriceGbp: number; baseTodayGbp: number; dealDiscountPct: number } {
  const pricing = getPackPricingGbp(setOption.id, setOption.seriesId)
  const moverMult = getSetMarketMultiplier(state, setOption.id)
  const baseTodayGbp = roundGbp(Math.max(0.4, pricing.todayPriceGbp * moverMult))
  const stockEntry = state.dailyDistributorStock?.find((d) => d.setId === setOption.id)
  const legacyDeal = state.dailyDeals.find((d) => d.setId === setOption.id && d.stockLeft > 0)
  const dealDiscountPct = stockEntry ? stockEntry.discountPct : legacyDeal ? legacyDeal.discountPct : 0
  const wholesalePct = getWholesaleDiscountPct(state.upgrades)
  const effectiveDiscount = Math.min(0.32, dealDiscountPct + wholesalePct)
  const unitPriceGbp = roundGbp(Math.max(0.35, baseTodayGbp * (1 - effectiveDiscount)))
  return { unitPriceGbp, baseTodayGbp, dealDiscountPct }
}

/* ============================================================================
 * Stewling Grading Roll Math (Cards & Sealed Booster Packs)
 * ============================================================================ */

function clampGrade(n: number): number {
  return Math.max(1, Math.min(10, Math.round(n)))
}

function rollSubgradeForCondition(condition: CardCondition, isPack: boolean): number {
  const r = Math.random()
  if (isPack) {
    if (r < 0.36) return 10
    if (r < 0.72) return 9
    if (r < 0.92) return 8
    return 7
  }
  if (condition === 'NM') {
    if (r < 0.44) return 10
    if (r < 0.78) return 9
    if (r < 0.94) return 8
    return 7
  }
  if (condition === 'LP') {
    if (r < 0.08) return 9
    if (r < 0.44) return 8
    if (r < 0.8) return 7
    return 6
  }
  // MP
  if (r < 0.14) return 7
  if (r < 0.55) return 6
  if (r < 0.85) return 5
  return 4
}

export function rollAceGrade(
  itemType: 'raw_card' | 'sealed_pack',
  condition: CardCondition,
  labelStyle: AceLabelStyle,
  gradedDay: number,
  artAccentPrimary?: string,
  artAccentSecondary?: string,
): AceGradeInfo {
  const isPack = itemType === 'sealed_pack'
  const subgrades: AceSubgrades = {
    centering: rollSubgradeForCondition(condition, isPack),
    corners: rollSubgradeForCondition(condition, isPack),
    edges: rollSubgradeForCondition(condition, isPack),
    surface: rollSubgradeForCondition(condition, isPack),
  }
  const vals = [subgrades.centering, subgrades.corners, subgrades.edges, subgrades.surface]
  const minSub = Math.min(...vals)
  const avg = vals.reduce((a, b) => a + b, 0) / 4

  // Authentic grading rule: final score can't exceed lowest subgrade by more than +1
  let score: number
  if (vals.filter((v) => v === 10).length >= 3 && minSub >= 9) {
    score = 10
  } else {
    score = clampGrade(Math.min(Math.round(avg), minSub + 1))
  }

  const certNum = `ST-${Math.floor(100000 + Math.random() * 899999)}`
  return {
    company: 'STEWLING',
    score,
    labelStyle,
    subgrades,
    certNumber: certNum,
    gradedDay,
    artAccentPrimary,
    artAccentSecondary,
  }
}

/* ============================================================================
 * Daily Market Movers, Distributor Deals & Singles/Slabs Counter
 * ============================================================================ */

function pickRandomDistinct<T>(list: T[], count: number): T[] {
  const copy = [...list]
  const out: T[] = []
  while (out.length < count && copy.length > 0) {
    const idx = Math.floor(Math.random() * copy.length)
    out.push(copy.splice(idx, 1)[0])
  }
  return out
}

export function getOfficialShopSets(allSets: BoosterSetOption[]): BoosterSetOption[] {
  return allSets.filter((s) => s.id !== 'stewling' && s.id !== 'stewling-god')
}

export function generateDailyDistributorStock(
  allSets: BoosterSetOption[],
): DailyDistributorStockItem[] {
  const official = getOfficialShopSets(allSets)
  if (official.length === 0) return []

  // Mostly latest sets (Mega Evolution + Scarlet & Violet) + random older reprints / restocks (~10 sets total)
  const newestMega = official.filter((s) => s.seriesId === 'me')
  const latestSv = official.filter((s) => s.seriesId === 'sv')
  const reprintSwshSm = official.filter((s) => s.seriesId === 'swsh' || s.seriesId === 'sm')
  const olderClassicVintage = official.filter(
    (s) => s.seriesId !== 'me' && s.seriesId !== 'sv' && s.seriesId !== 'swsh' && s.seriesId !== 'sm',
  )

  const picked: Array<{ set: BoosterSetOption; tag: DistributorAllocationTag; isModern: boolean }> = []
  const usedIds = new Set<string>()
  const addFrom = (pool: BoosterSetOption[], count: number, tag: DistributorAllocationTag, isModern: boolean) => {
    const avail = pool.filter((s) => !usedIds.has(s.id))
    for (const s of pickRandomDistinct(avail, count)) {
      usedIds.add(s.id)
      picked.push({ set: s, tag, isModern })
    }
  }

  // Roll random daily allocation size between 8 and 16 sets
  const totalSets = Math.min(official.length, 8 + Math.floor(Math.random() * 9))
  const megaTarget = Math.min(newestMega.length, Math.max(2, Math.round(totalSets * 0.28)))
  const svTarget = Math.min(latestSv.length, Math.max(3, Math.round(totalSets * 0.4)))
  const reprintTarget = Math.min(reprintSwshSm.length, Math.max(1, Math.round(totalSets * 0.22)))
  const olderTarget = Math.max(1, totalSets - megaTarget - svTarget - reprintTarget)

  addFrom(newestMega, megaTarget, 'New Wave', true)
  addFrom(latestSv, svTarget, 'In Print', true)
  addFrom(reprintSwshSm, reprintTarget, 'Reprint Wave', false)
  const olderPick = pickRandomDistinct(
    olderClassicVintage.filter((s) => !usedIds.has(s.id)),
    olderTarget,
  )
  for (const s of olderPick) {
    usedIds.add(s.id)
    const tag: DistributorAllocationTag =
      s.era === 'vintage' ? 'Vintage Allocation' : 'Warehouse Find'
    picked.push({ set: s, tag, isModern: false })
  }

  // Fallback fill to hit exact rolled totalSets
  if (picked.length < totalSets) {
    addFrom(official, totalSets - picked.length, 'Warehouse Find', false)
  }

  // Decide which sets get Booster Boxes (scarce: ONLY sets with a real Booster Box release!)
  const boxEligible = picked
    .map((p, idx) => (p.set.hasBoosterBox ? idx : -1))
    .filter((i) => i >= 0)
  const modernBoxEligible = boxEligible.filter((i) => picked[i].isModern)
  const boxCandidatePool =
    modernBoxEligible.length >= 2
      ? [...modernBoxEligible, ...boxEligible.filter((i) => !modernBoxEligible.includes(i)).slice(0, 1)]
      : boxEligible
  const boxTarget = Math.min(
    boxCandidatePool.length,
    Math.max(1, Math.round(picked.length * (0.16 + Math.random() * 0.08))),
  )
  const boxIndexSet = new Set(pickRandomDistinct(boxCandidatePool, boxTarget))

  // Decide which sets get ETBs (moderate: ONLY sets with a real cached ETB box photo!)
  const etbEligible = picked
    .map((p, idx) => (p.set.etbArtUrl ? idx : -1))
    .filter((i) => i >= 0)
  const etbCount = Math.min(
    etbEligible.length,
    Math.max(2, Math.round(picked.length * (0.4 + Math.random() * 0.12))),
  )
  const etbIndexSet = new Set(pickRandomDistinct(etbEligible, etbCount))

  const allIndices = picked.map((_, idx) => idx)
  // Decide which sets get a wholesale deal discount (~25% of stocked sets, 2-4 sets)
  const dealCount = Math.min(picked.length, Math.max(2, Math.round(picked.length * 0.25)))
  const dealIndexSet = new Set(pickRandomDistinct(allIndices, dealCount))

  const stock: DailyDistributorStockItem[] = picked.map((entry, idx) => {
    const hasBox = boxIndexSet.has(idx)
    const hasEtb = etbIndexSet.has(idx)
    // Most sets (~85-90%) carry loose single packs; if a set has neither ETB nor Box, it MUST have single packs
    const hasSingles = (!hasBox && !hasEtb) || Math.random() < 0.88

    const singlePacksLeft = hasSingles
      ? entry.isModern
        ? 5 + Math.floor(Math.random() * 8) // 5–12 packs
        : 3 + Math.floor(Math.random() * 5) // 3–7 packs for older reprints
      : 0

    const etbsLeft = hasEtb
      ? entry.isModern
        ? 1 + Math.floor(Math.random() * 3) // 1–3 ETBs
        : 1 + Math.floor(Math.random() * 2) // 1–2 ETBs
      : 0

    const boxesLeft = hasBox
      ? 1 + (Math.random() < 0.35 ? 1 : 0) // 1–2 Booster Boxes max
      : 0

    const discountPct = dealIndexSet.has(idx)
      ? Math.round((0.1 + Math.random() * 0.1) * 100) / 100
      : 0

    return {
      setId: entry.set.id,
      setName: entry.set.name,
      allocationTag: entry.tag,
      discountPct,
      singlePacksLeft,
      etbsLeft,
      boxesLeft,
    }
  })

  // Sort: Deals first, then New Wave -> In Print -> Reprint Wave -> Warehouse/Vintage
  const tagOrder: Record<DistributorAllocationTag, number> = {
    'New Wave': 0,
    'In Print': 1,
    'Reprint Wave': 2,
    'Warehouse Find': 3,
    'Vintage Allocation': 4,
  }
  return stock.sort((a, b) => {
    if ((b.discountPct > 0 ? 1 : 0) !== (a.discountPct > 0 ? 1 : 0)) {
      return (b.discountPct > 0 ? 1 : 0) - (a.discountPct > 0 ? 1 : 0)
    }
    return tagOrder[a.allocationTag] - tagOrder[b.allocationTag]
  })
}

export function generateDailyMoversAndDeals(allSets: BoosterSetOption[]): {
  dailyMovers: DailyMarketMover[]
  dailyDeals: DailyDistributorDeal[]
  dailyDistributorStock: DailyDistributorStockItem[]
} {
  const official = getOfficialShopSets(allSets)
  if (official.length === 0) return { dailyMovers: [], dailyDeals: [], dailyDistributorStock: [] }

  const moverSets = pickRandomDistinct(official, 3)
  const dailyMovers: DailyMarketMover[] = moverSets.map((s, idx) => {
    const isUp = idx < 2
    const mag = isUp
      ? Math.round((0.08 + Math.random() * 0.11) * 100) / 100
      : -Math.round((0.06 + Math.random() * 0.07) * 100) / 100
    const pctText = `${mag > 0 ? '+' : ''}${Math.round(mag * 100)}%`
    return {
      setId: s.id,
      setName: s.name,
      deltaPct: mag,
      headline: isUp
        ? `${s.name} trending ${pctText} on UK collector demand`
        : `${s.name} dipping ${pctText} — buy-low window`,
    }
  })

  const dailyDistributorStock = generateDailyDistributorStock(allSets)
  const dailyDeals: DailyDistributorDeal[] = dailyDistributorStock
    .filter((s) => s.discountPct > 0)
    .map((s) => ({
      setId: s.setId,
      setName: s.setName,
      discountPct: s.discountPct,
      stockLeft: s.singlePacksLeft + s.etbsLeft * 9 + s.boxesLeft * 36,
    }))

  return { dailyMovers, dailyDeals, dailyDistributorStock }
}

export async function generateDailyCounterListings(
  allSets: BoosterSetOption[],
  day: number,
  dailyMovers: DailyMarketMover[],
  cashGbp: number,
): Promise<DailyCounterListing[]> {
  const official = getOfficialShopSets(allSets)
  if (official.length === 0) return []

  // Roll random daily counter size between 8 and 16 listings
  const targetTotal = 8 + Math.floor(Math.random() * 9)
  const packSlabTarget = targetTotal >= 12 ? 2 : 1
  const cardSlabTarget = Math.max(2, Math.min(4, Math.round(targetTotal * 0.25)))
  const rawTarget = Math.max(4, targetTotal - packSlabTarget - cardSlabTarget)

  // Pick 4-5 varied sets so we have plenty of diverse real cards for 8-16 listings
  const modernSets = official.filter(
    (s) => s.era === 'modern' || s.era === 'mid' || s.id === 'sv03.5' || s.id === 'sv08.5',
  )
  const setsToSample = targetTotal >= 12 ? 5 : 4
  const chosenSets = pickRandomDistinct(
    modernSets.length >= setsToSample ? modernSets : official,
    setsToSample,
  )

  const fetchedCardBuckets = await Promise.all(
    chosenSets.map(async (setOpt) => {
      try {
        const cards = await getTopChaseCardsForSet(setOpt, 8)
        return { setOpt, cards }
      } catch {
        return { setOpt, cards: [] as PackCard[] }
      }
    }),
  )

  const listings: DailyCounterListing[] = []
  const moverMap = new Map(dailyMovers.map((m) => [m.setId, 1 + m.deltaPct]))
  const allCandidates: Array<{ setOpt: BoosterSetOption; card: PackCard; gbp: number }> = []
  const seenCardIds = new Set<string>()

  for (const bucket of fetchedCardBuckets) {
    for (const card of bucket.cards) {
      if (!card.imageUrl || seenCardIds.has(card.id)) continue
      seenCardIds.add(card.id)
      const baseGbp =
        card.marketPriceUsd !== null && card.marketPriceUsd > 0
          ? roundGbp(usdToGbp(card.marketPriceUsd))
          : roundGbp(2.5 + card.hitTier * 6.5)
      if (baseGbp >= 1.2) {
        allCandidates.push({ setOpt: bucket.setOpt, card, gbp: baseGbp })
      }
    }
  }

  // Sort to ensure we offer a great mix of affordable flips (under cash) AND aspirational slabs
  const shuffled = pickRandomDistinct(allCandidates, Math.min(allCandidates.length, targetTotal + 8))
  const maxAffordableTarget = Math.max(75, cashGbp * 0.9)

  // 1) Raw Singles in Clear Toploaders (including 2-3 underpriced "Binder Find!" deals)
  const affordableFirst = [
    ...shuffled.filter((c) => c.gbp <= maxAffordableTarget * 1.4),
    ...shuffled.filter((c) => c.gbp > maxAffordableTarget * 1.4),
  ]
  const rawPool = affordableFirst.slice(0, rawTarget)
  const dealCount = rawTarget >= 8 ? 3 : 2

  rawPool.forEach((entry, idx) => {
    const cond: CardCondition =
      idx % 5 === 3 ? 'LP' : idx % 5 === 4 ? 'MP' : 'NM'
    const moverMult = moverMap.get(entry.setOpt.id) ?? 1
    const trueMarket = roundGbp(entry.gbp * getConditionMultiplier(cond) * moverMult)
    const isDeal = idx < dealCount
    const priceFactor = isDeal ? 0.78 + Math.random() * 0.1 : 0.94 + Math.random() * 0.12
    const asking = roundGbp(Math.max(1.0, trueMarket * priceFactor))

    listings.push({
      id: uid('ctr_raw'),
      listingType: 'raw_card',
      setId: entry.setOpt.id,
      setName: entry.setOpt.name,
      card: entry.card,
      condition: cond,
      marketValueGbp: trueMarket,
      askingPriceGbp: asking,
      tag: isDeal ? 'Binder Find!' : cond === 'NM' ? 'Grade Candidate' : `${cond} Single`,
      sellerName: NPC_SELLER_NAMES[(day + idx) % NPC_SELLER_NAMES.length],
      haggled: false,
      sold: false,
    })
  })

  // 2) Pre-Graded Stewling Card Slabs (mix of Stewling Slabs & colourful Stewling Art Slabs!)
  const slabPool = shuffled
    .filter((c) => !rawPool.some((r) => r.card.id === c.card.id))
    .slice(0, cardSlabTarget)

  slabPool.forEach((entry, idx) => {
    const labelStyle: AceLabelStyle = idx % 2 === 0 ? 'ace_art' : 'standard'
    const score = idx % 2 === 0 ? (Math.random() < 0.55 ? 10 : 9) : Math.random() < 0.5 ? 9 : 8
    const grade: AceGradeInfo = {
      company: 'STEWLING',
      score,
      labelStyle,
      subgrades: {
        centering: score,
        corners: Math.min(10, score),
        edges: Math.max(7, score - (Math.random() < 0.35 ? 1 : 0)),
        surface: score,
      },
      certNumber: `ST-${Math.floor(100000 + Math.random() * 899999)}`,
      gradedDay: Math.max(1, day - 2),
      artAccentPrimary: entry.setOpt.accentPrimary,
      artAccentSecondary: entry.setOpt.accentSecondary,
    }
    const moverMult = moverMap.get(entry.setOpt.id) ?? 1
    const trueMarket = roundGbp(
      entry.gbp * getAceGradeMultiplier('graded_card', score, labelStyle) * moverMult,
    )
    const priceFactor = 0.88 + Math.random() * 0.14
    listings.push({
      id: uid('ctr_slab'),
      listingType: 'graded_card',
      setId: entry.setOpt.id,
      setName: entry.setOpt.name,
      card: entry.card,
      condition: 'NM',
      grade,
      marketValueGbp: trueMarket,
      askingPriceGbp: roundGbp(Math.max(8, trueMarket * priceFactor)),
      tag: labelStyle === 'ace_art' ? `Stewling ${score} Art Slab` : `Stewling ${score} Slab`,
      sellerName: NPC_SELLER_NAMES[(day + idx + 4) % NPC_SELLER_NAMES.length],
      haggled: false,
      sold: false,
    })
  })

  // 3) 1-2 Pre-Graded Stewling Sealed Booster Pack Slabs!
  const packSlabCandidates = official.filter((s) => getPackPricingGbp(s.id, s.seriesId).todayPriceGbp <= 24)
  const packPicks = pickRandomDistinct(
    packSlabCandidates.length >= packSlabTarget ? packSlabCandidates : official,
    packSlabTarget,
  )
  packPicks.forEach((packOpt, idx) => {
    const basePack = getPackPricingGbp(packOpt.id, packOpt.seriesId).todayPriceGbp
    const score = Math.random() < 0.5 ? 10 : 9
    const labelStyle: AceLabelStyle = Math.random() < 0.6 ? 'ace_art' : 'standard'
    const grade: AceGradeInfo = {
      company: 'STEWLING',
      score,
      labelStyle,
      subgrades: { centering: score, corners: score, edges: score, surface: score },
      certNumber: `ST-${Math.floor(100000 + Math.random() * 899999)}`,
      gradedDay: Math.max(1, day - 3),
      artAccentPrimary: packOpt.accentPrimary,
      artAccentSecondary: packOpt.accentSecondary,
    }
    const moverMult = moverMap.get(packOpt.id) ?? 1
    const trueMarket = roundGbp(
      basePack * getAceGradeMultiplier('graded_pack', score, labelStyle) * moverMult,
    )
    listings.push({
      id: uid('ctr_pack'),
      listingType: 'graded_pack',
      setId: packOpt.id,
      setName: packOpt.name,
      packArtUrl: packOpt.officialPackArtUrl,
      condition: 'NM',
      grade,
      marketValueGbp: trueMarket,
      askingPriceGbp: roundGbp(Math.max(8, trueMarket * (0.86 + Math.random() * 0.14))),
      tag: labelStyle === 'ace_art' ? `Stewling ${score} Art Pack` : `Stewling ${score} Graded Pack`,
      sellerName: NPC_SELLER_NAMES[(day + 6 + idx) % NPC_SELLER_NAMES.length],
      haggled: false,
      sold: false,
    })
  })

  return listings
}

export function createInitialShopState(allSets: BoosterSetOption[]): ShopSaveState {
  const { dailyMovers, dailyDeals, dailyDistributorStock } = generateDailyMoversAndDeals(allSets)
  return {
    version: 1,
    cashGbp: STARTING_CASH_GBP,
    day: 1,
    shopXp: 0,
    totalRevenueGbp: 0,
    totalSpentGbp: 0,
    packsRipped: 0,
    cardsGraded: 0,
    packsGraded: 0,
    shiftsWorked: 0,
    upgrades: {
      displayCaseLevel: 0,
      aceTradeLevel: 0,
      wholesaleLevel: 0,
      vipReputationLevel: 0,
    },
    inventory: [],
    gradingOrders: [],
    offers: [],
    transactions: [
      {
        id: uid('tx'),
        day: 1,
        type: 'shift_income',
        description: 'Starting Card Shop Seed Capital',
        amountGbp: STARTING_CASH_GBP,
        timestamp: Date.now(),
      },
    ],
    dailyMovers,
    dailyDeals,
    dailyDistributorStock,
    dailyCounter: [],
    dailyCounterGeneratedForDay: 0,
    lastUpdatedAt: Date.now(),
  }
}

function appendTx(
  txs: ShopTransaction[],
  tx: Omit<ShopTransaction, 'id' | 'timestamp'>,
): ShopTransaction[] {
  return [{ ...tx, id: uid('tx'), timestamp: Date.now() }, ...txs].slice(0, 120)
}

/* ============================================================================
 * Core Pure State Reducers
 * ============================================================================ */

export function buySealedPacks(
  state: ShopSaveState,
  setOption: BoosterSetOption,
  qty: 1 | 9 | 36,
  keepAsSealedBundle = false,
): { nextState: ShopSaveState; createdIds: string[]; error?: string } {
  if (setOption.id === 'stewling' || setOption.id === 'stewling-god') {
    return { nextState: state, createdIds: [], error: 'Stewling Packs are Free Rip only.' }
  }

  if (qty === 9 && !setOption.etbArtUrl) {
    return {
      nextState: state,
      createdIds: [],
      error: `${setOption.name} did not have an official Elite Trainer Box release.`,
    }
  }
  if (qty === 36 && !setOption.hasBoosterBox) {
    return {
      nextState: state,
      createdIds: [],
      error: `${setOption.name} did not have an official 36-pack Booster Box release.`,
    }
  }

  // Enforce daily distributor format stock limits
  const stockEntry = state.dailyDistributorStock?.find((s) => s.setId === setOption.id)
  if (state.dailyDistributorStock && state.dailyDistributorStock.length > 0) {
    if (!stockEntry) {
      return {
        nextState: state,
        createdIds: [],
        error: `${setOption.name} is not in today's distributor allocation.`,
      }
    }
    if (qty === 1 && stockEntry.singlePacksLeft < 1) {
      return { nextState: state, createdIds: [], error: 'Single packs sold out for today.' }
    }
    if (qty === 9 && stockEntry.etbsLeft < 1) {
      return { nextState: state, createdIds: [], error: 'ETBs sold out for today.' }
    }
    if (qty === 36 && stockEntry.boxesLeft < 1) {
      return { nextState: state, createdIds: [], error: 'Booster Boxes sold out for today.' }
    }
  }

  const { unitPriceGbp, baseTodayGbp } = getSealedPackUnitPriceGbp(setOption, state)
  // Small bulk bundle savings for ETB (3%) and Booster Box (6%)
  const bundleMult = qty === 36 ? 0.94 : qty === 9 ? 0.97 : 1
  const totalCost = roundGbp(unitPriceGbp * qty * bundleMult)

  if (state.cashGbp < totalCost) {
    return {
      nextState: state,
      createdIds: [],
      error: `Need £${totalCost.toFixed(2)} (you have £${state.cashGbp.toFixed(2)}).`,
    }
  }

  const newItems: ShopInventoryItem[] = []
  const createdIds: string[] = []

  if (keepAsSealedBundle && (qty === 9 || qty === 36)) {
    const sealedFormat = qty === 36 ? ('box' as const) : ('etb' as const)
    const id = uid(sealedFormat)
    createdIds.push(id)
    newItems.push({
      id,
      itemType: 'sealed_pack',
      sealedFormat,
      setId: setOption.id,
      setName: setOption.name,
      packArtUrl: setOption.officialPackArtUrl,
      etbArtUrl: sealedFormat === 'etb' ? setOption.etbArtUrl : undefined,
      condition: 'NM',
      purchasePriceGbp: totalCost,
      baseMarketGbp: roundGbp(baseTodayGbp * qty * bundleMult),
      acquiredDay: state.day,
      acquiredVia: 'bought_sealed',
      status: 'inventory',
    })
  } else {
    const perPackPaid = roundGbp(totalCost / qty)
    for (let i = 0; i < qty; i++) {
      const id = uid('pack')
      createdIds.push(id)
      newItems.push({
        id,
        itemType: 'sealed_pack',
        sealedFormat: 'pack',
        setId: setOption.id,
        setName: setOption.name,
        packArtUrl: setOption.officialPackArtUrl,
        condition: 'NM',
        purchasePriceGbp: perPackPaid,
        baseMarketGbp: baseTodayGbp,
        acquiredDay: state.day,
        acquiredVia: 'bought_sealed',
        status: 'inventory',
      })
    }
  }

  const nextDistributorStock = state.dailyDistributorStock?.map((s) => {
    if (s.setId !== setOption.id) return s
    return {
      ...s,
      singlePacksLeft: qty === 1 ? Math.max(0, s.singlePacksLeft - 1) : s.singlePacksLeft,
      etbsLeft: qty === 9 ? Math.max(0, s.etbsLeft - 1) : s.etbsLeft,
      boxesLeft: qty === 36 ? Math.max(0, s.boxesLeft - 1) : s.boxesLeft,
    }
  })

  const nextDeals = state.dailyDeals.map((d) =>
    d.setId === setOption.id ? { ...d, stockLeft: Math.max(0, d.stockLeft - qty) } : d,
  )
  const label =
    qty === 36
      ? keepAsSealedBundle
        ? 'Sealed Booster Box (36)'
        : 'Booster Box (36 Packs Opened)'
      : qty === 9
        ? keepAsSealedBundle
          ? 'Sealed ETB (9)'
          : 'ETB (9 Packs Opened)'
        : 'Booster Pack'

  return {
    createdIds,
    nextState: {
      ...state,
      cashGbp: roundGbp(state.cashGbp - totalCost),
      totalSpentGbp: roundGbp(state.totalSpentGbp + totalCost),
      shopXp: state.shopXp + (qty === 36 ? 25 : qty === 9 ? 10 : 3),
      inventory: [...newItems, ...state.inventory],
      dailyDeals: nextDeals,
      dailyDistributorStock: nextDistributorStock,
      transactions: appendTx(state.transactions, {
        day: state.day,
        type: 'buy_pack',
        description: `Bought ${setOption.name} ${label}`,
        amountGbp: -totalCost,
      }),
      lastUpdatedAt: Date.now(),
    },
  }
}

export function openSealedProductIntoPacks(
  state: ShopSaveState,
  inventoryItemId: string,
): { nextState: ShopSaveState; packCount: number; setName: string; error?: string } {
  const item = state.inventory.find(
    (i) =>
      i.id === inventoryItemId &&
      i.status === 'inventory' &&
      i.itemType === 'sealed_pack' &&
      (i.sealedFormat === 'etb' || i.sealedFormat === 'box'),
  )
  if (!item) {
    return {
      nextState: state,
      packCount: 0,
      setName: '',
      error: 'Only sealed ETBs or Booster Boxes in your Vault can be opened into packs.',
    }
  }

  const packCount = getSealedFormatPackCount(item.sealedFormat)
  const perPackPaid = roundGbp(item.purchasePriceGbp / packCount)
  const bundleMult = item.sealedFormat === 'box' ? 0.94 : 0.97
  const perPackBaseMarket = roundGbp(item.baseMarketGbp / (packCount * bundleMult))

  const loosePacks: ShopInventoryItem[] = []
  for (let i = 0; i < packCount; i++) {
    loosePacks.push({
      id: uid('pack'),
      itemType: 'sealed_pack',
      sealedFormat: 'pack',
      setId: item.setId,
      setName: item.setName,
      packArtUrl: item.packArtUrl,
      condition: 'NM',
      purchasePriceGbp: perPackPaid,
      baseMarketGbp: Math.max(0.4, perPackBaseMarket),
      acquiredDay: state.day,
      acquiredVia: 'bought_sealed',
      status: 'inventory',
    })
  }

  const formatText = item.sealedFormat === 'box' ? 'Booster Box' : 'ETB'
  return {
    packCount,
    setName: item.setName,
    nextState: {
      ...state,
      inventory: [
        ...loosePacks,
        ...state.inventory.filter((i) => i.id !== item.id),
      ],
      transactions: appendTx(state.transactions, {
        day: state.day,
        type: 'buy_pack',
        description: `Broke open sealed ${item.setName} ${formatText} → ${packCount} Booster Packs`,
        amountGbp: 0,
      }),
      lastUpdatedAt: Date.now(),
    },
  }
}

export function attemptHaggleCounterListing(
  state: ShopSaveState,
  listingId: string,
): { nextState: ShopSaveState; accepted: boolean; message: string } {
  const listing = state.dailyCounter.find((l) => l.id === listingId)
  if (!listing || listing.sold || listing.haggled) {
    return { nextState: state, accepted: false, message: 'Already haggled this item.' }
  }

  const chance = 0.52 + state.upgrades.vipReputationLevel * 0.1
  const accepted = Math.random() < chance
  const newPrice = accepted
    ? roundGbp(listing.askingPriceGbp * (0.86 + Math.random() * 0.05))
    : listing.askingPriceGbp

  const nextCounter = state.dailyCounter.map((l) =>
    l.id === listingId ? { ...l, haggled: true, askingPriceGbp: newPrice } : l,
  )

  return {
    accepted,
    message: accepted
      ? `${listing.sellerName} accepted! Price dropped to £${newPrice.toFixed(2)}.`
      : `${listing.sellerName} held firm at £${listing.askingPriceGbp.toFixed(2)}.`,
    nextState: {
      ...state,
      dailyCounter: nextCounter,
      lastUpdatedAt: Date.now(),
    },
  }
}

export function buyCounterListing(
  state: ShopSaveState,
  listingId: string,
): { nextState: ShopSaveState; error?: string } {
  const listing = state.dailyCounter.find((l) => l.id === listingId)
  if (!listing || listing.sold) {
    return { nextState: state, error: 'Listing is no longer available.' }
  }
  if (state.cashGbp < listing.askingPriceGbp) {
    return {
      nextState: state,
      error: `Need £${listing.askingPriceGbp.toFixed(2)} (you have £${state.cashGbp.toFixed(2)}).`,
    }
  }

  let baseRawMarket = listing.marketValueGbp
  if (listing.listingType === 'graded_card' && listing.grade) {
    const mult = getAceGradeMultiplier('graded_card', listing.grade.score, listing.grade.labelStyle)
    baseRawMarket = roundGbp(listing.marketValueGbp / Math.max(0.4, mult))
  } else if (listing.listingType === 'graded_pack' && listing.grade) {
    const mult = getAceGradeMultiplier('graded_pack', listing.grade.score, listing.grade.labelStyle)
    baseRawMarket = roundGbp(listing.marketValueGbp / Math.max(0.4, mult))
  } else {
    baseRawMarket = roundGbp(listing.marketValueGbp / getConditionMultiplier(listing.condition))
  }

  const item: ShopInventoryItem = {
    id: uid('itm'),
    itemType: listing.listingType,
    setId: listing.setId,
    setName: listing.setName,
    packArtUrl: listing.packArtUrl,
    card: listing.card,
    condition: listing.condition,
    purchasePriceGbp: listing.askingPriceGbp,
    baseMarketGbp: Math.max(0.25, baseRawMarket),
    acquiredDay: state.day,
    acquiredVia: listing.listingType === 'raw_card' ? 'bought_single' : 'bought_slab',
    status: 'inventory',
    grade: listing.grade,
  }

  const txType = listing.listingType === 'raw_card' ? 'buy_single' : 'buy_slab'
  const name = listing.card?.name || `${listing.setName} Pack`

  return {
    nextState: {
      ...state,
      cashGbp: roundGbp(state.cashGbp - listing.askingPriceGbp),
      totalSpentGbp: roundGbp(state.totalSpentGbp + listing.askingPriceGbp),
      shopXp: state.shopXp + 8,
      inventory: [item, ...state.inventory],
      dailyCounter: state.dailyCounter.map((l) => (l.id === listingId ? { ...l, sold: true } : l)),
      transactions: appendTx(state.transactions, {
        day: state.day,
        type: txType,
        description: `Bought ${name} (${listing.tag})`,
        amountGbp: -listing.askingPriceGbp,
      }),
      lastUpdatedAt: Date.now(),
    },
  }
}

export function depositRippedPackCards(
  state: ShopSaveState,
  consumedPackInventoryId: string,
  pack: GeneratedPack,
): ShopSaveState {
  const packItem = state.inventory.find((i) => i.id === consumedPackInventoryId)
  const packCost = packItem?.purchasePriceGbp ?? 4.29
  const cards = pack.revealOrder
  const perCardCost = roundGbp(packCost / Math.max(1, cards.length))

  const pulledItems: ShopInventoryItem[] = cards.map((card) => {
    const rawGbp =
      card.marketPriceUsd !== null && card.marketPriceUsd > 0
        ? roundGbp(usdToGbp(card.marketPriceUsd))
        : roundGbp(card.hitTier >= 3 ? 6.5 : card.hitTier === 2 ? 2.2 : card.hitTier === 1 ? 0.6 : 0.12)
    return {
      id: uid('pull'),
      itemType: 'raw_card',
      setId: card.setId || pack.setId,
      setName: card.setName || pack.setName,
      card,
      condition: 'NM',
      purchasePriceGbp: perCardCost,
      baseMarketGbp: Math.max(0.05, rawGbp),
      acquiredDay: state.day,
      acquiredVia: 'ripped',
      status: 'inventory',
    }
  })

  return {
    ...state,
    packsRipped: state.packsRipped + 1,
    shopXp: state.shopXp + 6,
    inventory: [
      ...pulledItems,
      ...state.inventory.filter((i) => i.id !== consumedPackInventoryId),
    ],
    lastUpdatedAt: Date.now(),
  }
}

export function submitItemToAceGrading(
  state: ShopSaveState,
  inventoryItemId: string,
  tier: AceServiceTier,
  labelStyle: AceLabelStyle,
  artAccentPrimary?: string,
  artAccentSecondary?: string,
): { nextState: ShopSaveState; error?: string } {
  const item = state.inventory.find((i) => i.id === inventoryItemId && i.status === 'inventory')
  if (!item || (item.itemType !== 'raw_card' && item.itemType !== 'sealed_pack')) {
    return { nextState: state, error: 'Only ungraded cards or sealed packs can be submitted.' }
  }

  const feeGbp = getAceSubmissionFeeGbp(tier, labelStyle, state.upgrades)
  if (state.cashGbp < feeGbp) {
    return {
      nextState: state,
      error: `Stewling Grading fee is £${feeGbp.toFixed(2)} (you have £${state.cashGbp.toFixed(2)}).`,
    }
  }

  const tierCfg = ACE_TIERS.find((t) => t.id === tier) || ACE_TIERS[0]
  const readyDay = state.day + tierCfg.days
  const pendingGrade = rollAceGrade(
    item.itemType,
    item.condition,
    labelStyle,
    readyDay,
    artAccentPrimary,
    artAccentSecondary,
  )

  const order: AceGradingOrder = {
    id: uid('ace'),
    inventoryItemId: item.id,
    itemType: item.itemType,
    itemName: getItemDisplayName(item),
    setName: item.setName,
    previewImageUrl:
      (item.sealedFormat === 'etb' ? item.etbArtUrl : undefined) ||
      item.card?.imageUrl ||
      item.packArtUrl ||
      '',
    tier,
    labelStyle,
    feeGbp,
    submittedDay: state.day,
    readyDay,
    status: 'in_progress',
    pendingGrade,
  }

  return {
    nextState: {
      ...state,
      cashGbp: roundGbp(state.cashGbp - feeGbp),
      totalSpentGbp: roundGbp(state.totalSpentGbp + feeGbp),
      shopXp: state.shopXp + 12,
      inventory: state.inventory.map((i) =>
        i.id === item.id
          ? {
              ...i,
              status: 'grading',
              purchasePriceGbp: roundGbp(i.purchasePriceGbp + feeGbp),
            }
          : i,
      ),
      gradingOrders: [order, ...state.gradingOrders],
      transactions: appendTx(state.transactions, {
        day: state.day,
        type: 'grading_fee',
        description: `Stewling Grading (${labelStyle === 'ace_art' ? 'Art Slab' : 'Standard Slab'}) — ${getItemDisplayName(item)}`,
        amountGbp: -feeGbp,
      }),
      lastUpdatedAt: Date.now(),
    },
  }
}

export function revealCompletedAceOrder(
  state: ShopSaveState,
  orderId: string,
): { nextState: ShopSaveState; revealedItem: ShopInventoryItem | null } {
  const order = state.gradingOrders.find((o) => o.id === orderId && o.status === 'ready_to_reveal')
  if (!order) return { nextState: state, revealedItem: null }

  let revealedItem: ShopInventoryItem | null = null
  const nextInventory = state.inventory.map((i) => {
    if (i.id !== order.inventoryItemId) return i
    const upgraded: ShopInventoryItem = {
      ...i,
      itemType: i.itemType === 'sealed_pack' ? 'graded_pack' : 'graded_card',
      status: 'inventory',
      grade: order.pendingGrade,
    }
    revealedItem = upgraded
    return upgraded
  })

  const isPack = order.itemType === 'sealed_pack'
  const bonusXp = order.pendingGrade.score >= 10 ? 35 : order.pendingGrade.score === 9 ? 18 : 10

  return {
    revealedItem,
    nextState: {
      ...state,
      cardsGraded: state.cardsGraded + (isPack ? 0 : 1),
      packsGraded: state.packsGraded + (isPack ? 1 : 0),
      shopXp: state.shopXp + bonusXp,
      inventory: nextInventory,
      gradingOrders: state.gradingOrders.map((o) =>
        o.id === orderId ? { ...o, status: 'completed' } : o,
      ),
      lastUpdatedAt: Date.now(),
    },
  }
}

export function crackGradedSlab(
  state: ShopSaveState,
  inventoryItemId: string,
): { nextState: ShopSaveState; crackedName: string; isPack: boolean; error?: string } {
  const item = state.inventory.find(
    (i) =>
      i.id === inventoryItemId &&
      i.status === 'inventory' &&
      (i.itemType === 'graded_card' || i.itemType === 'graded_pack'),
  )
  if (!item) {
    return {
      nextState: state,
      crackedName: '',
      isPack: false,
      error: 'Only graded cards or packs stored in your Vault can be cracked.',
    }
  }

  const isPack = item.itemType === 'graded_pack'
  const oldScore = item.grade?.score
  const displayName = getItemDisplayName(item)

  const nextInventory = state.inventory.map((i) => {
    if (i.id !== item.id) return i
    return {
      ...i,
      itemType: isPack ? ('sealed_pack' as const) : ('raw_card' as const),
      grade: undefined,
    }
  })

  return {
    crackedName: displayName,
    isPack,
    nextState: {
      ...state,
      inventory: nextInventory,
      transactions: appendTx(state.transactions, {
        day: state.day,
        type: 'grading_fee',
        description: `Cracked Stewling ${oldScore ?? ''} slab — ${displayName} (now ${isPack ? 'sealed pack' : `raw ${item.condition}`})`,
        amountGbp: 0,
      }),
      lastUpdatedAt: Date.now(),
    },
  }
}

export function quickSellItem(state: ShopSaveState, inventoryItemId: string): ShopSaveState {
  const item = state.inventory.find(
    (i) => i.id === inventoryItemId && (i.status === 'inventory' || i.status === 'listed'),
  )
  if (!item) return state

  const salePrice = getQuickSellValueGbp(item, state)
  return {
    ...state,
    cashGbp: roundGbp(state.cashGbp + salePrice),
    totalRevenueGbp: roundGbp(state.totalRevenueGbp + salePrice),
    shopXp: state.shopXp + 4,
    inventory: state.inventory.map((i) =>
      i.id === item.id
        ? { ...i, status: 'sold', soldPriceGbp: salePrice, soldDay: state.day, askingPriceGbp: undefined }
        : i,
    ),
    offers: state.offers.map((o) =>
      o.inventoryItemId === item.id && o.status === 'pending' ? { ...o, status: 'declined' } : o,
    ),
    transactions: appendTx(state.transactions, {
      day: state.day,
      type: 'sell_quick',
      description: `Quick-sold ${getItemDisplayName(item)}${item.grade ? ` (Stewling ${item.grade.score})` : ''}`,
      amountGbp: salePrice,
    }),
    lastUpdatedAt: Date.now(),
  }
}

export function bulkQuickSellLowValue(
  state: ShopSaveState,
  maxMarketGbp = 1.0,
): { nextState: ShopSaveState; soldCount: number; totalGbp: number } {
  const targets = state.inventory.filter(
    (i) =>
      i.status === 'inventory' &&
      i.itemType === 'raw_card' &&
      getItemCurrentValueGbp(i, state) <= maxMarketGbp,
  )
  if (targets.length === 0) return { nextState: state, soldCount: 0, totalGbp: 0 }

  const targetIds = new Set(targets.map((t) => t.id))
  const totalGbp = roundGbp(
    targets.reduce((sum, it) => sum + getQuickSellValueGbp(it, state), 0),
  )

  return {
    soldCount: targets.length,
    totalGbp,
    nextState: {
      ...state,
      cashGbp: roundGbp(state.cashGbp + totalGbp),
      totalRevenueGbp: roundGbp(state.totalRevenueGbp + totalGbp),
      shopXp: state.shopXp + Math.min(20, targets.length),
      inventory: state.inventory.map((i) =>
        targetIds.has(i.id)
          ? { ...i, status: 'sold', soldPriceGbp: getQuickSellValueGbp(i, state), soldDay: state.day }
          : i,
      ),
      transactions: appendTx(state.transactions, {
        day: state.day,
        type: 'sell_quick',
        description: `Bulk quick-sold ${targets.length} low-value singles (<£${maxMarketGbp.toFixed(2)})`,
        amountGbp: totalGbp,
      }),
      lastUpdatedAt: Date.now(),
    },
  }
}

export function listItemInDisplayCase(
  state: ShopSaveState,
  inventoryItemId: string,
  askingPriceGbp: number,
): { nextState: ShopSaveState; error?: string } {
  const maxSlots = getMaxDisplaySlots(state.upgrades)
  const currentlyListed = state.inventory.filter((i) => i.status === 'listed').length
  const item = state.inventory.find((i) => i.id === inventoryItemId)
  if (!item || (item.status !== 'inventory' && item.status !== 'listed')) {
    return { nextState: state, error: 'Item cannot be listed right now.' }
  }
  if (item.status === 'inventory' && currentlyListed >= maxSlots) {
    return {
      nextState: state,
      error: `Display Case is full (${currentlyListed}/${maxSlots}). Upgrade Display Case or unlist an item.`,
    }
  }
  const cleanAsk = roundGbp(Math.max(0.1, askingPriceGbp))
  return {
    nextState: {
      ...state,
      inventory: state.inventory.map((i) =>
        i.id === inventoryItemId
          ? { ...i, status: 'listed', askingPriceGbp: cleanAsk, listedDay: state.day }
          : i,
      ),
      lastUpdatedAt: Date.now(),
    },
  }
}

export function unlistItemFromDisplayCase(
  state: ShopSaveState,
  inventoryItemId: string,
): ShopSaveState {
  return {
    ...state,
    inventory: state.inventory.map((i) =>
      i.id === inventoryItemId && i.status === 'listed'
        ? { ...i, status: 'inventory', askingPriceGbp: undefined, listedDay: undefined }
        : i,
    ),
    offers: state.offers.map((o) =>
      o.inventoryItemId === inventoryItemId && o.status === 'pending'
        ? { ...o, status: 'declined' }
        : o,
    ),
    lastUpdatedAt: Date.now(),
  }
}

export function respondToBuyerOffer(
  state: ShopSaveState,
  offerId: string,
  action: 'accept' | 'decline',
): ShopSaveState {
  const offer = state.offers.find((o) => o.id === offerId && o.status === 'pending')
  if (!offer) return state

  if (action === 'decline') {
    return {
      ...state,
      offers: state.offers.map((o) => (o.id === offerId ? { ...o, status: 'declined' } : o)),
      lastUpdatedAt: Date.now(),
    }
  }

  const item = state.inventory.find((i) => i.id === offer.inventoryItemId && i.status === 'listed')
  if (!item) {
    return {
      ...state,
      offers: state.offers.map((o) => (o.id === offerId ? { ...o, status: 'declined' } : o)),
    }
  }

  return {
    ...state,
    cashGbp: roundGbp(state.cashGbp + offer.offerPriceGbp),
    totalRevenueGbp: roundGbp(state.totalRevenueGbp + offer.offerPriceGbp),
    shopXp: state.shopXp + 15,
    inventory: state.inventory.map((i) =>
      i.id === item.id
        ? {
            ...i,
            status: 'sold',
            soldPriceGbp: offer.offerPriceGbp,
            soldDay: state.day,
            askingPriceGbp: undefined,
          }
        : i,
    ),
    offers: state.offers.map((o) =>
      o.id === offerId
        ? { ...o, status: 'accepted' }
        : o.inventoryItemId === item.id && o.status === 'pending'
          ? { ...o, status: 'declined' }
          : o,
    ),
    transactions: appendTx(state.transactions, {
      day: state.day,
      type: 'sell_offer',
      description: `Accepted ${offer.buyerName}'s offer on ${getItemDisplayName(item)}`,
      amountGbp: offer.offerPriceGbp,
    }),
    lastUpdatedAt: Date.now(),
  }
}

export function purchaseShopUpgrade(
  state: ShopSaveState,
  key: keyof ShopUpgradesState,
): { nextState: ShopSaveState; error?: string } {
  const cfg = SHOP_UPGRADE_CONFIGS.find((u) => u.key === key)
  if (!cfg) return { nextState: state, error: 'Unknown upgrade.' }
  const currentLvl = state.upgrades[key]
  if (currentLvl >= cfg.maxLevel) {
    return { nextState: state, error: 'Already at max level!' }
  }
  const cost = cfg.costs[currentLvl]
  if (state.cashGbp < cost) {
    return { nextState: state, error: `Need £${cost.toFixed(2)} for this upgrade.` }
  }

  return {
    nextState: {
      ...state,
      cashGbp: roundGbp(state.cashGbp - cost),
      totalSpentGbp: roundGbp(state.totalSpentGbp + cost),
      shopXp: state.shopXp + 40,
      upgrades: {
        ...state.upgrades,
        [key]: currentLvl + 1,
      },
      transactions: appendTx(state.transactions, {
        day: state.day,
        type: 'upgrade',
        description: `Upgraded ${cfg.name} → ${cfg.levelLabels[currentLvl + 1]}`,
        amountGbp: -cost,
      }),
      lastUpdatedAt: Date.now(),
    },
  }
}

export function canWorkTradeShowShift(state: ShopSaveState): boolean {
  const sellableValue = getShopInventoryValueGbp(state)
  return state.cashGbp < 8 && sellableValue < 12
}

export function workTradeShowShift(
  state: ShopSaveState,
  allSets: BoosterSetOption[],
): { nextState: ShopSaveState; report: MorningReport } {
  const funded: ShopSaveState = {
    ...state,
    cashGbp: roundGbp(state.cashGbp + SHIFT_INCOME_GBP),
    totalRevenueGbp: roundGbp(state.totalRevenueGbp + SHIFT_INCOME_GBP),
    shiftsWorked: state.shiftsWorked + 1,
    transactions: appendTx(state.transactions, {
      day: state.day,
      type: 'shift_income',
      description: 'Weekend Trade Show Table Shift (+£25.00)',
      amountGbp: SHIFT_INCOME_GBP,
    }),
  }
  return advanceShopDay(funded, allSets)
}

/* ============================================================================
 * End Day Engine (Sales, Buyer Offers, Stewling Grading Delivery & Fresh Market)
 * ============================================================================ */

export function advanceShopDay(
  state: ShopSaveState,
  allSets: BoosterSetOption[],
): { nextState: ShopSaveState; report: MorningReport } {
  const fromDay = state.day
  const toDay = state.day + 1

  let cash = state.cashGbp
  let totalRev = state.totalRevenueGbp
  let xp = state.shopXp
  let txs = [...state.transactions]

  const outrightSales: MorningReport['outrightSales'] = []
  const newOffers: ShopBuyerOffer[] = []

  // Keep still-valid pending offers from prior days
  const survivingOffers = state.offers.filter(
    (o) => o.status === 'pending' && o.expiresDay >= toDay,
  )
  const itemsWithPendingOffer = new Set(survivingOffers.map((o) => o.inventoryItemId))

  const nextInventory = state.inventory.map((item) => {
    if (item.status !== 'listed' || !item.askingPriceGbp) return item

    const marketVal = getItemCurrentValueGbp(item, state)
    const saleChance = estimateDailySaleChance(
      item.askingPriceGbp,
      marketVal,
      state.upgrades.vipReputationLevel,
    )
    const roll = Math.random()

    if (roll < saleChance) {
      const buyerName = NPC_BUYER_NAMES[Math.floor(Math.random() * NPC_BUYER_NAMES.length)]
      const soldPrice = item.askingPriceGbp
      cash = roundGbp(cash + soldPrice)
      totalRev = roundGbp(totalRev + soldPrice)
      xp += 18
      outrightSales.push({
        itemName: `${getItemDisplayName(item)}${item.grade ? ` (Stewling ${item.grade.score})` : ''}`,
        soldPriceGbp: soldPrice,
        profitGbp: roundGbp(soldPrice - item.purchasePriceGbp),
        buyerName,
      })
      txs = appendTx(txs, {
        day: toDay,
        type: 'sell_listing',
        description: `Sold ${getItemDisplayName(item)} to ${buyerName}`,
        amountGbp: soldPrice,
      })
      return {
        ...item,
        status: 'sold' as const,
        soldPriceGbp: soldPrice,
        soldDay: toDay,
        askingPriceGbp: undefined,
      }
    }

    // If it didn't sell outright, chance to receive an NPC Buyer Offer!
    const offerChance = 0.36 + state.upgrades.vipReputationLevel * 0.08
    if (!itemsWithPendingOffer.has(item.id) && Math.random() < offerChance) {
      const buyerName = NPC_BUYER_NAMES[Math.floor(Math.random() * NPC_BUYER_NAMES.length)]
      const vipBump = state.upgrades.vipReputationLevel * 0.04
      // Offer sits around 84%–96% of market (or asking if asking is lower)
      const anchor = Math.min(item.askingPriceGbp, marketVal * 1.06)
      const offerPrice = roundGbp(
        Math.max(0.1, anchor * (0.83 + Math.random() * 0.12 + vipBump)),
      )
      if (offerPrice < item.askingPriceGbp) {
        newOffers.push({
          id: uid('ofr'),
          inventoryItemId: item.id,
          buyerName,
          offerPriceGbp: offerPrice,
          askingPriceGbp: item.askingPriceGbp,
          dayReceived: toDay,
          expiresDay: toDay + 2,
          message: OFFER_MESSAGES[Math.floor(Math.random() * OFFER_MESSAGES.length)],
          status: 'pending',
        })
      }
    }

    return item
  })

  // Advance Stewling Grading Orders
  let gradesReadyCount = 0
  const nextOrders = state.gradingOrders.map((order) => {
    if (order.status === 'in_progress' && order.readyDay <= toDay) {
      gradesReadyCount += 1
      return { ...order, status: 'ready_to_reveal' as const }
    }
    return order
  })

  const { dailyMovers, dailyDeals, dailyDistributorStock } = generateDailyMoversAndDeals(allSets)
  const totalOvernightRevenueGbp = roundGbp(
    outrightSales.reduce((sum, s) => sum + s.soldPriceGbp, 0),
  )

  const soldIds = new Set(nextInventory.filter((i) => i.status === 'sold').map((i) => i.id))
  const finalOffers = [
    ...newOffers,
    ...survivingOffers.filter((o) => !soldIds.has(o.inventoryItemId)),
  ]

  const nextState: ShopSaveState = {
    ...state,
    day: toDay,
    cashGbp: cash,
    totalRevenueGbp: totalRev,
    shopXp: xp,
    inventory: nextInventory,
    gradingOrders: nextOrders,
    offers: finalOffers,
    transactions: txs,
    dailyMovers,
    dailyDeals,
    dailyDistributorStock,
    dailyCounter: [],
    dailyCounterGeneratedForDay: 0,
    lastUpdatedAt: Date.now(),
  }

  return {
    nextState,
    report: {
      fromDay,
      toDay,
      outrightSales,
      newOffersCount: newOffers.length,
      gradesReadyCount,
      marketMovers: dailyMovers,
      totalOvernightRevenueGbp,
    },
  }
}
