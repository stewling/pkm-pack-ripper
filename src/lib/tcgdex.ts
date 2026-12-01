import type {
  CardFinish,
  GeneratedPack,
  HitTier,
  PackCard,
  PackTrickMode,
  PoolStats,
} from '../types'
import {
  BONUS_SUBSET_IDS,
  EXCLUDED_NON_BOOSTER_SET_IDS,
  EXCLUDED_SERIES_IDS,
  OFFICIAL_BOOSTER_SERIES,
  OFFICIAL_SET_PACK_ART,
  PARENT_TO_BONUS_SUBSETS,
  PROMO_MINI_SERIES,
  PROMO_MINI_SETS,
  STEWLING_SET_OPTION,
  buildDynamicSeriesConfig,
  type BoosterSeriesConfig,
  type BoosterSetOption,
  type SeriesId,
} from './seriesCatalog'
import { getPackRuleProfile, isTrainerGallerySet } from './packRules'
import { eurToUsd } from './currency'
import { enqueueStaggeredPackPreload } from './cardImageLoader'

const API_BASE = 'https://api.tcgdex.net/v2/en'

interface BriefCard {
  id: string
  localId: string
  name: string
  image?: string
  /** Optional direct full image URL (e.g. locally cached Classic Collection / Promo Mini-Pack art) */
  directImageUrl?: string
  fallbackMarketPriceUsd?: number | null
  fallbackSetName?: string
  fallbackSetId?: string
  /** Used by promo mini-packs (Trick or Trade, McDonald's, General Mills) to mark Holo slot candidates */
  isHoloCandidate?: boolean
}

interface TcgPlayerPriceBucket {
  marketPrice?: number | null
  midPrice?: number | null
  lowPrice?: number | null
}

interface TcgPlayerPricing {
  normal?: TcgPlayerPriceBucket
  holofoil?: TcgPlayerPriceBucket
  reverseHolofoil?: TcgPlayerPriceBucket
  '1stEditionHolofoil'?: TcgPlayerPriceBucket
  '1stEditionNormal'?: TcgPlayerPriceBucket
}

interface DetailedCardResponse {
  id: string
  localId: string
  name: string
  image?: string
  rarity?: string
  category?: string
  illustrator?: string
  hp?: number
  types?: string[]
  set?: {
    id: string
    name: string
    symbol?: string
  }
  variants_detailed?: Array<{
    type?: string
    pricing?: {
      tcgplayer?: TcgPlayerPricing
      cardmarket?: {
        trend?: number | null
        avg?: number | null
        'trend-holo'?: number | null
        'avg-holo'?: number | null
      }
    }
  }>
}

interface CardPools {
  common: BriefCard[]
  uncommon: BriefCard[]
  rare: BriefCard[]
  holoRare: BriefCard[]
  doubleRare: BriefCard[]
  specialBonus: BriefCard[]
  illustrationRare: BriefCard[]
  ultraRare: BriefCard[]
  chaseRare: BriefCard[]
  basicEnergy: BriefCard[]
  stats: PoolStats
}

interface SeriesApiResponse {
  id: string
  name: string
  logo?: string
  sets?: Array<{
    id: string
    name: string
    logo?: string
    symbol?: string
    cardCount?: {
      official?: number
      total?: number
    }
  }>
}

interface SetDetailApiResponse {
  id: string
  name: string
  cards?: BriefCard[]
}

interface CatalogSyncFile {
  lastCheckedAt?: string
  newlyAddedSetIds?: string[]
  series?: Array<{
    id: string
    name: string
    logoUrl?: string
  }>
  sets?: Array<{
    id: string
    logoUrl?: string
    symbolUrl?: string
    chaseCardUrl?: string
    realPackFrontUrl?: string
    etbArtUrl?: string
    hasBoosterBox?: boolean
  }>
}

export interface BoosterCatalogSnapshot {
  sets: BoosterSetOption[]
  seriesList: BoosterSeriesConfig[]
  newlyAddedIds: string[]
  serverLastCheckedAt: string | null
}

interface ThirtyAnniversaryPools {
  commons: BriefCard[]
  rares: BriefCard[]
  pikachuRares: BriefCard[]
  doubleRares: BriefCard[]
  illustrationRares: BriefCard[]
  specialIllustrationRares: BriefCard[]
  futuristicRares: BriefCard[]
  rgbRares: BriefCard[]
  classicCollection: BriefCard[]
}

let cachedPools: CardPools | null = null
let loadingPromise: Promise<CardPools> | null = null
let cached30thPools: ThirtyAnniversaryPools | null = null
let loading30thPromise: Promise<ThirtyAnniversaryPools> | null = null
let cachedCel25Classic: BriefCard[] | null = null
let cachedCatalog: BoosterCatalogSnapshot | null = null
let catalogLoadingPromise: Promise<BoosterCatalogSnapshot> | null = null
const directSetCardCache = new Map<string, BriefCard[]>()
const promoManifestCache = new Map<string, BriefCard[]>()

export function clearBoosterCaches() {
  cachedPools = null
  loadingPromise = null
  cached30thPools = null
  loading30thPromise = null
  cachedCel25Classic = null
  cachedCatalog = null
  catalogLoadingPromise = null
  directSetCardCache.clear()
  promoManifestCache.clear()
}

async function fetchJson<T>(url: string, retries = 1): Promise<T> {
  let lastErr: unknown
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url)
      if (!res.ok) {
        throw new Error(`TCGdex HTTP ${res.status} for ${url}`)
      }
      return (await res.json()) as T
    } catch (err) {
      lastErr = err
      if (attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, 350))
      }
    }
  }
  throw lastErr
}

async function fetchByRarities(rarities: string[]): Promise<BriefCard[]> {
  const results = await Promise.allSettled(
    rarities.map((rarity) =>
      fetchJson<BriefCard[]>(`${API_BASE}/cards?rarity=eq:${encodeURIComponent(rarity)}`),
    ),
  )

  const seen = new Set<string>()
  const merged: BriefCard[] = []

  for (const r of results) {
    if (r.status !== 'fulfilled' || !Array.isArray(r.value)) continue
    for (const card of r.value) {
      if (!card.image || seen.has(card.id)) continue
      seen.add(card.id)
      merged.push(card)
    }
  }
  return merged
}

const BASIC_ENERGY_REGEX =
  /^(Basic\s+)?(Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal|Fairy)\s+Energy$/i

const ENERGY_NAME_REGEX = /\benergy\b/i

function isEnergyCard(card: BriefCard, allEnergyIds: Set<string>): boolean {
  return allEnergyIds.has(card.id) || ENERGY_NAME_REGEX.test(card.name || '')
}

async function fetchAllEnergyIds(): Promise<Set<string>> {
  try {
    const data = await fetchJson<BriefCard[]>(`${API_BASE}/cards?category=eq:Energy`)
    return new Set(data.map((c) => c.id))
  } catch {
    return new Set()
  }
}

async function fetchBasicEnergies(): Promise<BriefCard[]> {
  const data = await fetchJson<BriefCard[]>(
    `${API_BASE}/cards?category=eq:Energy&energyType=eq:Normal`,
  )
  const pureBasic = data.filter(
    (c) => Boolean(c.image) && BASIC_ENERGY_REGEX.test(c.name.trim()),
  )
  return pureBasic.length > 0 ? pureBasic : data.filter((c) => Boolean(c.image))
}

function getCardSeriesId(card: BriefCard): string {
  const img = card.image || ''
  // Format: https://assets.tcgdex.net/en/<seriesId>/<setId>/<localId>
  const parts = img.split('/')
  return parts.length >= 6 ? parts[4] : ''
}

function getCardSetId(card: BriefCard): string {
  const img = card.image || ''
  // Format: https://assets.tcgdex.net/en/<seriesId>/<setId>/<localId>
  const parts = img.split('/')
  if (parts.length >= 7) return parts[5]
  const dash = card.id.lastIndexOf('-')
  return dash > 0 ? card.id.slice(0, dash) : ''
}

/** Hand-verified iconic chase card IDs for flagship sets (used when present in live TCGdex pool) */
const ICONIC_CHASE_CARD_BY_SET: Record<string, string> = {
  base1: 'base1-4', // Charizard
  base2: 'base2-11', // Snorlax
  base3: 'base3-5', // Gengar
  base4: 'base4-4', // Charizard (Base Set 2)
  base5: 'base5-4', // Dark Charizard
  gym1: 'gym1-6', // Erika's Dragonair
  gym2: 'gym2-2', // Blaine's Charizard
  neo1: 'neo1-9', // Lugia
  neo2: 'neo2-13', // Umbreon
  neo3: 'neo3-6', // Entei
  neo4: 'neo4-107', // Shining Charizard
  lc: 'lc-3', // Charizard
  ecard1: 'ecard1-6', // Charizard
  ecard2: 'ecard2-H15', // Lugia
  ecard3: 'ecard3-146', // Charizard (Crystal)
  swsh7: 'swsh7-215', // Umbreon VMAX
  'swsh12.5': 'swsh12.5gg-GG69', // Giratina VSTAR
  swsh11: 'swsh11-186', // Giratina V
  swsh9: 'swsh9-154', // Charizard V
  swsh12: 'swsh12-186', // Lugia V
  sv01: 'sv01-247', // Koraidon ex / Miriam
  sv02: 'sv02-203', // Magikarp
  sv03: 'sv03-223', // Charizard ex
  'sv03.5': 'sv03.5-199', // Charizard ex
  sv04: 'sv04-245', // Roaring Moon ex
  'sv04.5': 'sv04.5-234', // Charizard ex
  sv05: 'sv05-204', // Raging Bolt ex
  sv06: 'sv06-214', // Greninja ex
  sv07: 'sv07-170', // Terapagos ex
  sv08: 'sv08-238', // Pikachu ex
  'sv08.5': 'sv08.5-161', // Umbreon ex
  sv09: 'sv09-185', // Lillie's Clefairy ex
  sv10: 'sv10-231', // Team Rocket's Mewtwo ex
}

const NON_POKEMON_NAME_HINTS =
  /\b(energy|ball|switch|potion|catcher|rod|candy|shoes|vessel|stretcher|band|charm|cape|belt|helmet|stadium|orders|research|judge|gust|wind|scoop|mail|letter|radar|search|machine|capsule|device|pack|pod|ticket|pass|drum|box|trolley|board|gloves|goggles|vest|cloak|mirror|crystal|fossil|root|claw|herb|berry|center|city|tower|forest|temple|beach|peak|cave|valley|ruins|gym|lab|market|shop|factory|path|road|gate|lake|island|hill|mountain|garden|courtyard|sanctuary|arena|dojo|academy)\b/i

const ICONIC_POKEMON_BONUS =
  /\b(charizard|pikachu|umbreon|mewtwo|mew|lugia|rayquaza|gengar|giratina|eevee|dragonite|blastoise|venusaur|gardevoir|lucario|snorlax|gyarados|espeon|sylveon|arceus|dialga|palkia|ho-oh|reshiram|zekrom|xerneas|yveltal|solgaleo|lunala|zacian|zamazenta|koraidon|miraidon|greninja|garchomp|tyranitar|darkrai|latias|latios|alakazam|zapdos|articuno|moltres|entei|suicune|raikou|celebi|kyogre|groudon|deoxys|blaziken|sceptile|swampert|metagross|salamence|milotic|mimikyu|dragapult|hydreigon|zoroark|kyurem|victini|genesect|mega)\b/i

function scoreChaseCandidate(card: BriefCard, tierScore: number): number {
  let score = tierScore
  const name = card.name || ''
  if (NON_POKEMON_NAME_HINTS.test(name)) {
    score -= 45
  }
  if (ICONIC_POKEMON_BONUS.test(name)) {
    score += 28
  }
  if (/\b(ex|EX|GX|VMAX|VSTAR|V|LV\.X|PRIME|LEGEND|Shining|Gold Star|Radiant)\b/.test(name)) {
    score += 18
  }
  // Slightly favor secret/higher card numbers within the same rarity tier
  const num = Number.parseInt(card.localId.replace(/\D/g, ''), 10)
  if (Number.isFinite(num)) {
    score += Math.min(10, num / 30)
  }
  return score
}

function pickFeaturedCardBySet(pools: CardPools): Map<string, string> {
  const bestBySet = new Map<string, { score: number; imageUrl: string }>()
  const cardById = new Map<string, BriefCard>()

  const weightedPools: Array<[BriefCard[], number]> = [
    [pools.chaseRare, 100],
    [pools.illustrationRare, 92],
    [pools.ultraRare, 86],
    [pools.doubleRare, 76],
    [pools.holoRare, 68],
    [pools.specialBonus, 64],
    [pools.rare, 50],
    [pools.uncommon, 20],
    [pools.common, 10],
  ]

  for (const [pool, tierScore] of weightedPools) {
    for (const card of pool) {
      if (!card.image) continue
      cardById.set(card.id, card)
      const sid = getCardSetId(card)
      if (!sid) continue
      const score = scoreChaseCandidate(card, tierScore)
      const prev = bestBySet.get(sid)
      if (!prev || score > prev.score) {
        bestBySet.set(sid, { score, imageUrl: `${card.image}/high.webp` })
      }
    }
  }

  const featured = new Map<string, string>()
  for (const [sid, entry] of bestBySet.entries()) {
    featured.set(sid, entry.imageUrl)
  }

  // Apply hand-verified iconic chase cards when present in live pool
  for (const [setId, cardId] of Object.entries(ICONIC_CHASE_CARD_BY_SET)) {
    const match = cardById.get(cardId)
    if (match?.image) {
      featured.set(setId, `${match.image}/high.webp`)
    }
  }

  return featured
}

async function fetchServerSyncFile(): Promise<CatalogSyncFile | null> {
  if (typeof window === 'undefined') return null
  try {
    const res = await fetch(`/catalog-sync.json?t=${Date.now()}`, {
      cache: 'no-store',
    })
    if (!res.ok) return null
    return (await res.json()) as CatalogSyncFile
  } catch {
    return null
  }
}

export async function ensureAllBoosterSets(
  forceRefresh = false,
): Promise<BoosterCatalogSnapshot> {
  if (forceRefresh) {
    clearBoosterCaches()
  }
  if (cachedCatalog) return cachedCatalog
  if (catalogLoadingPromise) return catalogLoadingPromise

  catalogLoadingPromise = (async () => {
    const [pools, liveSeriesList, serverSync] = await Promise.all([
      ensureCardPools(),
      fetchJson<Array<{ id: string; name: string; logo?: string }>>(`${API_BASE}/series`).catch(
        () => [],
      ),
      fetchServerSyncFile(),
    ])

    const serverSeriesLogoById = new Map<string, string>()
    for (const sr of serverSync?.series ?? []) {
      if (sr.id && sr.logoUrl) serverSeriesLogoById.set(sr.id, sr.logoUrl)
    }

    // Merge known official series configs with any brand-new future series dynamically discovered from TCGdex!
    const knownById = new Map<string, BoosterSeriesConfig>(
      OFFICIAL_BOOSTER_SERIES.map((s) => [
        s.id,
        {
          ...s,
          logoUrl: serverSeriesLogoById.get(s.id) ?? s.logoUrl,
        },
      ]),
    )
    const dynamicNewSeries: BoosterSeriesConfig[] = []
    for (const s of liveSeriesList) {
      if (EXCLUDED_SERIES_IDS.has(s.id) || knownById.has(s.id)) continue
      dynamicNewSeries.push(
        buildDynamicSeriesConfig(
          s.id,
          s.name,
          serverSeriesLogoById.get(s.id) ?? (s.logo ? `${s.logo}.webp` : undefined),
        ),
      )
    }

    const activeSeriesConfigs: BoosterSeriesConfig[] = [
      ...dynamicNewSeries,
      ...Array.from(knownById.values()),
    ]

    const seriesResponses = await Promise.allSettled(
      activeSeriesConfigs.map((series) =>
        fetchJson<SeriesApiResponse>(`${API_BASE}/series/${encodeURIComponent(series.id)}`),
      ),
    )

    const featuredBySet = pickFeaturedCardBySet(pools)
    const setCardCounts = new Map<string, number>()
    const seenBySet = new Map<string, Set<string>>()

    for (const pool of [
      pools.common,
      pools.uncommon,
      pools.rare,
      pools.holoRare,
      pools.doubleRare,
      pools.specialBonus,
      pools.illustrationRare,
      pools.ultraRare,
      pools.chaseRare,
      pools.basicEnergy,
    ]) {
      for (const c of pool) {
        const sid = getCardSetId(c)
        if (!sid) continue
        let setObj = seenBySet.get(sid)
        if (!setObj) {
          setObj = new Set<string>()
          seenBySet.set(sid, setObj)
        }
        setObj.add(c.id)
      }
    }
    for (const [sid, setObj] of seenBySet.entries()) {
      setCardCounts.set(sid, setObj.size)
    }

    const serverNewIds = new Set<string>(serverSync?.newlyAddedSetIds ?? [])
    const serverSetAssets = new Map<
      string,
      {
        logoUrl?: string
        symbolUrl?: string
        chaseCardUrl?: string
        realPackFrontUrl?: string
        etbArtUrl?: string
        hasBoosterBox?: boolean
      }
    >()
    for (const s of serverSync?.sets ?? []) {
      if (s.id) {
        serverSetAssets.set(s.id, {
          logoUrl: s.logoUrl,
          symbolUrl: s.symbolUrl,
          chaseCardUrl: s.chaseCardUrl,
          realPackFrontUrl: s.realPackFrontUrl,
          etbArtUrl: s.etbArtUrl,
          hasBoosterBox: s.hasBoosterBox,
        })
      }
    }
    const result: BoosterSetOption[] = []
    const populatedSeries: BoosterSeriesConfig[] = []

    activeSeriesConfigs.forEach((seriesMeta, idx) => {
      const res = seriesResponses[idx]
      if (res.status !== 'fulfilled' || !Array.isArray(res.value.sets)) return

      const rawSets = [...res.value.sets].reverse()
      let addedForSeries = 0

      for (const s of rawSets) {
        if (EXCLUDED_NON_BOOSTER_SET_IDS.has(s.id) || BONUS_SUBSET_IDS.has(s.id)) {
          continue
        }
        const totalCards = s.cardCount?.total ?? 0
        const poolCount = setCardCounts.get(s.id) ?? 0
        const bonusSubsetIds = PARENT_TO_BONUS_SUBSETS[s.id]
        const bonusCount = (bonusSubsetIds ?? []).reduce(
          (sum, bId) => sum + (setCardCounts.get(bId) ?? 0),
          0,
        )
        if (poolCount + bonusCount < 5) continue
        if (totalCards < 12 && poolCount + bonusCount < 10) continue

        const cachedAssets = serverSetAssets.get(s.id)
        const featuredCardImageUrl =
          cachedAssets?.chaseCardUrl ??
          featuredBySet.get(s.id) ??
          (bonusSubsetIds?.map((bId) => featuredBySet.get(bId)).find(Boolean) || undefined)

        addedForSeries += 1
        result.push({
          id: s.id,
          name: s.name,
          seriesId: seriesMeta.id,
          seriesName: seriesMeta.name,
          era: seriesMeta.era,
          years: seriesMeta.years,
          cardCount: Math.max(totalCards, poolCount + bonusCount),
          logoUrl: cachedAssets ? cachedAssets.logoUrl : (s.logo ? `${s.logo}.webp` : undefined),
          symbolUrl: cachedAssets ? cachedAssets.symbolUrl : (s.symbol ? `${s.symbol}.webp` : undefined),
          officialPackArtUrl: cachedAssets?.realPackFrontUrl ?? OFFICIAL_SET_PACK_ART[s.id],
          etbArtUrl: cachedAssets?.etbArtUrl,
          hasBoosterBox: Boolean(cachedAssets?.hasBoosterBox),
          featuredCardImageUrl,
          defaultTrickMode: seriesMeta.defaultTrickMode,
          accentPrimary: seriesMeta.accentPrimary,
          accentSecondary: seriesMeta.accentSecondary,
          foilBg: seriesMeta.foilBg,
          bonusSubsetIds,
          isNew: serverNewIds.has(s.id),
        })
      }

      if (addedForSeries > 0) {
        populatedSeries.push(seriesMeta)
      }
    })

    // Append all 22 Limited & Promo Mini-Pack sets (First Partner Illustration, Halloween Trick or Trade, McDonald's, General Mills, POP Series 1-9)
    for (const ps of PROMO_MINI_SETS) {
      result.push(ps)
    }
    for (const pSeries of PROMO_MINI_SERIES) {
      populatedSeries.push(pSeries)
    }

    cachedCatalog = {
      sets: result,
      seriesList: populatedSeries,
      newlyAddedIds: Array.from(serverNewIds),
      serverLastCheckedAt: serverSync?.lastCheckedAt ?? null,
    }
    return cachedCatalog
  })()

  try {
    return await catalogLoadingPromise
  } catch (err) {
    catalogLoadingPromise = null
    throw err
  }
}

