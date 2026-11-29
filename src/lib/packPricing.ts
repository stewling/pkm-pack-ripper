import type { SeriesId } from './seriesCatalog'
import { ensureExchangeRatesLoaded, formatGbp, usdToGbp } from './currency'

export { formatGbp }

export interface PackPricePair {
  /** Current sealed single booster pack selling price in GBP */
  todayPriceGbp: number
  /** Original UK retail RRP in GBP when this booster pack was first released */
  releaseRrpGbp: number
}

interface PackPricesJson {
  updatedAt?: string
  usdToGbpRate?: number
  todayUsdBySet?: Record<string, number>
  todayGbpBySet?: Record<string, number>
}

let liveTodayUsdMap: Record<string, number> = {}
let liveTodayGbpMap: Record<string, number> = {}
let liveJsonFxRate: number | null = null
let pricesLoaded = false
let pricesLoadingPromise: Promise<void> | null = null

/**
 * Curated current sealed English booster pack selling prices (GBP) for ultra-rare /
 * vintage packs when live TCGCSV market listings are unavailable.
 */
const CURATED_TODAY_GBP_FALLBACK: Record<string, number> = {
  stewling: 4.29,
  'stewling-god': 49.99,
  me01: 4.99,
  'swsh3.5': 11.5,
  dv1: 72.0,
  bw6: 88.0,
  bw4: 68.0,
  hgss2: 135.0,
  pl3: 115.0,
  pl1: 105.0,
  dp6: 85.0,
  dp5: 105.0,
  dp1: 95.0,
  ex11: 285.0,
  ex10: 315.0,
  ex7: 465.0,
  ex6: 345.0,
  ex2: 215.0,
  ecard3: 995.0,
  lc: 925.0,
  neo4: 645.0,
  pop5: 445.0,
  pop7: 28.0,
  pop9: 32.0,
}

/**
 * Era-level fallback current selling price (GBP) if a brand-new set isn't in pack-prices.json yet.
 */
const ERA_TODAY_GBP_FALLBACK: Record<string, number> = {
  me: 4.99,
  sv: 5.5,
  swsh: 9.5,
  sm: 18.0,
  xy: 32.0,
  bw: 65.0,
  col: 185.0,
  hgss: 135.0,
  pl: 105.0,
  dp: 95.0,
  ex: 245.0,
  ecard: 480.0,
  lc: 925.0,
  neo: 340.0,
  gym: 265.0,
  base: 295.0,
  firstpartner: 18.0,
  trickortrade: 1.5,
  mcdonalds: 6.5,
  generalmills: 8.5,
  pop: 35.0,
}

export async function ensurePackPricesLoaded(): Promise<void> {
  if (pricesLoaded) return
  if (pricesLoadingPromise) return pricesLoadingPromise

  pricesLoadingPromise = (async () => {
    try {
      const [res] = await Promise.all([
        fetch('/pack-prices.json', { cache: 'no-cache' }),
        ensureExchangeRatesLoaded(),
      ])
      if (res.ok) {
        const data = (await res.json()) as PackPricesJson
        if (typeof data?.usdToGbpRate === 'number' && data.usdToGbpRate > 0) {
          liveJsonFxRate = data.usdToGbpRate
        }
        if (data?.todayUsdBySet && typeof data.todayUsdBySet === 'object') {
          liveTodayUsdMap = data.todayUsdBySet
        }
        if (data?.todayGbpBySet && typeof data.todayGbpBySet === 'object') {
          liveTodayGbpMap = data.todayGbpBySet
        }
      }
    } catch {
      // Fall back cleanly to curated + era estimates
    } finally {
      pricesLoaded = true
    }
  })()

  return pricesLoadingPromise
}

/**
 * Authentic UK retail RRP (GBP) for a single booster / promo pack at its original release date.
 */
export function getReleaseRrpGbp(setId: string, seriesId: SeriesId): number {
  if (setId === 'stewling') return 4.29
  if (setId === 'stewling-god') return 9.99

  // Limited & Promo Mini-Packs
  if (seriesId === 'trickortrade' || /^tt2\d$/.test(setId)) return 0.4 // ~£15 UK BOOster Bundle (35-40 mini packs)
  if (seriesId === 'mcdonalds' || /^mc2\d$/.test(setId)) return 3.49 // UK Happy Meal retail price
  if (setId === 'fpi1' || setId === 'fpi2' || setId === 'fpi3') return 4.99
  if (setId === 'fpp21') return 9.99 // Official UK RRP for 2021 First Partner Pack
  if (seriesId === 'generalmills' || setId === 'gm19' || setId === 'gm21') return 2.5 // Cereal box promo retail
  if (seriesId === 'pop' || /^pop[1-9]$/.test(setId)) return 0.0 // Free Play! Pokémon League giveaway pack

  // Special mini/anniversary sets
  if (setId === 'det1') return 2.99 // 4-card Detective Pikachu pack
  if (setId === 'cel25') return 3.99 // Celebrations 25th Anniversary (SwSh era)
  if (setId === '30th') return 4.29 // 30th Celebration (2026 UK RRP)
  if (setId === 'dv1' || setId === 'dc1') return 3.49

  // Era-accurate UK single booster pack RRPs (1999–2026)
  switch (seriesId) {
    case 'base':
    case 'gym':
    case 'neo':
    case 'lc':
    case 'ecard':
      return 2.49 // 1999–2003 WotC era UK RRP
    case 'ex':
    case 'dp':
    case 'pl':
    case 'hgss':
    case 'col':
      return 2.99 // 2003–2011 EX / DP / Platinum / HGSS UK RRP
    case 'bw':
      return 3.29 // 2011–2013 Black & White UK RRP
    case 'xy':
      return 3.49 // 2014–2016 XY era UK RRP
    case 'sm':
    case 'swsh':
      return 3.99 // 2017–2023 Sun & Moon / Sword & Shield UK RRP
    case 'sv':
    case 'me':
    default:
      return 4.29 // 2023–2026 Scarlet & Violet / Mega Evolution UK RRP
  }
}

export function getPackPricingGbp(setId: string, seriesId: SeriesId): PackPricePair {
  const releaseRrpGbp = getReleaseRrpGbp(setId, seriesId)

  const liveUsd = liveTodayUsdMap[setId]
  const liveGbp = liveTodayGbpMap[setId]

  let todayPriceGbp: number
  if (typeof liveUsd === 'number' && liveUsd > 0) {
    todayPriceGbp = usdToGbp(liveUsd)
  } else if (typeof liveGbp === 'number' && liveGbp > 0) {
    // Re-convert using live exchange rate if pack-prices.json stored an older snapshot rate
    todayPriceGbp = liveJsonFxRate ? usdToGbp(liveGbp / liveJsonFxRate) : liveGbp
  } else {
    todayPriceGbp =
      CURATED_TODAY_GBP_FALLBACK[setId] ?? ERA_TODAY_GBP_FALLBACK[seriesId] ?? releaseRrpGbp
  }

  return {
    todayPriceGbp: Math.round(todayPriceGbp * 100) / 100,
    releaseRrpGbp: Math.round(releaseRrpGbp * 100) / 100,
  }
}
