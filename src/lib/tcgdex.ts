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
  STEWLING_SET_OPTION,
  buildDynamicSeriesConfig,
  type BoosterSeriesConfig,
  type BoosterSetOption,
  type SeriesId,
} from './seriesCatalog'

const API_BASE = 'https://api.tcgdex.net/v2/en'

interface BriefCard {
  id: string
  localId: string
  name: string
  image?: string
  /** Optional direct full image URL (e.g. locally cached 30th Classic Collection card art) */
  directImageUrl?: string
  fallbackMarketPriceUsd?: number | null
  fallbackSetName?: string
  fallbackSetId?: string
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
let cachedCatalog: BoosterCatalogSnapshot | null = null
let catalogLoadingPromise: Promise<BoosterCatalogSnapshot> | null = null
const directSetCardCache = new Map<string, BriefCard[]>()

export function clearBoosterCaches() {
  cachedPools = null
  loadingPromise = null
  cached30thPools = null
  loading30thPromise = null
  cachedCatalog = null
  catalogLoadingPromise = null
  directSetCardCache.clear()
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
      { logoUrl?: string; symbolUrl?: string; chaseCardUrl?: string; realPackFrontUrl?: string }
    >()
    for (const s of serverSync?.sets ?? []) {
      if (s.id) {
        serverSetAssets.set(s.id, {
          logoUrl: s.logoUrl,
          symbolUrl: s.symbolUrl,
          chaseCardUrl: s.chaseCardUrl,
          realPackFrontUrl: s.realPackFrontUrl,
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

async function buildSetScopedPools(
  allPools: CardPools,
  setOption: BoosterSetOption,
): Promise<CardPools> {
  if (setOption.id === 'stewling') return allPools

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
  let holoRaw = inPrimary(allPools.holoRare)
  let doubleRaw = inPrimaryOrBonus(allPools.doubleRare)
  let bonusRaw = inPrimaryOrBonus(allPools.specialBonus)
  let irRaw = inPrimaryOrBonus(allPools.illustrationRare)
  let urRaw = inPrimaryOrBonus(allPools.ultraRare)
  let chaseRaw = inPrimaryOrBonus(allPools.chaseRare)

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
  ]) {
    for (const c of arr) allInSetMap.set(c.id, c)
  }

  // If a special/brand-new set has fewer than 10 cards in rarity queries (e.g. Celebrations / Detective Pikachu),
  // fetch the exact set's card list directly from /sets/{setId} (excluding Energy cards) so every game card is strictly from this set!
  if (allInSetMap.size < 10) {
    const directCards = await fetchDirectSetCards(primaryId)
    for (const c of directCards) {
      if (!ENERGY_NAME_REGEX.test(c.name || '')) allInSetMap.set(c.id, c)
    }
    for (const bId of bonusSetIds) {
      const subCards = await fetchDirectSetCards(bId)
      for (const c of subCards) {
        if (!ENERGY_NAME_REGEX.test(c.name || '')) allInSetMap.set(c.id, c)
      }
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

  // Sealed collation (before 1-from-back pack trick moves foilCommon1 to front):
  // Reveal order: [foilCommon1, foilCommon2, Guaranteed Holo Pikachu Rare, Classic/IR Bonus Slot, Main Final Hit Slot]
  return {
    rawSlots: [foilCommon2, pikachuSlot, bonusSlot, mainSlot, foilCommon1],
    trickMoveCount: 1,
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
    return { finish: 'holo', hitTier: 1, displayRarity: rarity }
  }
  return { finish: defaultFinish, hitTier: defaultTier, displayRarity: rarity }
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
        return Math.round(eur * 1.08 * 100) / 100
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
  if (typeof window === 'undefined') return
  for (const card of cards) {
    const img = new Image()
    img.src = card.imageUrl
  }
}

export async function generateStandardBoosterPack(
  trickMode: PackTrickMode = 'modern',
  setOption: BoosterSetOption = STEWLING_SET_OPTION,
): Promise<GeneratedPack> {
  const allPools = await ensureCardPools()
  let rawSlots: SlotPlan[]
  let trickMoveCount: number

  if (setOption.id === '30th') {
    const pools30 = await ensure30thAnniversaryPools(allPools)
    const built30 = build30thCelebrationSlots(pools30)
    rawSlots = built30.rawSlots
    trickMoveCount = built30.trickMoveCount
  } else {
    const pools = await buildSetScopedPools(allPools, setOption)
    const built =
      trickMode === 'modern'
        ? buildModernStandardSlots(pools)
        : buildClassicStandardSlots(pools)
    rawSlots = built.rawSlots
    trickMoveCount = built.trickMoveCount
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
        : rarity === 'Common (30th Foil)'
          ? { finish: 'reverse-holo' as CardFinish, hitTier: 1 as HitTier, displayRarity: '30th Anniversary Foil' }
          : slot.slotLabel === '30th Holo Rare'
            ? { finish: 'holo' as CardFinish, hitTier: 2 as HitTier, displayRarity: '30th Holo Rare' }
            : classifyFinishAndTier(rarity, slot.finish, slot.hitTier, slot.isReverseHolo)

    const price =
      slot.brief.fallbackMarketPriceUsd !== undefined
        ? slot.brief.fallbackMarketPriceUsd
        : extractMarketPriceUsd(detail, classified.finish, slot.isReverseHolo)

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
      hitTier: classified.hitTier,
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

  // Apply the Pokémon Card Pack Trick:
  // Move the last `trickMoveCount` cards from the back of the stack to the front!
  const movedFromBack = rawOrder.slice(rawOrder.length - trickMoveCount)
  const remaining = rawOrder.slice(0, rawOrder.length - trickMoveCount)
  const revealOrder = [...movedFromBack, ...remaining]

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
  }
}