async function fetchDirectSetCards(setId: string): Promise<BriefCard[]> {
  const cached = directSetCardCache.get(setId)
  if (cached) return cached
  try {
    const data = await fetchJson<SetDetailApiResponse>(
      `${API_BASE}/sets/${encodeURIComponent(setId)}`,
    )
    const cards = (data.cards ?? []).filter((c) => Boolean(c.image))
    directSetCardCache.set(setId, cards)
    return cards
  } catch {
    return []
  }
}

interface ScopedSetPools extends CardPools {
  allInSet: BriefCard[]
  rawRare: BriefCard[]
  rawHoloRare: BriefCard[]
  rawDoubleRare: BriefCard[]
  rawSpecialBonus: BriefCard[]
  rawIllustrationRare: BriefCard[]
  rawUltraRare: BriefCard[]
  rawChaseRare: BriefCard[]
  bonusSubsetCards: BriefCard[]
}

async function buildSetScopedPools(
  allPools: CardPools,
  setOption: BoosterSetOption,
): Promise<ScopedSetPools> {
  if (setOption.id === 'stewling') {
    return {
      ...allPools,
      allInSet: allPools.common,
      rawRare: allPools.rare,
      rawHoloRare: allPools.holoRare,
      rawDoubleRare: allPools.doubleRare,
      rawSpecialBonus: allPools.specialBonus,
      rawIllustrationRare: allPools.illustrationRare,
      rawUltraRare: allPools.ultraRare,
      rawChaseRare: allPools.chaseRare,
      bonusSubsetCards: [],
    }
  }

  const primaryId = setOption.id
  const bonusSetIds = new Set<string>(setOption.bonusSubsetIds ?? [])
  const inPrimary = (arr: BriefCard[]) =>
    arr.filter((c) => getCardSetId(c) === primaryId)
  const inPrimaryOrBonus = (arr: BriefCard[]) =>
    arr.filter((c) => {
      const sid = getCardSetId(c)
      return sid === primaryId || bonusSetIds.has(sid)
    })

  let common = inPrimary(allPools.common)
  let uncommon = inPrimary(allPools.uncommon)
  let rare = inPrimary(allPools.rare)
  const holoRaw = inPrimary(allPools.holoRare)
  const doubleRaw = inPrimaryOrBonus(allPools.doubleRare)
  const bonusRaw = inPrimaryOrBonus(allPools.specialBonus)
  const irRaw = inPrimaryOrBonus(allPools.illustrationRare)
  const urRaw = inPrimaryOrBonus(allPools.ultraRare)
  const chaseRaw = inPrimaryOrBonus(allPools.chaseRare)

  // Always fetch direct subset cards for sets with bonus subsets (e.g. sma Hidden Fates Shiny Vault)
  const bonusSubsetCards: BriefCard[] = []
  for (const bId of bonusSetIds) {
    const subCards = await fetchDirectSetCards(bId)
    for (const c of subCards) {
      if (!ENERGY_NAME_REGEX.test(c.name || '')) bonusSubsetCards.push(c)
    }
  }

  // Collect all cards belonging to this set from the rarity pools
  const allInSetMap = new Map<string, BriefCard>()
  for (const arr of [
    common,
    uncommon,
    rare,
    holoRaw,
    doubleRaw,
    bonusRaw,
    irRaw,
    urRaw,
    chaseRaw,
    bonusSubsetCards,
  ]) {
    for (const c of arr) allInSetMap.set(c.id, c)
  }

  // Always ensure special mini-sets, POP Series & RC/SL sets have their complete direct card list
  const needsDirectScan =
    allInSetMap.size < 10 ||
    primaryId === 'cel25' ||
    primaryId === 'det1' ||
    primaryId === 'dv1' ||
    primaryId === 'dc1' ||
    primaryId === 'g1' ||
    primaryId === 'bw11' ||
    primaryId === 'col1' ||
    primaryId === 'neo3' ||
    primaryId === 'neo4' ||
    /^pop[1-9]$/.test(primaryId)

  if (needsDirectScan) {
    const directCards = await fetchDirectSetCards(primaryId)
    for (const c of directCards) {
      if (!ENERGY_NAME_REGEX.test(c.name || '')) allInSetMap.set(c.id, c)
    }
  }

  const allInSet = Array.from(allInSetMap.values())
  if (allInSet.length === 0) {
    throw new Error(`No card images found for set "${setOption.name}" (${setOption.id}).`)
  }

  // Strictly within-set fallbacks so NO cards from other sets ever leak into this set's pack!
  const anyRareInSet =
    holoRaw.length > 0
      ? holoRaw
      : rare.length > 0
        ? rare
        : urRaw.length > 0
          ? urRaw
          : doubleRaw.length > 0
            ? doubleRaw
            : chaseRaw.length > 0
              ? chaseRaw
              : irRaw.length > 0
                ? irRaw
                : allInSet

  const rawRare = [...rare]
  const holoRare = holoRaw.length > 0 ? holoRaw : rare.length > 0 ? rare : anyRareInSet
  const ultraRare = urRaw.length > 0 ? urRaw : chaseRaw.length > 0 ? chaseRaw : holoRare
  const doubleRare = doubleRaw.length > 0 ? doubleRaw : ultraRare
  const illustrationRare = irRaw.length > 0 ? irRaw : ultraRare
  const specialBonus = bonusRaw.length > 0 ? bonusRaw : irRaw.length > 0 ? irRaw : holoRare
  const chaseRare = chaseRaw.length > 0 ? chaseRaw : ultraRare

  common = common.length > 0 ? common : uncommon.length > 0 ? uncommon : allInSet
  uncommon = uncommon.length > 0 ? uncommon : common
  rare = rare.length > 0 ? rare : holoRare

  // Basic Energy: prefer Basic Energy printed in this exact set -> this series -> standard Basic Energy
  const setEnergies = allPools.basicEnergy.filter((c) => getCardSetId(c) === primaryId)
  const seriesEnergies = allPools.basicEnergy.filter(
    (c) => getCardSeriesId(c) === setOption.seriesId,
  )
  const basicEnergy =
    setEnergies.length > 0
      ? setEnergies
      : seriesEnergies.length > 0
        ? seriesEnergies
        : allPools.basicEnergy

  return {
    common,
    uncommon,
    rare,
    holoRare,
    doubleRare,
    specialBonus,
    illustrationRare,
    ultraRare,
    chaseRare,
    basicEnergy,
    stats: allPools.stats,
    allInSet,
    rawRare,
    rawHoloRare: holoRaw,
    rawDoubleRare: doubleRaw,
    rawSpecialBonus: bonusRaw,
    rawIllustrationRare: irRaw,
    rawUltraRare: urRaw,
    rawChaseRare: chaseRaw,
    bonusSubsetCards,
  }
}

export async function ensureCardPools(): Promise<CardPools> {
  if (cachedPools) return cachedPools
  if (loadingPromise) return loadingPromise

  loadingPromise = (async () => {
    const [
      setsRes,
      allEnergyIds,
      commonRaw,
      uncommonRaw,
      rareRaw,
      holoRareRaw,
      doubleRareRaw,
      specialBonusRaw,
      illustrationRareRaw,
      ultraRareRaw,
      chaseRareRaw,
      basicEnergy,
    ] = await Promise.all([
      fetchJson<Array<{ id: string }>>(`${API_BASE}/sets`).catch(() => []),
      fetchAllEnergyIds(),
      fetchByRarities(['Common']),
      fetchByRarities(['Uncommon']),
      fetchByRarities(['Rare']),
      fetchByRarities(['Holo Rare', 'Rare Holo']),
      fetchByRarities(['Double rare', 'Holo Rare V', 'Holo Rare VMAX', 'Holo Rare VSTAR']),
      fetchByRarities(['ACE SPEC Rare', 'Amazing Rare', 'Radiant Rare', 'Shiny rare']),
      fetchByRarities(['Illustration rare']),
      fetchByRarities([
        'Ultra Rare',
        'Full Art Trainer',
        'Shiny Ultra Rare',
        'Mega Attack Rare',
        'Rare PRIME',
        'Rare Holo LV.X',
      ]),
      fetchByRarities([
        'Special illustration rare',
        'Hyper rare',
        'Secret Rare',
        'Mega Hyper Rare',
        'Black White Rare',
        'LEGEND',
      ]),
      fetchBasicEnergies(),
    ])

    // Strip all Energy cards from non-Energy game slots so every pack has strictly 1 Energy card!
    const noEnergy = (arr: BriefCard[]) => arr.filter((c) => !isEnergyCard(c, allEnergyIds))
    const common = noEnergy(commonRaw)
    const uncommon = noEnergy(uncommonRaw)
    const rare = noEnergy(rareRaw)
    const holoRare = noEnergy(holoRareRaw)
    const doubleRare = noEnergy(doubleRareRaw)
    const specialBonus = noEnergy(specialBonusRaw)
    const illustrationRare = noEnergy(illustrationRareRaw)
    const ultraRare = noEnergy(ultraRareRaw)
    const chaseRare = noEnergy(chaseRareRaw)

    const allUniqueIds = new Set<string>()
    const seriesUniqueSets: Record<string, Set<string>> = {}

    for (const pool of [
      common,
      uncommon,
      rare,
      holoRare,
      doubleRare,
      specialBonus,
      illustrationRare,
      ultraRare,
      chaseRare,
      basicEnergy,
    ]) {
      for (const c of pool) {
        allUniqueIds.add(c.id)
        const sid = getCardSeriesId(c)
        if (sid) {
          if (!seriesUniqueSets[sid]) seriesUniqueSets[sid] = new Set<string>()
          seriesUniqueSets[sid].add(c.id)
        }
      }
    }

    const seriesCounts: Record<string, number> = {
      stewling: allUniqueIds.size,
    }
    for (const [sid, setObj] of Object.entries(seriesUniqueSets)) {
      seriesCounts[sid] = setObj.size
    }

    cachedPools = {
      common,
      uncommon,
      rare,
      holoRare: holoRare.length > 0 ? holoRare : rare,
      doubleRare: doubleRare.length > 0 ? doubleRare : holoRare,
      specialBonus: specialBonus.length > 0 ? specialBonus : holoRare,
      illustrationRare: illustrationRare.length > 0 ? illustrationRare : ultraRare,
      ultraRare: ultraRare.length > 0 ? ultraRare : holoRare,
      chaseRare: chaseRare.length > 0 ? chaseRare : ultraRare,
      basicEnergy: basicEnergy.length > 0 ? basicEnergy : common,
      stats: {
        totalCardsAvailable: allUniqueIds.size,
        setsCount: setsRes.length || 220,
        seriesCounts,
      },
    }
    return cachedPools
  })()

  try {
    return await loadingPromise
  } catch (err) {
    loadingPromise = null
    throw err
  }
}

function normalizeCardName(name: string): string {
  return (name || '').trim().toLowerCase()
}

function pickRandomUnique(
  pool: BriefCard[],
  usedIds: Set<string>,
  usedNames: Set<string>,
  fallbackPools: BriefCard[][] = [],
): BriefCard {
  const searchPools = [pool, ...fallbackPools]

  // Pass 1: strictly unique by both card ID and card name (zero doubles!)
  for (const p of searchPools) {
    const available = p.filter(
      (c) => !usedIds.has(c.id) && !usedNames.has(normalizeCardName(c.name)),
    )
    if (available.length > 0) {
      const chosen = available[Math.floor(Math.random() * available.length)]
      usedIds.add(chosen.id)
      usedNames.add(normalizeCardName(chosen.name))
      return chosen
    }
  }

  // Pass 2: if a tiny set has fewer unique names than slots, still enforce strictly unique card ID
  for (const p of searchPools) {
    const availableById = p.filter((c) => !usedIds.has(c.id))
    if (availableById.length > 0) {
      const chosen = availableById[Math.floor(Math.random() * availableById.length)]
      usedIds.add(chosen.id)
      usedNames.add(normalizeCardName(chosen.name))
      return chosen
    }
  }

  if (pool.length === 0) {
    throw new Error('Card pool is unexpectedly empty')
  }
  const fallback = pool[Math.floor(Math.random() * pool.length)]
  usedIds.add(fallback.id)
  usedNames.add(normalizeCardName(fallback.name))
  return fallback
}

interface SlotPlan {
  brief: BriefCard
  slotLabel: string
  finish: CardFinish
  hitTier: HitTier
  isReverseHolo: boolean
  fallbackRarity: string
  /** Optional explicit display label override (e.g. Poké Ball Holo, Firework Reverse Holo, Classic Collection) */
  overrideDisplayRarity?: string
}

interface BuiltPackSlots {
  rawSlots: SlotPlan[]
  trickMoveCount: number
  specialEventLabel?: string
}

interface Classic30thManifestEntry {
  id: string
  localId: string
  name: string
  imageUrl: string
  marketPriceUsd: number | null
}

async function fetchClassic30thCards(): Promise<BriefCard[]> {
  try {
    const res = await fetch('/assets-cache/classic-30th/manifest.json')
    if (res.ok) {
      const entries = (await res.json()) as Classic30thManifestEntry[]
      if (Array.isArray(entries) && entries.length > 0) {
        return entries.map((e) => ({
          id: e.id,
          localId: e.localId,
          name: e.name,
          directImageUrl: e.imageUrl,
          fallbackMarketPriceUsd: e.marketPriceUsd,
          fallbackSetName: '30th Classic Collection',
          fallbackSetId: '30th-c',
        }))
      }
    }
  } catch {
    // Fall back to live TCGdex 30th-c set endpoint if available
  }
  return fetchDirectSetCards('30th-c')
}

async function ensure30thAnniversaryPools(
  allPools: CardPools,
): Promise<ThirtyAnniversaryPools> {
  if (cached30thPools) return cached30thPools
  if (loading30thPromise) return loading30thPromise

  loading30thPromise = (async () => {
    const in30th = (arr: BriefCard[]) => arr.filter((c) => getCardSetId(c) === '30th')

    let commons = in30th(allPools.common)
    let rares = in30th(allPools.rare)
    let doubleRares = in30th(allPools.doubleRare)
    let illustrationRares = in30th(allPools.illustrationRare)
    let specialIllustrationRares = in30th(allPools.chaseRare)

    const [
      pikachuRares,
      futuristicRares,
      rgbRares,
      classicCollection,
      fallbackCommons,
      fallbackRares,
      fallbackDouble,
      fallbackIR,
      fallbackSIR,
    ] = await Promise.all([
      fetchByRarities(['Pikachu Rare']),
      fetchByRarities(['Futuristic Rare']),
      fetchByRarities(['RGB Rare']),
      fetchClassic30thCards(),
      commons.length === 0 ? fetchByRarities(['Common']) : Promise.resolve([]),
      rares.length === 0 ? fetchByRarities(['Rare']) : Promise.resolve([]),
      doubleRares.length === 0 ? fetchByRarities(['Double rare']) : Promise.resolve([]),
      illustrationRares.length === 0 ? fetchByRarities(['Illustration rare']) : Promise.resolve([]),
      specialIllustrationRares.length === 0
        ? fetchByRarities(['Special illustration rare'])
        : Promise.resolve([]),
    ])

    if (commons.length === 0) commons = in30th(fallbackCommons)
    if (rares.length === 0) rares = in30th(fallbackRares)
    if (doubleRares.length === 0) doubleRares = in30th(fallbackDouble)
    if (illustrationRares.length === 0) illustrationRares = in30th(fallbackIR)
    if (specialIllustrationRares.length === 0) specialIllustrationRares = in30th(fallbackSIR)

    cached30thPools = {
      commons,
      rares,
      pikachuRares: in30th(pikachuRares),
      doubleRares,
      illustrationRares,
      specialIllustrationRares,
      futuristicRares: in30th(futuristicRares),
      rgbRares: in30th(rgbRares),
      classicCollection,
    }
    return cached30thPools
  })()

  try {
    return await loading30thPromise
  } catch (err) {
    loading30thPromise = null
    throw err
  }
}

/**
 * Authentic Pokémon TCG: 30th Celebration (5-Card All-Foil Anniversary Booster Pack)
 * Pull rates calibrated to official release / TCGplayer 3,000+ pack data:
 * - Card 1: Foil Common (30th Celebration)
 * - Card 2: Foil Common (30th Celebration)
 * - Card 3: 100% Guaranteed Holo Pikachu Rare (1 of 30 unique artist Pikachus)
 * - Card 4: Bonus Hit Slot — 10% Classic Collection (gold border), 18% Illustration Rare, 72% Foil Common
 * - Card 5: Main Final Hit Slot — 0.15% RGB Mew Secret Rare, 1.2% Futuristic Rare, 5.5% SIR, 21.7% Double Rare ex, 71.45% Holo Rare
 */
function build30thCelebrationSlots(pools30: ThirtyAnniversaryPools): {
  rawSlots: SlotPlan[]
  trickMoveCount: number
} {
  const used = new Set<string>()
  const usedNames = new Set<string>()
  const fallbackAll = [
    pools30.commons,
    pools30.rares,
    pools30.doubleRares,
    pools30.illustrationRares,
  ]

  // Pick high-priority / guaranteed slots first so commons never block Pikachu Rare or RGB Mew via usedNames
  // Card 3: Dedicated 100% Guaranteed Holo Pikachu Rare slot (30 unique artist cards)
  const pikachuSlot: SlotPlan = {
    brief: pickRandomUnique(pools30.pikachuRares, used, usedNames, fallbackAll),
    slotLabel: 'Guaranteed Holo Pikachu Rare',
    finish: 'holo',
    hitTier: 2,
    isReverseHolo: false,
    fallbackRarity: 'Pikachu Rare',
  }

  // Card 5: Main Final Hit Slot (RGB Mew 0.15% / Futuristic Rare 1.2% / SIR 5.5% / Double Rare ex 21.7% / Holo Rare 71.45%)
  const mainRoll = Math.random()
  let mainSlot: SlotPlan
  if (mainRoll < 0.0015 && pools30.rgbRares.length > 0) {
    mainSlot = {
      brief: pickRandomUnique(pools30.rgbRares, used, usedNames, fallbackAll),
      slotLabel: 'MYTHICAL RGB MEW SECRET RARE!',
      finish: 'hyper-rare',
      hitTier: 4,
      isReverseHolo: false,
      fallbackRarity: 'RGB Rare',
    }
  } else if (mainRoll < 0.0135 && pools30.futuristicRares.length > 0) {
    mainSlot = {
      brief: pickRandomUnique(pools30.futuristicRares, used, usedNames, fallbackAll),
      slotLabel: 'Futuristic Rare Hit!',
      finish: 'special-illustration-rare',
      hitTier: 4,
      isReverseHolo: false,
      fallbackRarity: 'Futuristic Rare',
    }
  } else if (mainRoll < 0.0685 && pools30.specialIllustrationRares.length > 0) {
    mainSlot = {
      brief: pickRandomUnique(pools30.specialIllustrationRares, used, usedNames, fallbackAll),
      slotLabel: 'Special Illustration Rare Hit!',
      finish: 'special-illustration-rare',
      hitTier: 4,
      isReverseHolo: false,
      fallbackRarity: 'Special illustration rare',
    }
  } else if (mainRoll < 0.2855 && pools30.doubleRares.length > 0) {
    mainSlot = {
      brief: pickRandomUnique(pools30.doubleRares, used, usedNames, fallbackAll),
      slotLabel: 'Double Rare ex Hit!',
      finish: 'double-rare',
      hitTier: 2,
      isReverseHolo: false,
      fallbackRarity: 'Double rare',
    }
  } else {
    mainSlot = {
      brief: pickRandomUnique(pools30.rares, used, usedNames, fallbackAll),
      slotLabel: '30th Holo Rare',
      finish: 'holo',
      hitTier: 2,
      isReverseHolo: false,
      fallbackRarity: 'Holo Rare',
    }
  }

  // Card 4: Classic Collection (~10%) / Illustration Rare (~18%) / 30th Foil Common (~72%)
  const bonusRoll = Math.random()
  let bonusSlot: SlotPlan
  if (bonusRoll < 0.1 && pools30.classicCollection.length > 0) {
    bonusSlot = {
      brief: pickRandomUnique(pools30.classicCollection, used, usedNames, fallbackAll),
      slotLabel: '30th Classic Collection Hit!',
      finish: 'hyper-rare',
      hitTier: 4,
      isReverseHolo: false,
      fallbackRarity: 'Classic Collection',
    }
  } else if (bonusRoll < 0.28 && pools30.illustrationRares.length > 0) {
    bonusSlot = {
      brief: pickRandomUnique(pools30.illustrationRares, used, usedNames, fallbackAll),
      slotLabel: 'Illustration Rare Hit!',
      finish: 'illustration-rare',
      hitTier: 3,
      isReverseHolo: false,
      fallbackRarity: 'Illustration rare',
    }
  } else {
    bonusSlot = {
      brief: pickRandomUnique(pools30.commons, used, usedNames, fallbackAll),
      slotLabel: '30th Foil Card #4',
      finish: 'reverse-holo',
      hitTier: 1,
      isReverseHolo: false,
      fallbackRarity: 'Common (30th Foil)',
    }
  }

  // Cards 1 & 2: 30th Celebration Foil Commons
  const foilCommon1: SlotPlan = {
    brief: pickRandomUnique(pools30.commons, used, usedNames, fallbackAll),
    slotLabel: '30th Foil Card #1',
    finish: 'reverse-holo',
    hitTier: 1,
    isReverseHolo: false,
    fallbackRarity: 'Common (30th Foil)',
  }

  const foilCommon2: SlotPlan = {
    brief: pickRandomUnique(pools30.commons, used, usedNames, fallbackAll),
    slotLabel: '30th Foil Card #2',
    finish: 'reverse-holo',
    hitTier: 1,
    isReverseHolo: false,
    fallbackRarity: 'Common (30th Foil)',
  }

  // No pack trick required for 5-card all-foil 30th Celebration packs:
  // Cards reveal directly in order: [foilCommon1, foilCommon2, Guaranteed Holo Pikachu Rare, Classic/IR Bonus Slot, Main Final Hit Slot]
  return {
    rawSlots: [foilCommon1, foilCommon2, pikachuSlot, bonusSlot, mainSlot],
    trickMoveCount: 0,
  }
}

function classifyFinishAndTier(
  rarity: string,
  defaultFinish: CardFinish,
  defaultTier: HitTier,
  isReverseHolo: boolean,
): { finish: CardFinish; hitTier: HitTier; displayRarity: string } {
  if (isReverseHolo) {
    return {
      finish: 'reverse-holo',
      hitTier: 1,
      displayRarity: `${rarity} (Reverse Holo)`,
    }
  }
  const r = rarity.toLowerCase()
  if (
    r.includes('rgb rare') ||
    r.includes('futuristic rare') ||
    r.includes('classic collection') ||
    r.includes('special illustration') ||
    r.includes('hyper rare') ||
    r.includes('secret rare') ||
    r.includes('mega hyper') ||
    r.includes('black white rare') ||
    r.includes('legend')
  ) {
    return {
      finish:
        r.includes('hyper') || r.includes('rgb') || r.includes('classic')
          ? 'hyper-rare'
          : 'special-illustration-rare',
      hitTier: 4,
      displayRarity: rarity,
    }
  }
  if (r.includes('pikachu rare')) {
    return { finish: 'holo', hitTier: 2, displayRarity: 'Holo Pikachu Rare' }
  }
  if (
    r.includes('illustration rare') ||
    r.includes('ultra rare') ||
    r.includes('full art') ||
    r.includes('mega attack') ||
    r.includes('ace spec') ||
    r.includes('prime') ||
    r.includes('lv.x')
  ) {
    return {
      finish: r.includes('illustration') ? 'illustration-rare' : 'ultra-rare',
      hitTier: 3,
      displayRarity: rarity,
    }
  }
  if (
    r.includes('double rare') ||
    r.includes('vmax') ||
    r.includes('vstar') ||
    r.includes('holo rare v') ||
    r.includes('shiny') ||
    r.includes('radiant') ||
    r.includes('amazing')
  ) {
    return { finish: 'double-rare', hitTier: 2, displayRarity: rarity }
  }
  if (r.includes('holo')) {
    return { finish: 'holo', hitTier: 2, displayRarity: rarity }
  }
  if (r === 'rare') {
    return { finish: defaultFinish, hitTier: defaultTier, displayRarity: rarity }
  }
  return { finish: defaultFinish, hitTier: defaultTier, displayRarity: rarity }
}

async function fetchClassicCel25Cards(): Promise<BriefCard[]> {
  if (cachedCel25Classic) return cachedCel25Classic
  try {
    const res = await fetch('/assets-cache/classic-cel25/manifest.json')
    if (res.ok) {
      const entries = (await res.json()) as Classic30thManifestEntry[]
      if (Array.isArray(entries) && entries.length > 0) {
        cachedCel25Classic = entries.map((e) => ({
          id: e.id,
          localId: e.localId,
          name: e.name,
          directImageUrl: e.imageUrl,
          fallbackMarketPriceUsd: e.marketPriceUsd,
          fallbackSetName: 'Celebrations: Classic Collection',
          fallbackSetId: 'cel25c',
        }))
        return cachedCel25Classic
      }
    }
  } catch {
    // Fallback handled gracefully below
  }
  cachedCel25Classic = []
  return cachedCel25Classic
}

function makeFallbackArrays(pools: ScopedSetPools): BriefCard[][] {
  return [
    pools.common,
    pools.uncommon,
    pools.rare,
    pools.holoRare,
    pools.doubleRare,
    pools.ultraRare,
    pools.illustrationRare,
    pools.chaseRare,
    pools.allInSet,
  ]
}

/** 1. Celebrations 25th Anniversary (cel25): 4-Card All-Foil Pack with 37% Classic Collection */
async function buildCel25CelebrationsSlots(pools: ScopedSetPools): Promise<BuiltPackSlots> {
  const classicCards = await fetchClassicCel25Cards()
  const used = new Set<string>()
  const usedNames = new Set<string>()
  const fallback = makeFallbackArrays(pools)

  const mainHolos = [...pools.rawRare, ...pools.rawHoloRare].filter((c) => Boolean(c.image))
  const mainPool = mainHolos.length > 0 ? mainHolos : pools.allInSet
  const vCards = pools.rawDoubleRare.filter((c) => !/vmax/i.test(c.name))
  const vmaxOrUr = [
    ...pools.rawDoubleRare.filter((c) => /vmax/i.test(c.name)),
    ...pools.rawUltraRare,
  ]
  const secretMew = pools.rawChaseRare

  // Pick Card 4 (Main Final Hit) and Card 3 (Classic Collection) first so main holos never block names
  const finalRoll = Math.random()
  let card4: SlotPlan
  if (finalRoll < 0.015 && secretMew.length > 0) {
    card4 = {
      brief: pickRandomUnique(secretMew, used, usedNames, fallback),
      slotLabel: 'Secret Gold Mew Hit!',
      finish: 'hyper-rare',
      hitTier: 4,
      isReverseHolo: false,
      fallbackRarity: 'Secret Rare',
    }
  } else if (finalRoll < 0.07 && vmaxOrUr.length > 0) {
    card4 = {
      brief: pickRandomUnique(vmaxOrUr, used, usedNames, fallback),
      slotLabel: 'Celebrations VMAX / Full Art!',
      finish: 'ultra-rare',
      hitTier: 3,
      isReverseHolo: false,
      fallbackRarity: 'Ultra Rare',
    }
  } else if (finalRoll < 0.25 && vCards.length > 0) {
    card4 = {
      brief: pickRandomUnique(vCards, used, usedNames, fallback),
      slotLabel: 'Celebrations Pokémon V Hit!',
      finish: 'double-rare',
      hitTier: 2,
      isReverseHolo: false,
      fallbackRarity: 'Holo Rare V',
    }
  } else {
    card4 = {
      brief: pickRandomUnique(mainPool, used, usedNames, fallback),
      slotLabel: 'Celebrations Foil Holo',
      finish: 'holo',
      hitTier: 2,
      isReverseHolo: false,
      fallbackRarity: 'Holo Rare',
      overrideDisplayRarity: 'Celebrations Holo',
    }
  }

  // Card 3: 37% Classic Collection subset
  const ccRoll = Math.random()
  const card3: SlotPlan =
    ccRoll < 0.37 && classicCards.length > 0
      ? {
          brief: pickRandomUnique(classicCards, used, usedNames, fallback),
          slotLabel: 'Classic Collection Hit!',
          finish: 'hyper-rare',
          hitTier: 4,
          isReverseHolo: false,
          fallbackRarity: 'Classic Collection',
          overrideDisplayRarity: 'Classic Collection',
        }
      : {
          brief: pickRandomUnique(mainPool, used, usedNames, fallback),
          slotLabel: 'Celebrations Foil #3',
          finish: 'holo',
          hitTier: 2,
          isReverseHolo: false,
          fallbackRarity: 'Holo Rare',
          overrideDisplayRarity: 'Celebrations Holo',
        }

  const card1: SlotPlan = {
    brief: pickRandomUnique(mainPool, used, usedNames, fallback),
    slotLabel: 'Celebrations Foil #1',
    finish: 'holo',
    hitTier: 1,
    isReverseHolo: false,
    fallbackRarity: 'Holo Rare',
    overrideDisplayRarity: 'Celebrations Holo',
  }
  const card2: SlotPlan = {
    brief: pickRandomUnique(mainPool, used, usedNames, fallback),
    slotLabel: 'Celebrations Foil #2',
    finish: 'holo',
    hitTier: 1,
    isReverseHolo: false,
    fallbackRarity: 'Holo Rare',
    overrideDisplayRarity: 'Celebrations Holo',
  }

  // No pack trick required for 4-card all-foil Celebrations packs!
  return { rawSlots: [card1, card2, card3, card4], trickMoveCount: 0 }
}

/** 2. Detective Pikachu (det1): 4-Card All-Foil Mini Pack */
function buildDet1DetectivePikachuSlots(pools: ScopedSetPools): BuiltPackSlots {
  const used = new Set<string>()
  const usedNames = new Set<string>()
  const fallback = makeFallbackArrays(pools)

  const urRoll = Math.random()
  const card4: SlotPlan =
    urRoll < 0.25 && pools.rawUltraRare.length > 0
      ? {
          brief: pickRandomUnique(pools.rawUltraRare, used, usedNames, fallback),
          slotLabel: 'Detective Pikachu Ultra Rare!',
          finish: 'ultra-rare',
          hitTier: 3,
          isReverseHolo: false,
          fallbackRarity: 'Ultra Rare',
        }
      : {
          brief: pickRandomUnique(pools.rawRare.length > 0 ? pools.rawRare : pools.allInSet, used, usedNames, fallback),
          slotLabel: 'Detective Pikachu Holo Rare',
          finish: 'holo',
          hitTier: 2,
          isReverseHolo: false,
          fallbackRarity: 'Holo Rare',
          overrideDisplayRarity: 'Detective Pikachu Holo Rare',
        }

  const basePool = pools.common.length > 0 ? pools.common : pools.allInSet
  const c1: SlotPlan = {
    brief: pickRandomUnique(basePool, used, usedNames, fallback),
    slotLabel: 'Detective Pikachu Foil #1',
    finish: 'reverse-holo',
    hitTier: 1,
    isReverseHolo: false,
    fallbackRarity: 'Common',
    overrideDisplayRarity: 'Detective Pikachu Foil',
  }
  const c2: SlotPlan = {
    brief: pickRandomUnique(basePool, used, usedNames, fallback),
    slotLabel: 'Detective Pikachu Foil #2',
    finish: 'reverse-holo',
    hitTier: 1,
    isReverseHolo: false,
    fallbackRarity: 'Common',
    overrideDisplayRarity: 'Detective Pikachu Foil',
  }
  const c3: SlotPlan = {
    brief: pickRandomUnique(basePool, used, usedNames, fallback),
    slotLabel: 'Detective Pikachu Foil #3',
    finish: 'reverse-holo',
    hitTier: 1,
    isReverseHolo: false,
    fallbackRarity: 'Common',
    overrideDisplayRarity: 'Detective Pikachu Foil',
  }

  // No pack trick required for 4-card Detective Pikachu mini packs!
  return { rawSlots: [c1, c2, c3, card4], trickMoveCount: 0 }
}

/** 3. Dragon Vault (dv1): 5-Card All-Foil Mini Pack */
function buildDv1DragonVaultSlots(pools: ScopedSetPools): BuiltPackSlots {
  const used = new Set<string>()
  const usedNames = new Set<string>()
  const fallback = makeFallbackArrays(pools)
  const secretKyurem = pools.allInSet.filter((c) => c.localId === '21' || /kyurem/i.test(c.name))
  const regulars = pools.allInSet.filter((c) => c.localId !== '21')
  const mainPool = regulars.length > 0 ? regulars : pools.allInSet

  const card5: SlotPlan =
    Math.random() < 0.1 && secretKyurem.length > 0
      ? {
          brief: pickRandomUnique(secretKyurem, used, usedNames, fallback),
          slotLabel: 'Secret Rare Kyurem Hit!',
          finish: 'hyper-rare',
          hitTier: 4,
          isReverseHolo: false,
          fallbackRarity: 'Secret Rare',
          overrideDisplayRarity: 'Secret Rare (Dragon Vault)',
        }
      : {
          brief: pickRandomUnique(mainPool, used, usedNames, fallback),
          slotLabel: 'Dragon Vault Holo Rare',
          finish: 'holo',
          hitTier: 2,
          isReverseHolo: false,
          fallbackRarity: 'Holo Rare',
          overrideDisplayRarity: 'Dragon Vault Holo Rare',
        }

  const foils: SlotPlan[] = Array.from({ length: 4 }, (_, i) => ({
    brief: pickRandomUnique(mainPool, used, usedNames, fallback),
    slotLabel: `Dragon Vault Foil #${i + 1}`,
    finish: 'holo',
    hitTier: 1,
    isReverseHolo: false,
    fallbackRarity: 'Holo Rare',
    overrideDisplayRarity: 'Dragon Vault Foil',
  }))

  // No pack trick required for 5-card all-foil Dragon Vault mini packs!
  return { rawSlots: [...foils, card5], trickMoveCount: 0 }
}

/** 4. Double Crisis (dc1): 7-Card All-Foil Mini Pack */
function buildDc1DoubleCrisisSlots(pools: ScopedSetPools): BuiltPackSlots {
  const used = new Set<string>()
  const usedNames = new Set<string>()
  const fallback = makeFallbackArrays(pools)

  const card7: SlotPlan =
    Math.random() < 0.22 && pools.rawUltraRare.length > 0
      ? {
          brief: pickRandomUnique(pools.rawUltraRare, used, usedNames, fallback),
          slotLabel: 'Full Art Team Magma/Aqua EX!',
          finish: 'ultra-rare',
          hitTier: 4,
          isReverseHolo: false,
          fallbackRarity: 'Ultra Rare',
        }
      : {
          brief: pickRandomUnique(pools.rawRare.length > 0 ? pools.rawRare : pools.allInSet, used, usedNames, fallback),
          slotLabel: 'Double Crisis Holo Rare',
          finish: 'holo',
          hitTier: 2,
          isReverseHolo: false,
          fallbackRarity: 'Holo Rare',
          overrideDisplayRarity: 'Double Crisis Holo Rare',
        }

  const uncommons: SlotPlan[] = Array.from({ length: 2 }, (_, i) => ({
    brief: pickRandomUnique(pools.uncommon, used, usedNames, fallback),
    slotLabel: `Double Crisis Foil Uncommon #${i + 1}`,
    finish: 'reverse-holo',
    hitTier: 1,
    isReverseHolo: false,
    fallbackRarity: 'Uncommon',
    overrideDisplayRarity: 'Double Crisis Foil',
  }))
  const commons: SlotPlan[] = Array.from({ length: 4 }, (_, i) => ({
    brief: pickRandomUnique(pools.common, used, usedNames, fallback),
    slotLabel: `Double Crisis Foil Common #${i + 1}`,
    finish: 'reverse-holo',
    hitTier: 1,
    isReverseHolo: false,
    fallbackRarity: 'Common',
    overrideDisplayRarity: 'Double Crisis Foil',
  }))

  // No pack trick required for 7-card all-foil Double Crisis mini packs!
  return {
    rawSlots: [...commons, ...uncommons, card7],
    trickMoveCount: 0,
  }
}

/** 5. Generations (g1) & Legendary Treasures (bw11): 10-Card Pack with 2 Dedicated Radiant Collection Slots */
function buildRadiantCollection10Slots(pools: ScopedSetPools): BuiltPackSlots {
  const used = new Set<string>()
  const usedNames = new Set<string>()
  const fallback = makeFallbackArrays(pools)

  const isRc = (c: BriefCard) => /^RC/i.test(c.localId)
  const rcAll = pools.allInSet.filter(isRc)
  const rcHits = rcAll.filter(
    (c) =>
      /\b(EX|M\s|Full Art|Mew|Charizard|Sylveon|Gardevoir|Flareon|Jirachi|Pikachu|Shaymin|Reshiram|Meloetta)\b/i.test(
        c.name,
      ) || pools.rawUltraRare.some((u) => u.id === c.id) || pools.rawHoloRare.some((h) => h.id === c.id),
  )
  const rcCommons = rcAll.filter((c) => !rcHits.some((h) => h.id === c.id))

  const mainCommons = pools.common.filter((c) => !isRc(c))
  const mainUncommons = pools.uncommon.filter((c) => !isRc(c))
  const mainRares = pools.rawRare.filter((c) => !isRc(c))
  const mainHolos = pools.rawHoloRare.filter((c) => !isRc(c))
  const mainHits = [...pools.rawUltraRare, ...pools.rawChaseRare, ...pools.rawDoubleRare].filter(
    (c) => !isRc(c),
  )

  // Pick RC slots & Main Rare first so duplicates don't collide
  const rcSlot2: SlotPlan = {
    brief: pickRandomUnique(rcHits.length > 0 ? rcHits : rcAll, used, usedNames, fallback),
    slotLabel: 'Radiant Collection Hit!',
    finish: 'illustration-rare',
    hitTier: 3,
    isReverseHolo: false,
    fallbackRarity: 'Radiant Collection',
    overrideDisplayRarity: 'Radiant Collection Rare',
  }
  const rcSlot1: SlotPlan = {
    brief: pickRandomUnique(rcCommons.length > 0 ? rcCommons : rcAll, used, usedNames, fallback),
    slotLabel: 'Radiant Collection Foil',
    finish: 'holo',
    hitTier: 2,
    isReverseHolo: false,
    fallbackRarity: 'Radiant Collection',
    overrideDisplayRarity: 'Radiant Collection Foil',
  }

  const rareRoll = Math.random()
  let mainRare: SlotPlan
  if (rareRoll < 0.05 && pools.rawChaseRare.length > 0) {
    mainRare = {
      brief: pickRandomUnique(pools.rawChaseRare, used, usedNames, fallback),
      slotLabel: 'Secret / Gold Chase Hit!',
      finish: 'hyper-rare',
      hitTier: 4,
      isReverseHolo: false,
      fallbackRarity: 'Secret Rare',
    }
  } else if (rareRoll < 0.26 && mainHits.length > 0) {
    mainRare = {
      brief: pickRandomUnique(mainHits, used, usedNames, fallback),
      slotLabel: 'Pokémon-EX / Ultra Rare!',
      finish: 'ultra-rare',
      hitTier: 3,
      isReverseHolo: false,
      fallbackRarity: 'Ultra Rare',
    }
  } else if (rareRoll < 0.48 && mainHolos.length > 0) {
    mainRare = {
      brief: pickRandomUnique(mainHolos, used, usedNames, fallback),
      slotLabel: 'Holo Rare',
      finish: 'holo',
      hitTier: 2,
      isReverseHolo: false,
      fallbackRarity: 'Holo Rare',
    }
  } else {
    mainRare = {
      brief: pickRandomUnique(mainRares.length > 0 ? mainRares : pools.rare, used, usedNames, fallback),
      slotLabel: 'Rare',
      finish: 'normal',
      hitTier: 1,
      isReverseHolo: false,
      fallbackRarity: 'Rare',
    }
  }

  const commons: SlotPlan[] = Array.from({ length: 5 }, (_, i) => ({
    brief: pickRandomUnique(mainCommons.length > 0 ? mainCommons : pools.common, used, usedNames, fallback),
    slotLabel: `Common #${i + 1}`,
    finish: 'normal',
    hitTier: 0,
    isReverseHolo: false,
    fallbackRarity: 'Common',
  }))
  const uncommons: SlotPlan[] = Array.from({ length: 2 }, (_, i) => ({
    brief: pickRandomUnique(mainUncommons.length > 0 ? mainUncommons : pools.uncommon, used, usedNames, fallback),
    slotLabel: `Uncommon #${i + 1}`,
    finish: 'normal',
    hitTier: 0,
    isReverseHolo: false,
    fallbackRarity: 'Uncommon',
  }))

  // 3-from-back reveals: [uncommon1, uncommon2, common1, common2, common3, common4, common5, rc1, rc2, mainRare]
  return {
    rawSlots: [commons[1], commons[2], commons[3], commons[4], rcSlot1, rcSlot2, mainRare, ...uncommons, commons[0]],
    trickMoveCount: 3,
  }
}

/** 6. Wizards of the Coast Vintage (Base, Jungle, Fossil, Base 2, Rocket, Gym, Neo): 11 Cards, NO Reverse Holo, 1-in-3 Holo */
function buildWotcVintage11Slots(pools: ScopedSetPools, setId: string): BuiltPackSlots {
  const used = new Set<string>()
  const usedNames = new Set<string>()
  const fallback = makeFallbackArrays(pools)

  const shiningCards = pools.allInSet.filter((c) => /^Shining\s/i.test(c.name))
  const rareRoll = Math.random()
  let rareSlot: SlotPlan
  if ((setId === 'neo3' || setId === 'neo4') && rareRoll < 0.032 && shiningCards.length > 0) {
    rareSlot = {
      brief: pickRandomUnique(shiningCards, used, usedNames, fallback),
      slotLabel: 'SHINING POKÉMON SECRET RARE!',
      finish: 'hyper-rare',
      hitTier: 4,
      isReverseHolo: false,
      fallbackRarity: 'Secret Rare',
      overrideDisplayRarity: 'Shining Secret Rare',
    }
  } else if (rareRoll < 0.333 && pools.rawHoloRare.length > 0) {
    rareSlot = {
      brief: pickRandomUnique(pools.rawHoloRare, used, usedNames, fallback),
      slotLabel: 'Vintage Holo Rare!',
      finish: 'holo',
      hitTier: 3,
      isReverseHolo: false,
      fallbackRarity: 'Holo Rare',
    }
  } else {
    rareSlot = {
      brief: pickRandomUnique(pools.rawRare.length > 0 ? pools.rawRare : pools.rare, used, usedNames, fallback),
      slotLabel: 'Vintage Non-Holo Rare',
      finish: 'normal',
      hitTier: 1,
      isReverseHolo: false,
      fallbackRarity: 'Rare',
    }
  }

  const uncommons: SlotPlan[] = Array.from({ length: 3 }, (_, i) => ({
    brief: pickRandomUnique(pools.uncommon, used, usedNames, fallback),
    slotLabel: `Uncommon #${i + 1}`,
    finish: 'normal',
    hitTier: 0,
    isReverseHolo: false,
    fallbackRarity: 'Uncommon',
  }))

  const commons: SlotPlan[] = Array.from({ length: 6 }, (_, i) => ({
    brief: pickRandomUnique(pools.common, used, usedNames, fallback),
    slotLabel: `Common #${i + 1}`,
    finish: 'normal',
    hitTier: 0,
    isReverseHolo: false,
    fallbackRarity: 'Common',
  }))

  const energy: SlotPlan = {
    brief: pickRandomUnique(pools.basicEnergy, used, usedNames),
    slotLabel: 'Basic Energy',
    finish: 'normal',
    hitTier: 0,
    isReverseHolo: false,
    fallbackRarity: 'Basic Energy',
  }

  // 3-from-back reveals: [energy, uncommon1, uncommon2, uncommon3, common1..6, rareSlot] -> wait: move 4? No, keep 3-Back: [energy, u1, u2] moved, or put energy first!
  // Let's put [u1, u2, u3] at back with energy so 4-from-back or 3-from-back puts Energy first and Rare LAST!
  // With trickMoveCount = 3: moved = [energy, u1, u2], remaining = [u3, c1..6, rareSlot] -> Energy is #1, Rare is #11!
  return {
    rawSlots: [uncommons[2], ...commons, rareSlot, energy, uncommons[0], uncommons[1]],
    trickMoveCount: 3,
  }
}

/** 7. Legendary Collection (lc): 11 Cards with 100% Guaranteed Firework Reverse Holo */
function buildLcFirework11Slots(pools: ScopedSetPools): BuiltPackSlots {
  const used = new Set<string>()
  const usedNames = new Set<string>()
  const fallback = makeFallbackArrays(pools)

  const rareSlot: SlotPlan =
    Math.random() < 0.333 && pools.rawHoloRare.length > 0
      ? {
          brief: pickRandomUnique(pools.rawHoloRare, used, usedNames, fallback),
          slotLabel: 'Vintage Holo Rare!',
          finish: 'holo',
          hitTier: 3,
          isReverseHolo: false,
          fallbackRarity: 'Holo Rare',
        }
      : {
          brief: pickRandomUnique(pools.rawRare.length > 0 ? pools.rawRare : pools.rare, used, usedNames, fallback),
          slotLabel: 'Non-Holo Rare',
          finish: 'normal',
          hitTier: 1,
          isReverseHolo: false,
          fallbackRarity: 'Rare',
        }

  const fireworkReverse: SlotPlan = {
    brief: pickRandomUnique(pools.allInSet, used, usedNames, fallback),
    slotLabel: 'Firework Reverse Holo!',
    finish: 'reverse-holo',
    hitTier: 2,
    isReverseHolo: true,
    fallbackRarity: 'Firework Reverse Holo',
    overrideDisplayRarity: 'Firework Reverse Holo',
  }

  const uncommons: SlotPlan[] = Array.from({ length: 3 }, (_, i) => ({
    brief: pickRandomUnique(pools.uncommon, used, usedNames, fallback),
    slotLabel: `Uncommon #${i + 1}`,
    finish: 'normal',
    hitTier: 0,
    isReverseHolo: false,
    fallbackRarity: 'Uncommon',
  }))
  const commons: SlotPlan[] = Array.from({ length: 5 }, (_, i) => ({
    brief: pickRandomUnique(pools.common, used, usedNames, fallback),
    slotLabel: `Common #${i + 1}`,
    finish: 'normal',
    hitTier: 0,
    isReverseHolo: false,
    fallbackRarity: 'Common',
  }))
  const energy: SlotPlan = {
    brief: pickRandomUnique(pools.basicEnergy, used, usedNames),
    slotLabel: 'Basic Energy',
    finish: 'normal',
    hitTier: 0,
    isReverseHolo: false,
    fallbackRarity: 'Basic Energy',
  }

  return {
    rawSlots: [uncommons[2], ...commons, fireworkReverse, rareSlot, energy, uncommons[0], uncommons[1]],
    trickMoveCount: 3,
  }
}

/** 8. e-Card & EX Series (2002–2007): Authentic 9-Card Booster Pack (0 Energy, 2-Back) */
function buildExEcard9Slots(pools: ScopedSetPools, seriesId: string): BuiltPackSlots {
  const used = new Set<string>()
  const usedNames = new Set<string>()
  const fallback = makeFallbackArrays(pools)
  const isEcard = seriesId === 'ecard'

  const goldStarOrSecret = [
    ...pools.rawChaseRare,
    ...pools.allInSet.filter((c) => /☆|star/i.test(c.name)),
  ]
  const exOrUltra = [
    ...pools.rawUltraRare,
    ...pools.allInSet.filter((c) => /\bex\b/i.test(c.name) && !pools.common.some((x) => x.id === c.id)),
  ]

  const rareRoll = Math.random()
  let rareSlot: SlotPlan
  if (rareRoll < (isEcard ? 0.06 : 0.032) && goldStarOrSecret.length > 0) {
    rareSlot = {
      brief: pickRandomUnique(goldStarOrSecret, used, usedNames, fallback),
      slotLabel: isEcard ? 'Crystal Secret Rare!' : 'GOLD STAR ☆ / SECRET RARE!',
      finish: 'hyper-rare',
      hitTier: 4,
      isReverseHolo: false,
      fallbackRarity: 'Secret Rare',
    }
  } else if (!isEcard && rareRoll < 0.20 && exOrUltra.length > 0) {
    rareSlot = {
      brief: pickRandomUnique(exOrUltra, used, usedNames, fallback),
      slotLabel: 'Silver-Border Pokémon-ex!',
      finish: 'ultra-rare',
      hitTier: 3,
      isReverseHolo: false,
      fallbackRarity: 'Ultra Rare',
    }
  } else if (rareRoll < 0.44 && pools.rawHoloRare.length > 0) {
    rareSlot = {
      brief: pickRandomUnique(pools.rawHoloRare, used, usedNames, fallback),
      slotLabel: 'Holo Rare',
      finish: 'holo',
      hitTier: 2,
      isReverseHolo: false,
      fallbackRarity: 'Holo Rare',
    }
  } else {
    rareSlot = {
      brief: pickRandomUnique(pools.rawRare.length > 0 ? pools.rawRare : pools.rare, used, usedNames, fallback),
      slotLabel: 'Non-Holo Rare',
      finish: 'normal',
      hitTier: 1,
      isReverseHolo: false,
      fallbackRarity: 'Rare',
    }
  }

  const reverseSlot: SlotPlan = {
    brief: pickRandomUnique(pickReversePool(pools), used, usedNames, fallback),
    slotLabel: isEcard ? 'e-Card Reverse Holo' : 'Stamped EX Reverse Holo',
    finish: 'reverse-holo',
    hitTier: 1,
    isReverseHolo: true,
    fallbackRarity: 'Reverse Holo',
    overrideDisplayRarity: isEcard ? 'e-Card Reverse Holo' : 'Stamped EX Reverse Holo',
  }

  const uncommons: SlotPlan[] = Array.from({ length: 2 }, (_, i) => ({
    brief: pickRandomUnique(pools.uncommon, used, usedNames, fallback),
    slotLabel: `Uncommon #${i + 1}`,
    finish: 'normal',
    hitTier: 0,
    isReverseHolo: false,
    fallbackRarity: 'Uncommon',
  }))
  const commons: SlotPlan[] = Array.from({ length: 5 }, (_, i) => ({
    brief: pickRandomUnique(pools.common, used, usedNames, fallback),
    slotLabel: `Common #${i + 1}`,
    finish: 'normal',
    hitTier: 0,
    isReverseHolo: false,
    fallbackRarity: 'Common',
  }))

  // 2-from-back reveals: [u1, u2, c1..5, reverseSlot, rareSlot] (9 cards total!)
  return {
    rawSlots: [...commons, reverseSlot, rareSlot, ...uncommons],
    trickMoveCount: 2,
  }
}

/** 9. DP, Platinum, HGSS, Call of Legends, BW, XY (2007–2016): Authentic 10-Card Pack (0 Energy, 3-Back) */
function buildClassic10Slots(pools: ScopedSetPools, setId: string): BuiltPackSlots {
  const used = new Set<string>()
  const usedNames = new Set<string>()
  const fallback = makeFallbackArrays(pools)

  const slCards = setId === 'col1' ? pools.allInSet.filter((c) => /^SL/i.test(c.localId)) : []
  const breakCards = ['xy8', 'xy9', 'xy10', 'xy11'].includes(setId)
    ? pools.allInSet.filter((c) => /\bBREAK\b/.test(c.name))
    : []

  // Reverse Holo slot (with authentic SL1-SL11 / BREAK / Shiny bonus chance)
  const revRoll = Math.random()
  let reverseSlot: SlotPlan
  if (setId === 'col1' && revRoll < 0.09 && slCards.length > 0) {
    reverseSlot = {
      brief: pickRandomUnique(slCards, used, usedNames, fallback),
      slotLabel: 'SHINY LEGENDARY (SL) HIT!',
      finish: 'hyper-rare',
      hitTier: 4,
      isReverseHolo: false,
      fallbackRarity: 'Shiny Legendary',
      overrideDisplayRarity: 'Shiny Legendary (SL)',
    }
  } else if (breakCards.length > 0 && revRoll < 0.08) {
    reverseSlot = {
      brief: pickRandomUnique(breakCards, used, usedNames, fallback),
      slotLabel: 'Gold Pokémon BREAK Hit!',
      finish: 'ultra-rare',
      hitTier: 3,
      isReverseHolo: false,
      fallbackRarity: 'Holo Rare BREAK',
      overrideDisplayRarity: 'Gold Pokémon BREAK',
    }
  } else {
    reverseSlot = {
      brief: pickRandomUnique(pickReversePool(pools), used, usedNames, fallback),
      slotLabel: 'Reverse Holo',
      finish: 'reverse-holo',
      hitTier: 1,
      isReverseHolo: true,
      fallbackRarity: 'Reverse Holo',
    }
  }

  // Rare slot: authentic ~60% Non-Holo Rare, ~21% Holo Rare, ~15% Ultra/EX/Prime/LV.X, ~4% Secret/LEGEND
  const rareRoll = Math.random()
  let rareSlot: SlotPlan
  if (rareRoll < 0.04 && pools.rawChaseRare.length > 0) {
    rareSlot = {
      brief: pickRandomUnique(pools.rawChaseRare, used, usedNames, fallback),
      slotLabel: 'Secret / Chase Hit!',
      finish: 'hyper-rare',
      hitTier: 4,
      isReverseHolo: false,
      fallbackRarity: 'Secret Rare',
    }
  } else if (rareRoll < 0.19 && (pools.rawUltraRare.length > 0 || pools.rawDoubleRare.length > 0)) {
    const urPool = pools.rawUltraRare.length > 0 ? pools.rawUltraRare : pools.rawDoubleRare
    rareSlot = {
      brief: pickRandomUnique(urPool, used, usedNames, fallback),
      slotLabel: 'Ultra Rare / EX / Prime / LV.X!',
      finish: 'ultra-rare',
      hitTier: 3,
      isReverseHolo: false,
      fallbackRarity: 'Ultra Rare',
    }
  } else if (rareRoll < 0.40 && pools.rawHoloRare.length > 0) {
    rareSlot = {
      brief: pickRandomUnique(pools.rawHoloRare, used, usedNames, fallback),
      slotLabel: 'Holo Rare',
      finish: 'holo',
      hitTier: 2,
      isReverseHolo: false,
      fallbackRarity: 'Holo Rare',
    }
  } else {
    rareSlot = {
      brief: pickRandomUnique(pools.rawRare.length > 0 ? pools.rawRare : pools.rare, used, usedNames, fallback),
      slotLabel: 'Non-Holo Rare',
      finish: 'normal',
      hitTier: 1,
      isReverseHolo: false,
      fallbackRarity: 'Rare',
    }
  }

  const uncommons: SlotPlan[] = Array.from({ length: 3 }, (_, i) => ({
    brief: pickRandomUnique(pools.uncommon, used, usedNames, fallback),
    slotLabel: `Uncommon #${i + 1}`,
    finish: 'normal',
    hitTier: 0,
    isReverseHolo: false,
    fallbackRarity: 'Uncommon',
  }))
  const commons: SlotPlan[] = Array.from({ length: 5 }, (_, i) => ({
    brief: pickRandomUnique(pools.common, used, usedNames, fallback),
    slotLabel: `Common #${i + 1}`,
    finish: 'normal',
    hitTier: 0,
    isReverseHolo: false,
    fallbackRarity: 'Common',
  }))

  // 3-from-back reveals: [u1, u2, u3, c1..5, reverseSlot, rareSlot] (10 cards total!)
  return {
    rawSlots: [...commons, reverseSlot, rareSlot, ...uncommons],
    trickMoveCount: 3,
  }
}

/** 10. SM / SwSh Special Holiday Sets (sm115, swsh3.5, swsh4.5, swsh10.5, swsh12.5): 11 Cards, 100% Guaranteed Holo+, Elevated Subset Rates */
function buildSmSwshHoliday11Slots(pools: ScopedSetPools, setId: string): BuiltPackSlots {
  const used = new Set<string>()
  const usedNames = new Set<string>()
  const fallback = makeFallbackArrays(pools)

  const revRoll = Math.random()
  let reverseSlot: SlotPlan
  if (setId === 'sm115' && revRoll < 0.26 && pools.bonusSubsetCards.length > 0) {
    reverseSlot = {
      brief: pickRandomUnique(pools.bonusSubsetCards, used, usedNames, fallback),
      slotLabel: 'Shiny Vault Hit!',
      finish: 'ultra-rare',
      hitTier: 3,
      isReverseHolo: false,
      fallbackRarity: 'Shiny Vault',
      overrideDisplayRarity: 'Hidden Fates Shiny Vault',
    }
  } else if (setId === 'swsh12.5' && revRoll < 0.36) {
    const ggPool =
      pools.bonusSubsetCards.length > 0
        ? pools.bonusSubsetCards
        : [...pools.rawIllustrationRare, ...pools.rawSpecialBonus, ...pools.rawUltraRare]
    reverseSlot =
      ggPool.length > 0
        ? {
            brief: pickRandomUnique(ggPool, used, usedNames, fallback),
            slotLabel: 'Galarian Gallery Hit!',
            finish: 'illustration-rare',
            hitTier: 3,
            isReverseHolo: false,
            fallbackRarity: 'Galarian Gallery',
          }
        : {
            brief: pickRandomUnique(pickReversePool(pools), used, usedNames, fallback),
            slotLabel: 'Reverse Holo',
            finish: 'reverse-holo',
            hitTier: 1,
            isReverseHolo: true,
            fallbackRarity: 'Reverse Holo',
          }
  } else if (setId === 'swsh4.5' && revRoll < 0.26 && (pools.bonusSubsetCards.length > 0 || pools.rawSpecialBonus.length > 0)) {
    const svPool = pools.bonusSubsetCards.length > 0 ? pools.bonusSubsetCards : pools.rawSpecialBonus
    reverseSlot = {
      brief: pickRandomUnique(svPool, used, usedNames, fallback),
      slotLabel: 'Shiny Vault Hit!',
      finish: 'double-rare',
      hitTier: 3,
      isReverseHolo: false,
      fallbackRarity: 'Shiny rare',
    }
  } else if (setId === 'swsh10.5' && revRoll < 0.10 && pools.rawSpecialBonus.length > 0) {
    reverseSlot = {
      brief: pickRandomUnique(pools.rawSpecialBonus, used, usedNames, fallback),
      slotLabel: 'Radiant Rare Hit!',
      finish: 'double-rare',
      hitTier: 3,
      isReverseHolo: false,
      fallbackRarity: 'Radiant Rare',
    }
  } else {
    reverseSlot = {
      brief: pickRandomUnique(pickReversePool(pools), used, usedNames, fallback),
      slotLabel: 'Reverse Holo',
      finish: 'reverse-holo',
      hitTier: 1,
      isReverseHolo: true,
      fallbackRarity: 'Reverse Holo',
    }
  }

  // Card 11: 100% Guaranteed Holo Rare+
  const rareRoll = Math.random()
  let rareHit: SlotPlan
  if (rareRoll < 0.045 && pools.rawChaseRare.length > 0) {
    rareHit = {
      brief: pickRandomUnique(pools.rawChaseRare, used, usedNames, fallback),
      slotLabel: 'Secret / Chase Hit!',
      finish: 'hyper-rare',
      hitTier: 4,
      isReverseHolo: false,
      fallbackRarity: 'Secret Rare',
    }
  } else if (rareRoll < 0.14 && pools.rawUltraRare.length > 0) {
    rareHit = {
      brief: pickRandomUnique(pools.rawUltraRare, used, usedNames, fallback),
      slotLabel: 'Ultra Rare Hit!',
      finish: 'ultra-rare',
      hitTier: 3,
      isReverseHolo: false,
      fallbackRarity: 'Ultra Rare',
    }
  } else if (rareRoll < 0.34 && pools.rawDoubleRare.length > 0) {
    rareHit = {
      brief: pickRandomUnique(pools.rawDoubleRare, used, usedNames, fallback),
      slotLabel: 'V / VMAX / VSTAR / GX Hit!',
      finish: 'double-rare',
      hitTier: 2,
      isReverseHolo: false,
      fallbackRarity: 'Holo Rare V',
    }
  } else {
    rareHit = {
      brief: pickRandomUnique(pools.holoRare, used, usedNames, fallback),
      slotLabel: 'Guaranteed Holo Rare',
      finish: 'holo',
      hitTier: 2,
      isReverseHolo: false,
      fallbackRarity: 'Holo Rare',
    }
  }

  const commons: SlotPlan[] = Array.from({ length: 5 }, (_, i) => ({
    brief: pickRandomUnique(pools.common, used, usedNames, fallback),
    slotLabel: `Common #${i + 1}`,
    finish: 'normal',
    hitTier: 0,
    isReverseHolo: false,
    fallbackRarity: 'Common',
  }))
  const uncommons: SlotPlan[] = Array.from({ length: 3 }, (_, i) => ({
    brief: pickRandomUnique(pools.uncommon, used, usedNames, fallback),
    slotLabel: `Uncommon #${i + 1}`,
    finish: 'normal',
    hitTier: 0,
    isReverseHolo: false,
    fallbackRarity: 'Uncommon',
  }))
  const energy: SlotPlan = {
    brief: pickRandomUnique(pools.basicEnergy, used, usedNames),
    slotLabel: 'Basic Energy',
    finish: 'normal',
    hitTier: 0,
    isReverseHolo: false,
    fallbackRarity: 'Basic Energy',
  }

  return { rawSlots: [...commons, reverseSlot, rareHit, energy, ...uncommons], trickMoveCount: 4 }
}

/** 11. SM / SwSh Standard Sets (11 Cards, 4-Back, Authentic Non-Holo Rare ~56% / Holo ~20% / Hit ~24%) */
function buildSmSwshStandard11Slots(pools: ScopedSetPools, setId: string): BuiltPackSlots {
  const used = new Set<string>()
  const usedNames = new Set<string>()
  const fallback = makeFallbackArrays(pools)

  const revRoll = Math.random()
  let reverseSlot: SlotPlan
  const tgOrGalleryPool = pools.bonusSubsetCards.length > 0 ? pools.bonusSubsetCards : pools.rawIllustrationRare
  if (isTrainerGallerySet(setId) && revRoll < 0.135 && tgOrGalleryPool.length > 0) {
    reverseSlot = {
      brief: pickRandomUnique(tgOrGalleryPool, used, usedNames, fallback),
      slotLabel: 'Trainer Gallery Hit!',
      finish: 'illustration-rare',
      hitTier: 3,
      isReverseHolo: false,
      fallbackRarity: 'Trainer Gallery',
    }
  } else if (setId === 'swsh4' && revRoll < 0.08 && pools.rawSpecialBonus.length > 0) {
    reverseSlot = {
      brief: pickRandomUnique(pools.rawSpecialBonus, used, usedNames, fallback),
      slotLabel: 'Amazing Rare Hit!',
      finish: 'double-rare',
      hitTier: 3,
      isReverseHolo: false,
      fallbackRarity: 'Amazing Rare',
    }
  } else if (pools.rawSpecialBonus.length > 0 && revRoll < 0.065) {
    reverseSlot = {
      brief: pickRandomUnique(pools.rawSpecialBonus, used, usedNames, fallback),
      slotLabel: 'Radiant / Bonus Hit!',
      finish: 'double-rare',
      hitTier: 2,
      isReverseHolo: false,
      fallbackRarity: 'Radiant Rare',
    }
  } else {
    reverseSlot = {
      brief: pickRandomUnique(pickReversePool(pools), used, usedNames, fallback),
      slotLabel: 'Reverse Holo',
      finish: 'reverse-holo',
      hitTier: 1,
      isReverseHolo: true,
      fallbackRarity: 'Reverse Holo',
    }
  }

  // Authentic SM / SwSh Rare Slot (~56% Non-Holo Rare, ~20% Holo Rare, ~15% V/GX, ~6% Ultra, ~3% Secret)
  const rareRoll = Math.random()
  let rareHit: SlotPlan
  if (rareRoll < 0.032 && pools.rawChaseRare.length > 0) {
    rareHit = {
      brief: pickRandomUnique(pools.rawChaseRare, used, usedNames, fallback),
      slotLabel: 'Secret / Alt Chase Hit!',
      finish: 'hyper-rare',
      hitTier: 4,
      isReverseHolo: false,
      fallbackRarity: 'Secret Rare',
    }
  } else if (rareRoll < 0.095 && pools.rawUltraRare.length > 0) {
    rareHit = {
      brief: pickRandomUnique(pools.rawUltraRare, used, usedNames, fallback),
      slotLabel: 'Full Art / Ultra Rare!',
      finish: 'ultra-rare',
      hitTier: 3,
      isReverseHolo: false,
      fallbackRarity: 'Ultra Rare',
    }
  } else if (rareRoll < 0.24 && pools.rawDoubleRare.length > 0) {
    rareHit = {
      brief: pickRandomUnique(pools.rawDoubleRare, used, usedNames, fallback),
      slotLabel: 'V / VMAX / VSTAR / GX Hit!',
      finish: 'double-rare',
      hitTier: 2,
      isReverseHolo: false,
      fallbackRarity: 'Holo Rare V',
    }
  } else if (rareRoll < 0.44 && pools.rawHoloRare.length > 0) {
    rareHit = {
      brief: pickRandomUnique(pools.rawHoloRare, used, usedNames, fallback),
      slotLabel: 'Holo Rare',
      finish: 'holo',
      hitTier: 2,
      isReverseHolo: false,
      fallbackRarity: 'Holo Rare',
    }
  } else {
    rareHit = {
      brief: pickRandomUnique(pools.rawRare.length > 0 ? pools.rawRare : pools.rare, used, usedNames, fallback),
      slotLabel: 'Non-Holo Rare',
      finish: 'normal',
      hitTier: 1,
      isReverseHolo: false,
      fallbackRarity: 'Rare',
    }
  }

  const commons: SlotPlan[] = Array.from({ length: 5 }, (_, i) => ({
    brief: pickRandomUnique(pools.common, used, usedNames, fallback),
    slotLabel: `Common #${i + 1}`,
    finish: 'normal',
    hitTier: 0,
    isReverseHolo: false,
    fallbackRarity: 'Common',
  }))
  const uncommons: SlotPlan[] = Array.from({ length: 3 }, (_, i) => ({
    brief: pickRandomUnique(pools.uncommon, used, usedNames, fallback),
    slotLabel: `Uncommon #${i + 1}`,
    finish: 'normal',
    hitTier: 0,
    isReverseHolo: false,
    fallbackRarity: 'Uncommon',
  }))
  const energy: SlotPlan = {
    brief: pickRandomUnique(pools.basicEnergy, used, usedNames),
    slotLabel: 'Basic Energy',
    finish: 'normal',
    hitTier: 0,
    isReverseHolo: false,
    fallbackRarity: 'Basic Energy',
  }

  return { rawSlots: [...commons, reverseSlot, rareHit, energy, ...uncommons], trickMoveCount: 4 }
}

/** 12. Scarlet & Violet & Mega Evolution (11 Cards, 1-Back, Guaranteed Holo Rare+ + Special Set Mechanics) */
function buildSvMegaModern11Slots(pools: ScopedSetPools, setId: string): BuiltPackSlots {
  const used = new Set<string>()
  const usedNames = new Set<string>()
  const fallback = makeFallbackArrays(pools)
  const cardById = new Map(pools.allInSet.map((c) => [c.id, c]))

  const energy: SlotPlan = {
    brief: pickRandomUnique(pools.basicEnergy, used, usedNames),
    slotLabel: 'Basic Energy',
    finish: 'normal',
    hitTier: 0,
    isReverseHolo: false,
    fallbackRarity: 'Basic Energy',
  }

  // SPECIAL EVENT #1: Prismatic Evolutions (sv08.5) — 9-Eeveelution God Pack (~0.08%)!
  if (setId === 'sv08.5' && Math.random() < 0.0008) {
    const eeveeSirIds = [
      'sv08.5-167', // Eevee ex
      'sv08.5-144', // Leafeon ex
      'sv08.5-146', // Flareon ex
      'sv08.5-149', // Vaporeon ex
      'sv08.5-150', // Glaceon ex
      'sv08.5-153', // Jolteon ex
      'sv08.5-155', // Espeon ex
      'sv08.5-156', // Sylveon ex
      'sv08.5-161', // Umbreon ex
    ]
    const eeveeCards = eeveeSirIds.map((id) => cardById.get(id)).filter((c): c is BriefCard => Boolean(c))
    if (eeveeCards.length === 9) {
      for (const c of eeveeCards) {
        used.add(c.id)
        usedNames.add(normalizeCardName(c.name))
      }
      const mbSlot: SlotPlan = {
        brief: pickRandomUnique(pickReversePool(pools), used, usedNames, fallback),
        slotLabel: 'Master Ball Reverse Holo!',
        finish: 'ultra-rare',
        hitTier: 3,
        isReverseHolo: true,
        fallbackRarity: 'Master Ball Holo',
        overrideDisplayRarity: 'Master Ball Reverse Holo',
      }
      const godSlots: SlotPlan[] = eeveeCards.map((c, idx) => ({
        brief: c,
        slotLabel: `GOD PACK SIR #${idx + 1}!`,
        finish: 'special-illustration-rare',
        hitTier: 4,
        isReverseHolo: false,
        fallbackRarity: 'Special illustration rare',
      }))
      return {
        rawSlots: [mbSlot, ...godSlots, energy],
        trickMoveCount: 1,
        specialEventLabel: 'EEVEELUTION GOD PACK! (9 SIRs)',
      }
    }
  }

  // SPECIAL EVENT #2: Prismatic Evolutions (sv08.5) — Demi-God Pack (~0.4%: 3 SIRs in final 3 slots!)
  if (setId === 'sv08.5' && Math.random() < 0.004 && pools.rawChaseRare.length >= 3) {
    const sirSlots: SlotPlan[] = Array.from({ length: 3 }, (_, i) => ({
      brief: pickRandomUnique(pools.rawChaseRare, used, usedNames, fallback),
      slotLabel: `DEMI-GOD PACK SIR #${i + 1}!`,
      finish: 'special-illustration-rare',
      hitTier: 4,
      isReverseHolo: false,
      fallbackRarity: 'Special illustration rare',
    }))
    const commons: SlotPlan[] = Array.from({ length: 4 }, (_, i) => ({
      brief: pickRandomUnique(pools.common, used, usedNames, fallback),
      slotLabel: `Common #${i + 1}`,
      finish: 'normal',
      hitTier: 0,
      isReverseHolo: false,
      fallbackRarity: 'Common',
    }))
    const uncommons: SlotPlan[] = Array.from({ length: 3 }, (_, i) => ({
      brief: pickRandomUnique(pools.uncommon, used, usedNames, fallback),
      slotLabel: `Uncommon #${i + 1}`,
      finish: 'normal',
      hitTier: 0,
      isReverseHolo: false,
      fallbackRarity: 'Uncommon',
    }))
    return {
      rawSlots: [...commons, ...uncommons, ...sirSlots, energy],
      trickMoveCount: 1,
      specialEventLabel: 'PRISMATIC DEMI-GOD PACK! (3 SIRs)',
    }
  }

  // SPECIAL EVENT #3: Scarlet & Violet 151 (sv03.5) — Kanto Starter Demi-God Pack (~0.25%)!
  if (setId === 'sv03.5' && Math.random() < 0.0025) {
    const starterLines = [
      { label: 'KANTO BULBASAUR DEMI-GOD PACK!', ids: ['sv03.5-166', 'sv03.5-167', 'sv03.5-198'] },
      { label: 'KANTO CHARMANDER DEMI-GOD PACK!', ids: ['sv03.5-168', 'sv03.5-169', 'sv03.5-199'] },
      { label: 'KANTO SQUIRTLE DEMI-GOD PACK!', ids: ['sv03.5-170', 'sv03.5-171', 'sv03.5-200'] },
    ]
    const chosen = starterLines[Math.floor(Math.random() * starterLines.length)]
    const lineCards = chosen.ids.map((id) => cardById.get(id)).filter((c): c is BriefCard => Boolean(c))
    if (lineCards.length === 3) {
      for (const c of lineCards) {
        used.add(c.id)
        usedNames.add(normalizeCardName(c.name))
      }
      const lineSlots: SlotPlan[] = [
        {
          brief: lineCards[0],
          slotLabel: 'Demi-God Starter IR #1!',
          finish: 'illustration-rare',
          hitTier: 3,
          isReverseHolo: false,
          fallbackRarity: 'Illustration rare',
        },
        {
          brief: lineCards[1],
          slotLabel: 'Demi-God Starter IR #2!',
          finish: 'illustration-rare',
          hitTier: 3,
          isReverseHolo: false,
          fallbackRarity: 'Illustration rare',
        },
        {
          brief: lineCards[2],
          slotLabel: 'Demi-God Final Evo SIR!',
          finish: 'special-illustration-rare',
          hitTier: 4,
          isReverseHolo: false,
          fallbackRarity: 'Special illustration rare',
        },
      ]
      const commons: SlotPlan[] = Array.from({ length: 4 }, (_, i) => ({
        brief: pickRandomUnique(pools.common, used, usedNames, fallback),
        slotLabel: `Common #${i + 1}`,
        finish: 'normal',
        hitTier: 0,
        isReverseHolo: false,
        fallbackRarity: 'Common',
      }))
      const uncommons: SlotPlan[] = Array.from({ length: 3 }, (_, i) => ({
        brief: pickRandomUnique(pools.uncommon, used, usedNames, fallback),
        slotLabel: `Uncommon #${i + 1}`,
        finish: 'normal',
        hitTier: 0,
        isReverseHolo: false,
        fallbackRarity: 'Uncommon',
      }))
      return {
        rawSlots: [...commons, ...uncommons, ...lineSlots, energy],
        trickMoveCount: 1,
        specialEventLabel: chosen.label,
      }
    }
  }

  // Standard & Special S&V / Mega Evolution 11-card slots
  const isPaldeanFates = setId === 'sv04.5'
  const isPrismatic = setId === 'sv08.5'
  const isBlackWhiteSpecial = setId === 'sv10.5b' || setId === 'sv10.5w'
  const bwrIds = new Set(['sv10.5b-171', 'sv10.5b-172', 'sv10.5w-172', 'sv10.5w-173'])
  const bwrCards = isBlackWhiteSpecial ? pools.allInSet.filter((c) => bwrIds.has(c.id)) : []

  // Reverse Holo Slot #1
  const rev1Roll = Math.random()
  let reverse1: SlotPlan
  if (isPaldeanFates && rev1Roll < 0.26 && pools.rawSpecialBonus.length > 0) {
    reverse1 = {
      brief: pickRandomUnique(pools.rawSpecialBonus, used, usedNames, fallback),
      slotLabel: 'Paldean Fates Baby Shiny!',
      finish: 'double-rare',
      hitTier: 3,
      isReverseHolo: false,
      fallbackRarity: 'Shiny rare',
    }
  } else if ((isPrismatic || isBlackWhiteSpecial) && rev1Roll < 0.05) {
    reverse1 = {
      brief: pickRandomUnique(pickReversePool(pools), used, usedNames, fallback),
      slotLabel: 'Master Ball Reverse Holo!',
      finish: 'ultra-rare',
      hitTier: 3,
      isReverseHolo: true,
      fallbackRarity: 'Master Ball Holo',
      overrideDisplayRarity: 'Master Ball Reverse Holo',
    }
  } else if ((isPrismatic || isBlackWhiteSpecial) && rev1Roll < 0.36) {
    reverse1 = {
      brief: pickRandomUnique(pickReversePool(pools), used, usedNames, fallback),
      slotLabel: 'Poké Ball Reverse Holo',
      finish: 'holo',
      hitTier: 2,
      isReverseHolo: true,
      fallbackRarity: 'Poké Ball Holo',
      overrideDisplayRarity: 'Poké Ball Reverse Holo',
    }
  } else if (rev1Roll < 0.055 && pools.rawSpecialBonus.length > 0) {
    reverse1 = {
      brief: pickRandomUnique(pools.rawSpecialBonus, used, usedNames, fallback),
      slotLabel: 'ACE SPEC / Bonus Hit!',
      finish: 'ultra-rare',
      hitTier: 3,
      isReverseHolo: false,
      fallbackRarity: 'ACE SPEC Rare',
    }
  } else {
    reverse1 = {
      brief: pickRandomUnique(pickReversePool(pools), used, usedNames, fallback),
      slotLabel: 'Reverse Holo #1',
      finish: 'reverse-holo',
      hitTier: 1,
      isReverseHolo: true,
      fallbackRarity: 'Reverse Holo',
    }
  }

  // Reverse Holo Slot #2 (IR / SIR / Hyper / BWR upgrade slot)
  const rev2Roll = Math.random()
  let reverse2: SlotPlan
  if (isBlackWhiteSpecial && rev2Roll < 0.006 && bwrCards.length > 0) {
    reverse2 = {
      brief: pickRandomUnique(bwrCards, used, usedNames, fallback),
      slotLabel: 'BLACK WHITE RARE (BWR) CHASE!',
      finish: 'hyper-rare',
      hitTier: 4,
      isReverseHolo: false,
      fallbackRarity: 'Black White Rare',
    }
  } else if (rev2Roll < (isPrismatic ? 0.033 : 0.042) && pools.rawChaseRare.length > 0) {
    reverse2 = {
      brief: pickRandomUnique(pools.rawChaseRare, used, usedNames, fallback),
      slotLabel: 'SIR / Hyper Chase Hit!',
      finish: 'special-illustration-rare',
      hitTier: 4,
      isReverseHolo: false,
      fallbackRarity: 'Special illustration rare',
    }
  } else if (rev2Roll < (isBlackWhiteSpecial ? 0.25 : 0.125) && pools.rawIllustrationRare.length > 0) {
    reverse2 = {
      brief: pickRandomUnique(pools.rawIllustrationRare, used, usedNames, fallback),
      slotLabel: 'Illustration Rare Hit!',
      finish: 'illustration-rare',
      hitTier: 3,
      isReverseHolo: false,
      fallbackRarity: 'Illustration rare',
    }
  } else {
    reverse2 = {
      brief: pickRandomUnique(pickReversePool(pools), used, usedNames, fallback),
      slotLabel: 'Reverse Holo #2',
      finish: 'reverse-holo',
      hitTier: 1,
      isReverseHolo: true,
      fallbackRarity: 'Reverse Holo',
    }
  }

  // Card 11: 100% Guaranteed Holo Rare+
  const rareRoll = Math.random()
  let rareHit: SlotPlan
  if (rareRoll < 0.025 && pools.rawChaseRare.length > 0) {
    rareHit = {
      brief: pickRandomUnique(pools.rawChaseRare, used, usedNames, fallback),
      slotLabel: 'Hyper / Chase Rare Hit!',
      finish: 'hyper-rare',
      hitTier: 4,
      isReverseHolo: false,
      fallbackRarity: 'Hyper rare',
    }
  } else if (rareRoll < 0.105 && pools.rawUltraRare.length > 0) {
    rareHit = {
      brief: pickRandomUnique(pools.rawUltraRare, used, usedNames, fallback),
      slotLabel: 'Ultra Rare Hit!',
      finish: 'ultra-rare',
      hitTier: 3,
      isReverseHolo: false,
      fallbackRarity: 'Ultra Rare',
    }
  } else if (rareRoll < 0.285 && pools.rawDoubleRare.length > 0) {
    rareHit = {
      brief: pickRandomUnique(pools.rawDoubleRare, used, usedNames, fallback),
      slotLabel: 'Double Rare ex Hit!',
      finish: 'double-rare',
      hitTier: 2,
      isReverseHolo: false,
      fallbackRarity: 'Double rare',
    }
  } else {
    rareHit = {
      brief: pickRandomUnique(pools.holoRare, used, usedNames, fallback),
      slotLabel: 'Guaranteed Holo Rare',
      finish: 'holo',
      hitTier: 2,
      isReverseHolo: false,
      fallbackRarity: 'Holo Rare',
      overrideDisplayRarity: 'Holo Rare',
    }
  }

  const commons: SlotPlan[] = Array.from({ length: 4 }, (_, i) => ({
    brief: pickRandomUnique(pools.common, used, usedNames, fallback),
    slotLabel: `Common #${i + 1}`,
    finish: 'normal',
    hitTier: 0,
    isReverseHolo: false,
    fallbackRarity: 'Common',
  }))
  const uncommons: SlotPlan[] = Array.from({ length: 3 }, (_, i) => ({
    brief: pickRandomUnique(pools.uncommon, used, usedNames, fallback),
    slotLabel: `Uncommon #${i + 1}`,
    finish: 'normal',
    hitTier: 0,
    isReverseHolo: false,
    fallbackRarity: 'Uncommon',
  }))

  return {
    rawSlots: [...commons, ...uncommons, reverse1, reverse2, rareHit, energy],
    trickMoveCount: 1,
  }
}

interface PromoManifestEntry {
  id: string
  localId: string
  name: string
  rarity?: string
  isHoloCandidate?: boolean
  imageUrl: string
  marketPriceUsd: number | null
}

async function fetchPromoManifestCards(setId: string, setName: string): Promise<BriefCard[]> {
  const cached = promoManifestCache.get(setId)
  if (cached) return cached
  const res = await fetch(`/assets-cache/promos/${encodeURIComponent(setId)}/manifest.json`)
  if (!res.ok) {
    throw new Error(`Could not load promo pack catalog for ${setName} (${setId})`)
  }
  const entries = (await res.json()) as PromoManifestEntry[]
  const cards: BriefCard[] = entries.map((e) => ({
    id: e.id,
    localId: e.localId,
    name: e.name,
    directImageUrl: e.imageUrl,
    fallbackMarketPriceUsd: e.marketPriceUsd,
    fallbackSetName: setName,
    fallbackSetId: setId,
    isHoloCandidate: e.isHoloCandidate,
  }))
  promoManifestCache.set(setId, cards)
  return cards
}

/** Promo #1: First Partner Illustration Collection (2026) — 3-Card All-IR Starter Pack (No Pack Trick) */
async function buildFirstPartnerIllustration3Slots(
  setId: string,
  setName: string,
): Promise<BuiltPackSlots> {
  const cards = await fetchPromoManifestCards(setId, setName)
  const used = new Set<string>()
  const usedNames = new Set<string>()
  const slots: SlotPlan[] = Array.from({ length: 3 }, (_, i) => ({
    brief: pickRandomUnique(cards, used, usedNames),
    slotLabel: `First Partner Illustration #${i + 1}`,
    finish: 'illustration-rare',
    hitTier: 3,
    isReverseHolo: false,
    fallbackRarity: 'Illustration rare',
    overrideDisplayRarity: 'First Partner Illustration Rare',
  }))
  return { rawSlots: slots, trickMoveCount: 0 }
}

/** Promo #2: First Partner Pack 2021 (25th Anniv.) — 3-Card Regional Starter Trio (No Pack Trick) */
async function buildFirstPartner2021Slots(
  setId: string,
  setName: string,
): Promise<BuiltPackSlots> {
  const cards = await fetchPromoManifestCards(setId, setName)
  const regions: Array<{ region: string; names: string[] }> = [
    { region: 'Kanto', names: ['Bulbasaur', 'Charmander', 'Squirtle'] },
    { region: 'Johto', names: ['Chikorita', 'Cyndaquil', 'Totodile'] },
    { region: 'Hoenn', names: ['Treecko', 'Torchic', 'Mudkip'] },
    { region: 'Sinnoh', names: ['Turtwig', 'Chimchar', 'Piplup'] },
    { region: 'Unova', names: ['Snivy', 'Tepig', 'Oshawott'] },
    { region: 'Kalos', names: ['Chespin', 'Fennekin', 'Froakie'] },
    { region: 'Alola', names: ['Rowlet', 'Litten', 'Popplio'] },
    { region: 'Galar', names: ['Grookey', 'Scorbunny', 'Sobble'] },
  ]
  const chosen = regions[Math.floor(Math.random() * regions.length)]
  const trio = chosen.names
    .map((n) => cards.find((c) => c.name.toLowerCase() === n.toLowerCase()))
    .filter((c): c is BriefCard => Boolean(c))

  const used = new Set<string>()
  const usedNames = new Set<string>()
  const finalThree =
    trio.length === 3
      ? trio
      : Array.from({ length: 3 }, () => pickRandomUnique(cards, used, usedNames))

  const slots: SlotPlan[] = finalThree.map((c, i) => ({
    brief: c,
    slotLabel: `${chosen.region} First Partner #${i + 1}`,
    finish: 'holo',
    hitTier: 2,
    isReverseHolo: false,
    fallbackRarity: 'First Partner Promo',
    overrideDisplayRarity: `25th ${chosen.region} Starter Promo`,
  }))
  return { rawSlots: slots, trickMoveCount: 0 }
}

/** Promo #3: Halloween Trick or Trade BOOster Pack (2022–2024) — 3 Cards: 2 Non-Holo + 1 Guaranteed Pumpkin Holo */
async function buildTrickOrTrade3Slots(
  setId: string,
  setName: string,
): Promise<BuiltPackSlots> {
  const cards = await fetchPromoManifestCards(setId, setName)
  const used = new Set<string>()
  const usedNames = new Set<string>()
  const holoPool = cards.filter((c) => c.isHoloCandidate)
  const nonHoloPool = cards.filter((c) => !c.isHoloCandidate)

  // Pick Guaranteed Pumpkin-Stamped Holo first so non-holos never duplicate it
  const holoSlot: SlotPlan = {
    brief: pickRandomUnique(holoPool.length > 0 ? holoPool : cards, used, usedNames, [cards]),
    slotLabel: 'Guaranteed Pumpkin-Stamped Holo!',
    finish: 'holo',
    hitTier: 2,
    isReverseHolo: false,
    fallbackRarity: 'Holo Rare',
    overrideDisplayRarity: 'Pumpkin-Stamped Holo',
  }
  const c1: SlotPlan = {
    brief: pickRandomUnique(nonHoloPool.length > 0 ? nonHoloPool : cards, used, usedNames, [cards]),
    slotLabel: 'Trick or Trade Card #1',
    finish: 'normal',
    hitTier: 0,
    isReverseHolo: false,
    fallbackRarity: 'Promo',
    overrideDisplayRarity: 'Trick or Trade Stamp',
  }
  const c2: SlotPlan = {
    brief: pickRandomUnique(nonHoloPool.length > 0 ? nonHoloPool : cards, used, usedNames, [cards]),
    slotLabel: 'Trick or Trade Card #2',
    finish: 'normal',
    hitTier: 0,
    isReverseHolo: false,
    fallbackRarity: 'Promo',
    overrideDisplayRarity: 'Trick or Trade Stamp',
  }
  return { rawSlots: [c1, c2, holoSlot], trickMoveCount: 0 }
}

/** Promo #4: McDonald's Collection Happy Meal Pack (2021–2024) — 4 Cards: 3 Non-Holo + 1 Guaranteed Confetti Holo */
async function buildMcDonalds4Slots(setId: string, setName: string): Promise<BuiltPackSlots> {
  const cards = await fetchPromoManifestCards(setId, setName)
  const used = new Set<string>()
  const usedNames = new Set<string>()

  // Pick Guaranteed Confetti Holo first (in real McDonald's packs, any card can be the Confetti Holo!)
  const holoSlot: SlotPlan = {
    brief: pickRandomUnique(cards, used, usedNames),
    slotLabel: "Guaranteed McDonald's Confetti Holo!",
    finish: 'holo',
    hitTier: 2,
    isReverseHolo: false,
    fallbackRarity: 'Confetti Holo',
    overrideDisplayRarity: "McDonald's Confetti Holo",
  }
  const nonHolos: SlotPlan[] = Array.from({ length: 3 }, (_, i) => ({
    brief: pickRandomUnique(cards, used, usedNames),
    slotLabel: `Happy Meal Card #${i + 1}`,
    finish: 'normal',
    hitTier: 0,
    isReverseHolo: false,
    fallbackRarity: 'Promo',
    overrideDisplayRarity: "McDonald's Promo",
  }))
  return { rawSlots: [...nonHolos, holoSlot], trickMoveCount: 0 }
}

/** Promo #5: General Mills Cereal Promo Pack (2019 & 2021) — 3 Cards: 2 Non-Holo + 1 Guaranteed Sequins Holo Pikachu */
async function buildGeneralMills3Slots(setId: string, setName: string): Promise<BuiltPackSlots> {
  const cards = await fetchPromoManifestCards(setId, setName)
  const used = new Set<string>()
  const usedNames = new Set<string>()
  const pikachuPool = cards.filter((c) => c.isHoloCandidate || /pikachu/i.test(c.name))
  const othersPool = cards.filter((c) => !pikachuPool.some((p) => p.id === c.id))

  const holoPikachu: SlotPlan = {
    brief: pickRandomUnique(pikachuPool.length > 0 ? pikachuPool : cards, used, usedNames, [cards]),
    slotLabel: 'Guaranteed Sequins Holo Pikachu!',
    finish: 'holo',
    hitTier: 2,
    isReverseHolo: false,
    fallbackRarity: 'Sequins Holo Promo',
    overrideDisplayRarity: 'Sequins Holo Promo',
  }
  const c1: SlotPlan = {
    brief: pickRandomUnique(othersPool.length > 0 ? othersPool : cards, used, usedNames, [cards]),
    slotLabel: 'Cereal Promo Card #1',
    finish: 'normal',
    hitTier: 0,
    isReverseHolo: false,
    fallbackRarity: 'Promo',
    overrideDisplayRarity: 'General Mills Promo',
  }
  const c2: SlotPlan = {
    brief: pickRandomUnique(othersPool.length > 0 ? othersPool : cards, used, usedNames, [cards]),
    slotLabel: 'Cereal Promo Card #2',
    finish: 'normal',
    hitTier: 0,
    isReverseHolo: false,
    fallbackRarity: 'Promo',
    overrideDisplayRarity: 'General Mills Promo',
  }
  return { rawSlots: [c1, c2, holoPikachu], trickMoveCount: 0 }
}

/** Promo #6: POP Series 1–9 (2004–2009) — 2-Card Organized Play Promo Pack (No Pack Trick) */
function buildPopSeries2Slots(pools: ScopedSetPools, setId: string): BuiltPackSlots {
  const used = new Set<string>()
  const usedNames = new Set<string>()
  const fallback = makeFallbackArrays(pools)

  const goldStars = pools.allInSet.filter((c) => /★|☆|star/i.test(c.name))
  const exOrUltra = [
    ...pools.rawUltraRare,
    ...pools.allInSet.filter((c) => /\bex\b/i.test(c.name) && !goldStars.some((g) => g.id === c.id)),
  ]
  const rarePool = [...pools.rawHoloRare, ...pools.rawRare]
  const commonUncommonPool = [...pools.common, ...pools.uncommon]

  // Card 2 (Hit Slot): Gold Star (~3% in POP 5) / Pokémon-ex (~12%) / POP Holo or Rare
  const hitRoll = Math.random()
  let card2: SlotPlan
  if (setId === 'pop5' && hitRoll < 0.035 && goldStars.length > 0) {
    card2 = {
      brief: pickRandomUnique(goldStars, used, usedNames, fallback),
      slotLabel: 'POP SERIES 5 GOLD STAR ☆ CHASE!',
      finish: 'hyper-rare',
      hitTier: 4,
      isReverseHolo: false,
      fallbackRarity: 'Gold Star',
      overrideDisplayRarity: 'POP Gold Star ☆',
    }
  } else if (hitRoll < 0.14 && exOrUltra.length > 0) {
    card2 = {
      brief: pickRandomUnique(exOrUltra, used, usedNames, fallback),
      slotLabel: 'POP Series Pokémon-ex Hit!',
      finish: 'ultra-rare',
      hitTier: 3,
      isReverseHolo: false,
      fallbackRarity: 'Ultra Rare',
    }
  } else if (hitRoll < 0.48 && rarePool.length > 0) {
    card2 = {
      brief: pickRandomUnique(rarePool, used, usedNames, fallback),
      slotLabel: 'POP Series Holo Rare',
      finish: 'holo',
      hitTier: 2,
      isReverseHolo: false,
      fallbackRarity: 'Holo Rare',
      overrideDisplayRarity: 'POP Series Holo Rare',
    }
  } else {
    card2 = {
      brief: pickRandomUnique(rarePool.length > 0 ? rarePool : pools.allInSet, used, usedNames, fallback),
      slotLabel: 'POP Series Rare',
      finish: 'normal',
      hitTier: 1,
      isReverseHolo: false,
      fallbackRarity: 'Rare',
    }
  }

  const card1: SlotPlan = {
    brief: pickRandomUnique(
      commonUncommonPool.length > 0 ? commonUncommonPool : pools.allInSet,
      used,
      usedNames,
      fallback,
    ),
    slotLabel: 'POP Promo Card #1',
    finish: 'normal',
    hitTier: 0,
    isReverseHolo: false,
    fallbackRarity: 'Common',
  }

  return { rawSlots: [card1, card2], trickMoveCount: 0 }
}

/**
 * Stewling God Pack (stewling-god):
 * 10 guaranteed high-value hits drawn across ALL released English sets (1999–2026),
 * zero commons/uncommons/energy, zero doubles, escalating from Holo/ex/V -> IR -> Ultra Rare -> SIR/Secret -> Iconic Grails -> Ultimate Crown Grail!
 */
function buildStewlingGodPackSlots(allPools: CardPools): BuiltPackSlots {
  const used = new Set<string>()
  const usedNames = new Set<string>()
  const fallback = [
    allPools.chaseRare,
    allPools.illustrationRare,
    allPools.ultraRare,
    allPools.doubleRare,
    allPools.holoRare,
  ]

  const flagshipIds = new Set(Object.values(ICONIC_CHASE_CARD_BY_SET))
  const allHitPool = [
    ...allPools.chaseRare,
    ...allPools.illustrationRare,
    ...allPools.ultraRare,
    ...allPools.holoRare,
  ]

  const flagshipGrails = allHitPool.filter((c) => flagshipIds.has(c.id))
  const iconicChaseRares = allPools.chaseRare.filter(
    (c) => ICONIC_POKEMON_BONUS.test(c.name) && !NON_POKEMON_NAME_HINTS.test(c.name),
  )
  const iconicHighTier = [
    ...iconicChaseRares,
    ...allPools.illustrationRare.filter((c) => ICONIC_POKEMON_BONUS.test(c.name)),
    ...allPools.ultraRare.filter((c) => ICONIC_POKEMON_BONUS.test(c.name)),
  ]
  const crownPool =
    flagshipGrails.length > 0 && Math.random() < 0.45
      ? flagshipGrails
      : iconicChaseRares.length > 0
        ? iconicChaseRares
        : allPools.chaseRare

  // Pick highest-tier Crown & Iconic Grails first so earlier slots never block their names!
  const card10: SlotPlan = {
    brief: pickRandomUnique(crownPool, used, usedNames, fallback),
    slotLabel: 'ULTIMATE CROWN GRAIL!',
    finish: 'hyper-rare',
    hitTier: 4,
    isReverseHolo: false,
    fallbackRarity: 'Special illustration rare',
  }

  const card9: SlotPlan = {
    brief: pickRandomUnique(
      iconicHighTier.length > 0 ? iconicHighTier : allPools.chaseRare,
      used,
      usedNames,
      fallback,
    ),
    slotLabel: 'ICONIC CHASE GRAIL!',
    finish: 'special-illustration-rare',
    hitTier: 4,
    isReverseHolo: false,
    fallbackRarity: 'Special illustration rare',
  }

  const card8: SlotPlan = {
    brief: pickRandomUnique(allPools.chaseRare, used, usedNames, fallback),
    slotLabel: 'God Pack SIR / Secret Hit #2!',
    finish: 'special-illustration-rare',
    hitTier: 4,
    isReverseHolo: false,
    fallbackRarity: 'Special illustration rare',
  }

  const card7: SlotPlan = {
    brief: pickRandomUnique(allPools.chaseRare, used, usedNames, fallback),
    slotLabel: 'God Pack SIR / Secret Hit #1!',
    finish: 'hyper-rare',
    hitTier: 4,
    isReverseHolo: false,
    fallbackRarity: 'Hyper rare',
  }

  const card6: SlotPlan = {
    brief: pickRandomUnique(allPools.ultraRare, used, usedNames, fallback),
    slotLabel: 'God Pack Ultra Rare #2',
    finish: 'ultra-rare',
    hitTier: 3,
    isReverseHolo: false,
    fallbackRarity: 'Ultra Rare',
  }

  const card5: SlotPlan = {
    brief: pickRandomUnique(allPools.ultraRare, used, usedNames, fallback),
    slotLabel: 'God Pack Ultra Rare #1',
    finish: 'ultra-rare',
    hitTier: 3,
    isReverseHolo: false,
    fallbackRarity: 'Ultra Rare',
  }

  const card4: SlotPlan = {
    brief: pickRandomUnique(allPools.illustrationRare, used, usedNames, fallback),
    slotLabel: 'God Pack Illustration Rare #2',
    finish: 'illustration-rare',
    hitTier: 3,
    isReverseHolo: false,
    fallbackRarity: 'Illustration rare',
  }

  const card3: SlotPlan = {
    brief: pickRandomUnique(
      Math.random() < 0.2 && allPools.specialBonus.length > 0
        ? allPools.specialBonus
        : allPools.illustrationRare,
      used,
      usedNames,
      fallback,
    ),
    slotLabel: 'God Pack Illustration / Bonus Hit',
    finish: 'illustration-rare',
    hitTier: 3,
    isReverseHolo: false,
    fallbackRarity: 'Illustration rare',
  }

  const iconicHolos = allPools.holoRare.filter((c) => ICONIC_POKEMON_BONUS.test(c.name))
  const card2: SlotPlan = {
    brief: pickRandomUnique(allPools.doubleRare, used, usedNames, fallback),
    slotLabel: 'God Pack Double Rare / VMAX Hit',
    finish: 'double-rare',
    hitTier: 2,
    isReverseHolo: false,
    fallbackRarity: 'Double rare',
  }

  const card1: SlotPlan = {
    brief: pickRandomUnique(
      iconicHolos.length > 0 ? iconicHolos : allPools.holoRare,
      used,
      usedNames,
      fallback,
    ),
    slotLabel: 'God Pack All-Era Holo Hit',
    finish: 'holo',
    hitTier: 2,
    isReverseHolo: false,
    fallbackRarity: 'Holo Rare',
  }

  // Reveal in escalating order of rarity & excitement (no pack trick needed!)
  return {
    rawSlots: [card1, card2, card3, card4, card5, card6, card7, card8, card9, card10],
    trickMoveCount: 0,
    specialEventLabel: 'STEWLING ALL-ERA GOD PACK!',
  }
}

function extractMarketPriceUsd(
  detail: DetailedCardResponse | null,
  finish: CardFinish,
  isReverseHolo: boolean,
): number | null {
  if (!detail?.variants_detailed?.length) return null

  const preferredBucketKeys: Array<keyof TcgPlayerPricing> =
    isReverseHolo
      ? ['reverseHolofoil', 'holofoil', 'normal']
      : finish === 'normal'
        ? ['normal', 'holofoil', 'reverseHolofoil']
        : ['holofoil', '1stEditionHolofoil', 'normal', 'reverseHolofoil']

  for (const variant of detail.variants_detailed) {
    const tcg = variant.pricing?.tcgplayer
    if (tcg) {
      for (const key of preferredBucketKeys) {
        const bucket = tcg[key] as TcgPlayerPriceBucket | undefined
        const price = bucket?.marketPrice ?? bucket?.midPrice ?? bucket?.lowPrice
        if (typeof price === 'number' && price > 0) {
          return Math.round(price * 100) / 100
        }
      }
    }
  }

  for (const variant of detail.variants_detailed) {
    const cm = variant.pricing?.cardmarket
    if (cm) {
      const eur =
        finish === 'normal'
          ? (cm.trend ?? cm.avg ?? cm['trend-holo'] ?? cm['avg-holo'])
          : (cm['trend-holo'] ?? cm['avg-holo'] ?? cm.trend ?? cm.avg)
      if (typeof eur === 'number' && eur > 0) {
        return eurToUsd(eur)
      }
    }
  }

  return null
}

function pickReversePool(pools: CardPools): BriefCard[] {
  const roll = Math.random()
  if (roll < 0.48) return pools.common
  if (roll < 0.82) return pools.uncommon
  return pools.rare
}

function buildModernStandardSlots(pools: CardPools): {
  rawSlots: SlotPlan[]
  trickMoveCount: number
} {
  const used = new Set<string>()
  const usedNames = new Set<string>()
  const anyGameFallback = [
    pools.common,
    pools.uncommon,
    pools.rare,
    pools.holoRare,
    pools.doubleRare,
    pools.ultraRare,
    pools.illustrationRare,
    pools.chaseRare,
  ]

  // 4 Commons
  const commons: SlotPlan[] = Array.from({ length: 4 }, (_, i) => ({
    brief: pickRandomUnique(pools.common, used, usedNames, anyGameFallback),
    slotLabel: `Common #${i + 1}`,
    finish: 'normal',
    hitTier: 0,
    isReverseHolo: false,
    fallbackRarity: 'Common',
  }))

  // 3 Uncommons
  const uncommons: SlotPlan[] = Array.from({ length: 3 }, (_, i) => ({
    brief: pickRandomUnique(pools.uncommon, used, usedNames, anyGameFallback),
    slotLabel: `Uncommon #${i + 1}`,
    finish: 'normal',
    hitTier: 0,
    isReverseHolo: false,
    fallbackRarity: 'Uncommon',
  }))

  // Reverse Holo Slot 1 (small 6% chance for ACE SPEC / Radiant / Amazing / Shiny bonus hit!)
  const rev1Roll = Math.random()
  const reverse1: SlotPlan =
    rev1Roll < 0.06
      ? {
          brief: pickRandomUnique(pools.specialBonus, used, usedNames, anyGameFallback),
          slotLabel: 'Bonus Holo Slot',
          finish: 'ultra-rare',
          hitTier: 3,
          isReverseHolo: false,
          fallbackRarity: 'ACE SPEC Rare',
        }
      : {
          brief: pickRandomUnique(pickReversePool(pools), used, usedNames, anyGameFallback),
          slotLabel: 'Reverse Holo #1',
          finish: 'reverse-holo',
          hitTier: 1,
          isReverseHolo: true,
          fallbackRarity: 'Reverse Holo',
        }

  // Reverse Holo Slot 2 (Scarlet & Violet standard IR / SIR / Hyper Rare upgrade slot!)
  const rev2Roll = Math.random()
  let reverse2: SlotPlan
  if (rev2Roll < 0.045) {
    reverse2 = {
      brief: pickRandomUnique(pools.chaseRare, used, usedNames, anyGameFallback),
      slotLabel: 'Secret / Chase Hit!',
      finish: 'special-illustration-rare',
      hitTier: 4,
      isReverseHolo: false,
      fallbackRarity: 'Special illustration rare',
    }
  } else if (rev2Roll < 0.18) {
    reverse2 = {
      brief: pickRandomUnique(pools.illustrationRare, used, usedNames, anyGameFallback),
      slotLabel: 'Illustration Rare Hit!',
      finish: 'illustration-rare',
      hitTier: 3,
      isReverseHolo: false,
      fallbackRarity: 'Illustration rare',
    }
  } else {
    reverse2 = {
      brief: pickRandomUnique(pickReversePool(pools), used, usedNames, anyGameFallback),
      slotLabel: 'Reverse Holo #2',
      finish: 'reverse-holo',
      hitTier: 1,
      isReverseHolo: true,
      fallbackRarity: 'Reverse Holo',
    }
  }

  // Guaranteed Rare+ Hit Slot (Holo Rare / Double Rare / Ultra Rare / SIR-Hyper Chase)
  const rareRoll = Math.random()
  let rareHit: SlotPlan
  if (rareRoll < 0.045) {
    rareHit = {
      brief: pickRandomUnique(pools.chaseRare, used, usedNames, anyGameFallback),
      slotLabel: 'Chase Rare Hit!',
      finish: 'hyper-rare',
      hitTier: 4,
      isReverseHolo: false,
      fallbackRarity: 'Hyper rare',
    }
  } else if (rareRoll < 0.15) {
    rareHit = {
      brief: pickRandomUnique(pools.ultraRare, used, usedNames, anyGameFallback),
      slotLabel: 'Ultra Rare Hit!',
      finish: 'ultra-rare',
      hitTier: 3,
      isReverseHolo: false,
      fallbackRarity: 'Ultra Rare',
    }
  } else if (rareRoll < 0.36) {
    rareHit = {
      brief: pickRandomUnique(pools.doubleRare, used, usedNames, anyGameFallback),
      slotLabel: 'Double Rare Hit!',
      finish: 'double-rare',
      hitTier: 2,
      isReverseHolo: false,
      fallbackRarity: 'Double rare',
    }
  } else {
    rareHit = {
      brief: pickRandomUnique(pools.holoRare, used, usedNames, anyGameFallback),
      slotLabel: 'Holo Rare',
      finish: 'holo',
      hitTier: 2,
      isReverseHolo: false,
      fallbackRarity: 'Holo Rare',
    }
  }

  // Strictly 1 Basic Energy card (sits at the very back before Pack Trick moves 1 from back -> front!)
  const energy: SlotPlan = {
    brief: pickRandomUnique(pools.basicEnergy, used, usedNames),
    slotLabel: 'Basic Energy',
    finish: 'normal',
    hitTier: 0,
    isReverseHolo: false,
    fallbackRarity: 'Basic Energy',
  }

  return {
    rawSlots: [...commons, ...uncommons, reverse1, reverse2, rareHit, energy],
    trickMoveCount: 1,
  }
}

function buildClassicStandardSlots(pools: CardPools): {
  rawSlots: SlotPlan[]
  trickMoveCount: number
} {
  const used = new Set<string>()
  const usedNames = new Set<string>()
  const anyGameFallback = [
    pools.common,
    pools.uncommon,
    pools.rare,
    pools.holoRare,
    pools.doubleRare,
    pools.ultraRare,
    pools.illustrationRare,
    pools.chaseRare,
  ]

  // 5 Commons
  const commons: SlotPlan[] = Array.from({ length: 5 }, (_, i) => ({
    brief: pickRandomUnique(pools.common, used, usedNames, anyGameFallback),
    slotLabel: `Common #${i + 1}`,
    finish: 'normal',
    hitTier: 0,
    isReverseHolo: false,
    fallbackRarity: 'Common',
  }))

  // 3 Uncommons
  const uncommons: SlotPlan[] = Array.from({ length: 3 }, (_, i) => ({
    brief: pickRandomUnique(pools.uncommon, used, usedNames, anyGameFallback),
    slotLabel: `Uncommon #${i + 1}`,
    finish: 'normal',
    hitTier: 0,
    isReverseHolo: false,
    fallbackRarity: 'Uncommon',
  }))

  // 1 Reverse Holo (with 14% Trainer Gallery / Illustration / Shiny bonus chance!)
  const revRoll = Math.random()
  const reverseSlot: SlotPlan =
    revRoll < 0.09
      ? {
          brief: pickRandomUnique(pools.illustrationRare, used, usedNames, anyGameFallback),
          slotLabel: 'Trainer Gallery / IR Hit!',
          finish: 'illustration-rare',
          hitTier: 3,
          isReverseHolo: false,
          fallbackRarity: 'Illustration rare',
        }
      : revRoll < 0.14
        ? {
            brief: pickRandomUnique(pools.specialBonus, used, usedNames, anyGameFallback),
            slotLabel: 'Radiant / Shiny Hit!',
            finish: 'double-rare',
            hitTier: 2,
            isReverseHolo: false,
            fallbackRarity: 'Radiant Rare',
          }
        : {
            brief: pickRandomUnique(pickReversePool(pools), used, usedNames, anyGameFallback),
            slotLabel: 'Reverse Holo',
            finish: 'reverse-holo',
            hitTier: 1,
            isReverseHolo: true,
            fallbackRarity: 'Reverse Holo',
          }

  // 1 Rare / Hit Slot
  const rareRoll = Math.random()
  let rareHit: SlotPlan
  if (rareRoll < 0.05) {
    rareHit = {
      brief: pickRandomUnique(pools.chaseRare, used, usedNames, anyGameFallback),
      slotLabel: 'Secret / Chase Hit!',
      finish: 'hyper-rare',
      hitTier: 4,
      isReverseHolo: false,
      fallbackRarity: 'Secret Rare',
    }
  } else if (rareRoll < 0.16) {
    rareHit = {
      brief: pickRandomUnique(pools.ultraRare, used, usedNames, anyGameFallback),
      slotLabel: 'Ultra Rare Hit!',
      finish: 'ultra-rare',
      hitTier: 3,
      isReverseHolo: false,
      fallbackRarity: 'Ultra Rare',
    }
  } else if (rareRoll < 0.36) {
    rareHit = {
      brief: pickRandomUnique(pools.doubleRare, used, usedNames, anyGameFallback),
      slotLabel: 'V / ex / Hit!',
      finish: 'double-rare',
      hitTier: 2,
      isReverseHolo: false,
      fallbackRarity: 'Double rare',
    }
  } else if (rareRoll < 0.72) {
    rareHit = {
      brief: pickRandomUnique(pools.holoRare, used, usedNames, anyGameFallback),
      slotLabel: 'Holo Rare',
      finish: 'holo',
      hitTier: 2,
      isReverseHolo: false,
      fallbackRarity: 'Holo Rare',
    }
  } else {
    rareHit = {
      brief: pickRandomUnique(pools.rare, used, usedNames, anyGameFallback),
      slotLabel: 'Rare',
      finish: 'normal',
      hitTier: 1,
      isReverseHolo: false,
      fallbackRarity: 'Rare',
    }
  }

  // Strictly 1 Basic Energy card
  const energy: SlotPlan = {
    brief: pickRandomUnique(pools.basicEnergy, used, usedNames),
    slotLabel: 'Basic Energy',
    finish: 'normal',
    hitTier: 0,
    isReverseHolo: false,
    fallbackRarity: 'Basic Energy',
  }

  return {
    rawSlots: [...commons, reverseSlot, rareHit, energy, ...uncommons],
    trickMoveCount: 4,
  }
}

function preloadImages(cards: PackCard[]) {
  enqueueStaggeredPackPreload(cards)
}

export async function generateStandardBoosterPack(
  trickMode: PackTrickMode = 'modern',
  setOption: BoosterSetOption = STEWLING_SET_OPTION,
): Promise<GeneratedPack> {
  const allPools = await ensureCardPools()
  const ruleProfile = getPackRuleProfile(setOption.id, setOption.seriesId, trickMode)
  let rawSlots: SlotPlan[]
  let trickMoveCount: number
  let specialEventLabel: string | undefined

  if (ruleProfile.kind === 'stewling-god-pack') {
    const builtGod = buildStewlingGodPackSlots(allPools)
    rawSlots = builtGod.rawSlots
    trickMoveCount = builtGod.trickMoveCount
    specialEventLabel = builtGod.specialEventLabel
  } else if (ruleProfile.kind === '30th-celebration') {
    const pools30 = await ensure30thAnniversaryPools(allPools)
    const built30 = build30thCelebrationSlots(pools30)
    rawSlots = built30.rawSlots
    trickMoveCount = built30.trickMoveCount
  } else if (ruleProfile.kind === 'firstpartner-illustration-3') {
    const built = await buildFirstPartnerIllustration3Slots(setOption.id, setOption.name)
    rawSlots = built.rawSlots
    trickMoveCount = built.trickMoveCount
  } else if (ruleProfile.kind === 'firstpartner-2021-3') {
    const built = await buildFirstPartner2021Slots(setOption.id, setOption.name)
    rawSlots = built.rawSlots
    trickMoveCount = built.trickMoveCount
  } else if (ruleProfile.kind === 'trick-or-trade-3') {
    const built = await buildTrickOrTrade3Slots(setOption.id, setOption.name)
    rawSlots = built.rawSlots
    trickMoveCount = built.trickMoveCount
  } else if (ruleProfile.kind === 'mcdonalds-4') {
    const built = await buildMcDonalds4Slots(setOption.id, setOption.name)
    rawSlots = built.rawSlots
    trickMoveCount = built.trickMoveCount
  } else if (ruleProfile.kind === 'general-mills-3') {
    const built = await buildGeneralMills3Slots(setOption.id, setOption.name)
    rawSlots = built.rawSlots
    trickMoveCount = built.trickMoveCount
  } else {
    const pools = await buildSetScopedPools(allPools, setOption)
    let built: BuiltPackSlots
    switch (ruleProfile.kind) {
      case 'pop-series-2':
        built = buildPopSeries2Slots(pools, setOption.id)
        break
      case 'cel25-celebrations':
        built = await buildCel25CelebrationsSlots(pools)
        break
      case 'det1-detective-pikachu':
        built = buildDet1DetectivePikachuSlots(pools)
        break
      case 'dv1-dragon-vault':
        built = buildDv1DragonVaultSlots(pools)
        break
      case 'dc1-double-crisis':
        built = buildDc1DoubleCrisisSlots(pools)
        break
      case 'radiant-collection-10':
        built = buildRadiantCollection10Slots(pools)
        break
      case 'wotc-vintage-11':
        built = buildWotcVintage11Slots(pools, setOption.id)
        break
      case 'lc-firework-11':
        built = buildLcFirework11Slots(pools)
        break
      case 'ex-ecard-9':
        built = buildExEcard9Slots(pools, setOption.seriesId)
        break
      case 'classic-10':
        built = buildClassic10Slots(pools, setOption.id)
        break
      case 'sm-swsh-holiday-11':
        built = buildSmSwshHoliday11Slots(pools, setOption.id)
        break
      case 'sm-swsh-standard-11':
        built = buildSmSwshStandard11Slots(pools, setOption.id)
        break
      case 'sv-mega-modern-11':
        built = buildSvMegaModern11Slots(pools, setOption.id)
        break
      default:
        built =
          trickMode === 'modern'
            ? buildModernStandardSlots(pools)
            : buildClassicStandardSlots(pools)
        break
    }
    rawSlots = built.rawSlots
    trickMoveCount = built.trickMoveCount
    specialEventLabel = built.specialEventLabel
  }

  const detailedResults = await Promise.allSettled(
    rawSlots.map((slot) =>
      slot.brief.directImageUrl
        ? Promise.resolve(null as DetailedCardResponse | null)
        : fetchJson<DetailedCardResponse>(`${API_BASE}/cards/${encodeURIComponent(slot.brief.id)}`),
    ),
  )

  const pulledAt = Date.now()
  const packId = `pack-${pulledAt}-${Math.random().toString(36).slice(2, 7)}`

  const rawOrder: PackCard[] = rawSlots.map((slot, index) => {
    const detailRes = detailedResults[index]
    const detail = detailRes.status === 'fulfilled' ? detailRes.value : null

    const directImg = slot.brief.directImageUrl
    const baseImage = detail?.image || slot.brief.image || ''
    const detailRarity = detail?.rarity && detail.rarity !== 'None' ? detail.rarity : undefined
    const rarity =
      slot.slotLabel === 'Basic Energy'
        ? 'Basic Energy'
        : slot.fallbackRarity === 'Classic Collection'
          ? 'Classic Collection'
          : slot.fallbackRarity === 'Common (30th Foil)'
            ? 'Common (30th Foil)'
            : detailRarity || slot.fallbackRarity

    const classified =
      slot.slotLabel === 'Basic Energy'
        ? { finish: 'normal' as CardFinish, hitTier: 0 as HitTier, displayRarity: 'Basic Energy' }
        : slot.overrideDisplayRarity
          ? { finish: slot.finish, hitTier: slot.hitTier, displayRarity: slot.overrideDisplayRarity }
          : rarity === 'Common (30th Foil)'
            ? { finish: 'reverse-holo' as CardFinish, hitTier: 1 as HitTier, displayRarity: '30th Anniversary Foil' }
            : slot.slotLabel === '30th Holo Rare'
              ? { finish: 'holo' as CardFinish, hitTier: 2 as HitTier, displayRarity: '30th Holo Rare' }
              : classifyFinishAndTier(rarity, slot.finish, slot.hitTier, slot.isReverseHolo)

    const price =
      slot.brief.fallbackMarketPriceUsd !== undefined
        ? slot.brief.fallbackMarketPriceUsd
        : extractMarketPriceUsd(detail, classified.finish, slot.isReverseHolo)

    const effectiveHitTier: HitTier =
      ruleProfile.kind === 'stewling-god-pack'
        ? (Math.max(classified.hitTier, slot.hitTier) as HitTier)
        : classified.hitTier

    return {
      uid: `${packId}-${index}`,
      id: slot.brief.id,
      localId: detail?.localId || slot.brief.localId,
      name: detail?.name || slot.brief.name,
      imageUrl: directImg || `${baseImage}/high.webp`,
      lowImageUrl: directImg || `${baseImage}/low.webp`,
      rarity,
      displayRarity: classified.displayRarity,
      slotLabel: slot.slotLabel,
      finish: classified.finish,
      hitTier: effectiveHitTier,
      isReverseHolo: slot.isReverseHolo,
      setName: detail?.set?.name || slot.brief.fallbackSetName || 'Pokémon TCG',
      setId: detail?.set?.id || slot.brief.fallbackSetId || '',
      setSymbol: detail?.set?.symbol ? `${detail.set.symbol}.webp` : undefined,
      illustrator: detail?.illustrator,
      category: detail?.category || 'Pokemon',
      hp: detail?.hp,
      types: detail?.types,
      marketPriceUsd: price,
      pulledAt,
    }
  })

  // Apply the Pokémon Card Pack Trick when required by this set's authentic collation:
  // Move the last `trickMoveCount` cards from the back of the stack to the front!
  const revealOrder =
    trickMoveCount > 0
      ? [
          ...rawOrder.slice(rawOrder.length - trickMoveCount),
          ...rawOrder.slice(0, rawOrder.length - trickMoveCount),
        ]
      : [...rawOrder]

  preloadImages(revealOrder)

  const totalValueUsd =
    Math.round(
      revealOrder.reduce((sum, c) => sum + (c.marketPriceUsd ?? 0), 0) * 100,
    ) / 100

  const bestPull = [...revealOrder].sort((a, b) => {
    if (b.hitTier !== a.hitTier) return b.hitTier - a.hitTier
    return (b.marketPriceUsd ?? 0) - (a.marketPriceUsd ?? 0)
  })[0]

  const hasBigHit = revealOrder.some((c) => c.hitTier >= 3)

  return {
    id: packId,
    setId: setOption.id,
    setName: setOption.name,
    seriesId: setOption.seriesId as SeriesId,
    seriesName: setOption.seriesName,
    trickMode,
    rawOrder,
    revealOrder,
    trickMoveCount,
    codeCardVariant: hasBigHit ? 'live-gold' : 'live-teal',
    totalValueUsd,
    bestPull,
    hasBigHit,
    poolStats: allPools.stats,
    packFormatBadge: ruleProfile.shortBadge,
    specialEventLabel,
  }
}

const setChaseCache = new Map<string, PackCard[]>()

/**
 * Fetches & ranks the top chase cards for a given set so users can preview chase hits
 * or start a Chase Hunt before ripping packs.
 */
export async function getTopChaseCardsForSet(
  setOption: BoosterSetOption,
  limit = 10,
): Promise<PackCard[]> {
  const cached = setChaseCache.get(setOption.id)
  if (cached) return cached.slice(0, limit)

  const allPools = await ensureCardPools()
  const ruleProfile = getPackRuleProfile(setOption.id, setOption.seriesId, 'modern')

  let candidates: BriefCard[] = []
  if (
    ruleProfile.kind === 'firstpartner-illustration-3' ||
    ruleProfile.kind === 'firstpartner-2021-3' ||
    ruleProfile.kind === 'trick-or-trade-3' ||
    ruleProfile.kind === 'mcdonalds-4' ||
    ruleProfile.kind === 'general-mills-3'
  ) {
    candidates = await fetchPromoManifestCards(setOption.id, setOption.name)
  } else if (ruleProfile.kind === '30th-celebration') {
    const p30 = await ensure30thAnniversaryPools(allPools)
    candidates = [
      ...p30.classicCollection,
      ...p30.rgbRares,
      ...p30.futuristicRares,
      ...p30.specialIllustrationRares,
      ...p30.illustrationRares,
      ...p30.doubleRares,
    ]
  } else if (setOption.id === 'stewling' || setOption.id === 'stewling-god') {
    candidates = [...allPools.chaseRare.slice(0, 18), ...allPools.ultraRare.slice(0, 10)]
  } else {
    const pools = await buildSetScopedPools(allPools, setOption)
    const ordered: BriefCard[] = [
      ...pools.rawChaseRare,
      ...pools.rawUltraRare,
      ...pools.rawIllustrationRare,
      ...pools.rawSpecialBonus,
      ...pools.bonusSubsetCards,
      ...pools.rawDoubleRare,
      ...pools.rawHoloRare,
      ...pools.rawRare,
      ...pools.allInSet,
    ]
    const dedup = new Map<string, BriefCard>()
    for (const c of ordered) {
      if (!dedup.has(c.id)) dedup.set(c.id, c)
    }
    candidates = Array.from(dedup.values())
  }

  // Hydrate up to 18 top rarity candidates so we can rank accurately by live market price
  const sample = candidates.slice(0, 18)
  const details = await Promise.all(
    sample.map(async (b) => {
      if (b.directImageUrl) return null
      try {
        return await fetchJson<DetailedCardResponse>(`${API_BASE}/cards/${encodeURIComponent(b.id)}`)
      } catch {
        return null
      }
    }),
  )

  const hydrated: PackCard[] = sample.map((brief, idx) => {
    const detail = details[idx]
    const directImg = brief.directImageUrl
    const baseImage = detail?.image || brief.image || ''
    const rarity =
      detail?.rarity && detail.rarity !== 'None'
        ? detail.rarity
        : 'Chase Rare'
    const classified = classifyFinishAndTier(rarity, 'ultra-rare', 3, false)
    const price =
      brief.fallbackMarketPriceUsd !== undefined
        ? brief.fallbackMarketPriceUsd
        : extractMarketPriceUsd(detail, classified.finish, false)

    return {
      uid: `chase-${setOption.id}-${brief.id}`,
      id: brief.id,
      localId: detail?.localId || brief.localId,
      name: detail?.name || brief.name,
      imageUrl: directImg || `${baseImage}/high.webp`,
      lowImageUrl: directImg || `${baseImage}/low.webp`,
      rarity,
      displayRarity: classified.displayRarity,
      slotLabel: 'Chase Card',
      finish: classified.finish,
      hitTier: classified.hitTier,
      isReverseHolo: false,
      setName: detail?.set?.name || brief.fallbackSetName || setOption.name,
      setId: detail?.set?.id || brief.fallbackSetId || setOption.id,
      setSymbol: detail?.set?.symbol ? `${detail.set.symbol}.webp` : setOption.symbolUrl,
      illustrator: detail?.illustrator,
      category: detail?.category || 'Pokemon',
      hp: detail?.hp,
      types: detail?.types,
      marketPriceUsd: price,
      pulledAt: Date.now(),
    }
  })

  hydrated.sort((a, b) => {
    const pa = a.marketPriceUsd ?? -1
    const pb = b.marketPriceUsd ?? -1
    if (pb !== pa) return pb - pa
    return b.hitTier - a.hitTier
  })

  setChaseCache.set(setOption.id, hydrated)
  return hydrated.slice(0, limit)
}
