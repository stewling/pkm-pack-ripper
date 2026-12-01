#!/usr/bin/env node
/**
 * Weekly Pokémon TCG Booster Set Sync & Local Asset Cacher
 * - Checks TCGdex for any newly released English physical booster sets or series
 * - Picks each set's top chase Pokémon card
 * - Resolves each set's real physical booster pack front via TCGCSV (TCGplayer CDN)
 * - Downloads & caches logos, series logos, set symbols, top chase cards, and pack covers locally
 *   into public/assets-cache/ (or ASSETS_CACHE_DIR in Docker) so nothing is loaded remotely
 * - Updates public/catalog-sync.json with local /assets-cache/... URLs
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT_DIR = path.resolve(__dirname, '..')
const DEFAULT_OUT = path.join(ROOT_DIR, 'public', 'catalog-sync.json')
const OUT_PATH = process.env.CATALOG_SYNC_PATH || DEFAULT_OUT
const ASSETS_CACHE_DIR =
  process.env.ASSETS_CACHE_DIR || path.join(path.dirname(OUT_PATH), 'assets-cache')

const API_BASE = 'https://api.tcgdex.net/v2/en'
const TCGCSV_BASE = 'https://tcgcsv.com/tcgplayer/3'

const EXCLUDED_SERIES_IDS = new Set(['misc', 'pop', 'tk', 'mc', 'tcgp'])
const EXCLUDED_SET_IDS = new Set([
  'mep', 'mee', 'svp', 'sve', 'mfb', 'swshp', 'fut2020', 'smp',
  'xyp', 'xy0', 'xya', 'bwp', 'hgssp', 'ru1', 'dpp', 'ex5.5',
  'exu', 'sp', 'bog', 'si1', 'basep', 'wp',
])
const BONUS_SUBSET_IDS = new Set([
  '30th-c', 'swsh4.5sv', 'cel25cc', 'swsh9tg', 'swsh10tg',
  'swsh11tg', 'swsh12tg', 'swsh12.5gg', 'sma',
])
const PARENT_TO_BONUS_SUBSETS = {
  '30th': ['30th-c'],
  'swsh4.5': ['swsh4.5sv'],
  cel25: ['cel25cc'],
  swsh9: ['swsh9tg'],
  swsh10: ['swsh10tg'],
  swsh11: ['swsh11tg'],
  swsh12: ['swsh12tg'],
  'swsh12.5': ['swsh12.5gg'],
  sm115: ['sma'],
}

const KNOWN_SERIES_ORDER = [
  'me', 'sv', 'swsh', 'sm', 'xy', 'bw', 'col', 'hgss',
  'pl', 'dp', 'ex', 'ecard', 'lc', 'neo', 'gym', 'base',
]

const GROUP_NAME_ALIASES = {
  base1: 'base set',
  base4: 'base set 2',
  ecard1: 'expedition',
  sv01: 'scarlet and violet base set',
  swsh1: 'sword and shield base set',
  sm1: 'sm base set',
  xy1: 'xy base set',
  bw1: 'black and white',
  me01: 'mega evolution',
  'sv03.5': '151',
  '30th': '30th celebration',
  hgss1: 'heartgold soulsilver',
  dp1: 'diamond and pearl',
  pl1: 'platinum',
  ex1: 'ruby and sapphire',
  ex6: 'firered and leafgreen',
  ex4: 'team magma vs team aqua',
}

const FALLBACK_PACK_PRODUCT_IDS = {
  sm1: 129385,
  base1: 138130,
  sv01: 476451,
  swsh1: 206028,
  me01: 644352,
  xy1: 91602,
  bw1: 98553,
  col1: 98515,
  hgss1: 98530,
  pl1: 98591,
  dp1: 98525,
  ex1: 98558,
  ecard1: 138151,
  lc: 138150,
  neo1: 138142,
  gym1: 138138,
}

const ICONIC_CHASE_CARD_BY_SET = {
  base1: 'base1-4',
  base2: 'base2-11',
  base3: 'base3-5',
  base4: 'base4-4',
  base5: 'base5-4',
  gym1: 'gym1-6',
  gym2: 'gym2-2',
  neo1: 'neo1-9',
  neo2: 'neo2-13',
  neo3: 'neo3-6',
  neo4: 'neo4-107',
  lc: 'lc-3',
  ecard1: 'ecard1-6',
  ecard2: 'ecard2-H15',
  ecard3: 'ecard3-146',
  swsh7: 'swsh7-215',
  'swsh12.5': 'swsh12.5gg-GG69',
  swsh11: 'swsh11-186',
  swsh9: 'swsh9-154',
  swsh12: 'swsh12-186',
  sv01: 'sv01-247',
  sv02: 'sv02-203',
  sv03: 'sv03-223',
  'sv03.5': 'sv03.5-199',
  sv04: 'sv04-245',
  'sv04.5': 'sv04.5-234',
  sv05: 'sv05-204',
  sv06: 'sv06-214',
  sv07: 'sv07-170',
  sv08: 'sv08-238',
  'sv08.5': 'sv08.5-161',
  sv09: 'sv09-185',
  sv10: 'sv10-231',
}

const NON_POKEMON_NAME_HINTS =
  /\b(energy|ball|switch|potion|catcher|rod|candy|shoes|vessel|stretcher|band|charm|cape|belt|helmet|stadium|orders|research|judge|gust|wind|scoop|mail|letter|radar|search|machine|capsule|device|pack|pod|ticket|pass|drum|box|trolley|board|gloves|goggles|vest|cloak|mirror|crystal|fossil|root|claw|herb|berry|center|city|tower|forest|temple|beach|peak|cave|valley|ruins|gym|lab|market|shop|factory|path|road|gate|lake|island|hill|mountain|garden|courtyard|sanctuary|arena|dojo|academy)\b/i

const ICONIC_POKEMON_BONUS =
  /\b(charizard|pikachu|umbreon|mewtwo|mew|lugia|rayquaza|gengar|giratina|eevee|dragonite|blastoise|venusaur|gardevoir|lucario|snorlax|gyarados|espeon|sylveon|arceus|dialga|palkia|ho-oh|reshiram|zekrom|xerneas|yveltal|solgaleo|lunala|zacian|zamazenta|koraidon|miraidon|greninja|garchomp|tyranitar|darkrai|latias|latios|alakazam|zapdos|articuno|moltres|entei|suicune|raikou|celebi|kyogre|groudon|deoxys|blaziken|sceptile|swampert|metagross|salamence|milotic|mimikyu|dragapult|hydreigon|zoroark|kyurem|victini|genesect|mega)\b/i

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'stewling-pkm-pack-ripper-sync/1.0' },
  })
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`)
  return res.json()
}

async function fetchRarities(rarities) {
  const results = await Promise.allSettled(
    rarities.map((r) => fetchJson(`${API_BASE}/cards?rarity=eq:${encodeURIComponent(r)}`)),
  )
  const seen = new Set()
  const out = []
  for (const res of results) {
    if (res.status !== 'fulfilled' || !Array.isArray(res.value)) continue
    for (const c of res.value) {
      if (!c.image || seen.has(c.id)) continue
      seen.add(c.id)
      out.push(c)
    }
  }
  return out
}

function getCardSetId(card) {
  const parts = (card.image || '').split('/')
  if (parts.length >= 7) return parts[5]
  const dash = (card.id || '').lastIndexOf('-')
  return dash > 0 ? card.id.slice(0, dash) : ''
}

function scoreChaseCandidate(card, tierScore) {
  let score = tierScore
  const name = card.name || ''
  if (NON_POKEMON_NAME_HINTS.test(name)) score -= 45
  if (ICONIC_POKEMON_BONUS.test(name)) score += 28
  if (/\b(ex|EX|GX|VMAX|VSTAR|V|LV\.X|PRIME|LEGEND|Shining|Gold Star|Radiant)\b/.test(name)) {
    score += 18
  }
  const num = Number.parseInt(String(card.localId || '').replace(/\D/g, ''), 10)
  if (Number.isFinite(num)) score += Math.min(10, num / 30)
  return score
}

async function readExistingCatalog(filePath) {
  try {
    return JSON.parse(await fs.readFile(filePath, 'utf-8'))
  } catch {
    return null
  }
}

function normName(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/^(me\d*\.?\d*|sv\d*\.?\d*|swsh\d*\.?\d*|sm|xy|bw|dp|pl|hgss|ex)\s*[:\-]\s*/i, '')
    .replace(/&/g, 'and')
    .replace(/é/g, 'e')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function scorePackProduct(p) {
  const name = (p.name || '').toLowerCase()
  if (!name.includes('booster pack') && !name.includes('foil pack')) return -999
  if (!p.productId) return -999

  let score = 50
  if (
    /\b(box|bundle|case|display|tin|collection|etb|trainer box|kit|deck|code card|promo|album|binder|portfolio|pin|coin|poster|build & battle|build and battle|stadium|chest|lunchbox|mini tin)\b/.test(
      name,
    )
  ) {
    score -= 120
  }
  if (/\b(art set|set of|lot of|blister|3-pack|2-pack|3 pack|2 pack|checklane|hanger|pack art set)\b/.test(name)) {
    score -= 55
  }
  if (name.includes('sleeved')) score -= 22
  if (name.includes('1st edition') || name.includes('shadowless')) score -= 5
  if (/booster pack(\s*\[[^\]]+\]|\s*\([^)]+\))?$/.test(name)) score += 35
  if (p.imageCount && p.imageCount > 0) score += 10
  return score
}

async function resolveRealPackFrontUrls(sets, existingRemoteMap) {
  const packUrls = new Map(existingRemoteMap)

  let groups = []
  try {
    const gData = await fetchJson(`${TCGCSV_BASE}/groups`)
    groups = gData.results || []
  } catch (err) {
    console.warn('[weekly-sync] Could not fetch TCGCSV groups:', err.message)
    return packUrls
  }

  const groupByNorm = new Map()
  for (const g of groups) {
    const raw = (g.name || '').toLowerCase()
    if (
      raw.includes('promo') ||
      raw.includes('gallery') ||
      raw.includes('shiny vault') ||
      raw.includes('trick or trade') ||
      raw.includes('mcdonald') ||
      raw.includes('world championship') ||
      raw.includes('classic collection')
    ) {
      continue
    }
    const k = normName(g.name)
    groupByNorm.set(k, g)
    for (const pref of [
      'scarlet and violet ',
      'sword and shield ',
      'sun and moon ',
      'black and white ',
      'xy ',
      'ex ',
      'mega evolution ',
    ]) {
      if (k.startsWith(pref) && k.length > pref.length && !groupByNorm.has(k.slice(pref.length))) {
        groupByNorm.set(k.slice(pref.length), g)
      }
    }
  }

  const setsNeedingLookup = []
  for (const st of sets) {
    if (packUrls.has(st.id)) continue
    const candidates = [
      GROUP_NAME_ALIASES[st.id] || '',
      normName(st.name),
      normName(`${st.seriesName} ${st.name}`),
    ]
    let found = null
    for (const c of candidates) {
      if (c && groupByNorm.has(c)) {
        found = groupByNorm.get(c)
        break
      }
    }
    if (!found) {
      const sn = normName(st.name)
      for (const [k, g] of groupByNorm.entries()) {
        if (sn && (k === sn || k.endsWith(` ${sn}`) || sn.endsWith(` ${k}`))) {
          found = g
          break
        }
      }
    }
    if (found) {
      setsNeedingLookup.push({ set: st, group: found })
    } else if (FALLBACK_PACK_PRODUCT_IDS[st.id]) {
      packUrls.set(
        st.id,
        `https://tcgplayer-cdn.tcgplayer.com/product/${FALLBACK_PACK_PRODUCT_IDS[st.id]}_in_1000x1000.jpg`,
      )
    }
  }

  const BATCH_SIZE = 10
  for (let i = 0; i < setsNeedingLookup.length; i += BATCH_SIZE) {
    const batch = setsNeedingLookup.slice(i, i + BATCH_SIZE)
    const results = await Promise.allSettled(
      batch.map(({ group }) => fetchJson(`${TCGCSV_BASE}/${group.groupId}/products`)),
    )
    results.forEach((res, idx) => {
      const { set } = batch[idx]
      if (res.status === 'fulfilled' && Array.isArray(res.value.results)) {
        let best = null
        let bestScore = -50
        for (const p of res.value.results) {
          const sc = scorePackProduct(p)
          if (sc > bestScore) {
            bestScore = sc
            best = p
          }
        }
        if (best?.productId) {
          packUrls.set(
            set.id,
            `https://tcgplayer-cdn.tcgplayer.com/product/${best.productId}_in_1000x1000.jpg`,
          )
          return
        }
      }
      if (FALLBACK_PACK_PRODUCT_IDS[set.id]) {
        packUrls.set(
          set.id,
          `https://tcgplayer-cdn.tcgplayer.com/product/${FALLBACK_PACK_PRODUCT_IDS[set.id]}_in_1000x1000.jpg`,
        )
      }
    })
  }

  for (const [sid, pid] of Object.entries(FALLBACK_PACK_PRODUCT_IDS)) {
    if (!packUrls.has(sid)) {
      packUrls.set(sid, `https://tcgplayer-cdn.tcgplayer.com/product/${pid}_in_1000x1000.jpg`)
    }
  }

  return packUrls
}

function sanitizeFilename(id) {
  return String(id).replace(/[^a-zA-Z0-9._-]/g, '_')
}

async function fileExistsNonEmpty(filePath) {
  try {
    const stat = await fs.stat(filePath)
    return stat.size > 20
  } catch {
    return false
  }
}

async function downloadToLocalCache(remoteUrl, subDir, filename) {
  if (!remoteUrl) return null
  const dir = path.join(ASSETS_CACHE_DIR, subDir)
  const localPath = path.join(dir, filename)
  const publicUrl = `/assets-cache/${subDir}/${filename}`

  if (await fileExistsNonEmpty(localPath)) {
    return publicUrl
  }

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await fs.mkdir(dir, { recursive: true })
      const res = await fetch(remoteUrl, {
        headers: { 'User-Agent': 'stewling-pkm-pack-ripper-sync/1.0' },
      })
      if (!res.ok) continue
      const buf = Buffer.from(await res.arrayBuffer())
      if (buf.length <= 20) continue
      const tmpPath = `${localPath}.tmp`
      await fs.writeFile(tmpPath, buf)
      await fs.rename(tmpPath, localPath)
      return publicUrl
    } catch {
      // retry once
    }
  }
  return null
}

async function runPool(tasks, concurrency = 16) {
  let cursor = 0
  const workers = Array.from({ length: Math.min(concurrency, tasks.length) }, async () => {
    while (cursor < tasks.length) {
      const idx = cursor++
      await tasks[idx]()
    }
  })
  await Promise.all(workers)
}

async function main() {
  const nowIso = new Date().toISOString()
  console.log(`[weekly-sync] Checking TCGdex & caching assets locally at ${nowIso}...`)

  const existing = await readExistingCatalog(OUT_PATH)
  const existingSetIds = new Set((existing?.sets || []).map((s) => s.id))
  const existingDiscoveredAt = new Map(
    (existing?.sets || []).map((s) => [s.id, s.discoveredAt]),
  )
  const existingRemotePackMap = new Map(
    (existing?.sets || [])
      .filter((s) => s.remotePackFrontUrl || (s.realPackFrontUrl && s.realPackFrontUrl.startsWith('http')))
      .map((s) => [s.id, s.remotePackFrontUrl || s.realPackFrontUrl]),
  )

  const [
    allSeries,
    common,
    uncommon,
    rare,
    holoRare,
    doubleRare,
    specialBonus,
    illustrationRare,
    ultraRare,
    chaseRare,
  ] = await Promise.all([
    fetchJson(`${API_BASE}/series`),
    fetchRarities(['Common']),
    fetchRarities(['Uncommon']),
    fetchRarities(['Rare']),
    fetchRarities(['Holo Rare', 'Rare Holo']),
    fetchRarities(['Double rare', 'Holo Rare V', 'Holo Rare VMAX', 'Holo Rare VSTAR']),
    fetchRarities(['ACE SPEC Rare', 'Amazing Rare', 'Radiant Rare', 'Shiny rare']),
    fetchRarities(['Illustration rare']),
    fetchRarities([
      'Ultra Rare',
      'Full Art Trainer',
      'Shiny Ultra Rare',
      'Mega Attack Rare',
      'Rare PRIME',
      'Rare Holo LV.X',
    ]),
    fetchRarities([
      'Special illustration rare',
      'Hyper rare',
      'Secret Rare',
      'Mega Hyper Rare',
      'Black White Rare',
      'LEGEND',
    ]),
  ])

  // Compute image counts per set AND top chase card per set
  const imageCountBySet = new Map()
  const bestChaseBySet = new Map()
  const cardById = new Map()

  const weightedPools = [
    [chaseRare, 100],
    [illustrationRare, 92],
    [ultraRare, 86],
    [doubleRare, 76],
    [holoRare, 68],
    [specialBonus, 64],
    [rare, 50],
    [uncommon, 20],
    [common, 10],
  ]

  for (const [pool, tierScore] of weightedPools) {
    for (const c of pool) {
      if (!c.image) continue
      cardById.set(c.id, c)
      const sid = getCardSetId(c)
      if (!sid) continue
      imageCountBySet.set(sid, (imageCountBySet.get(sid) || 0) + 1)
      const score = scoreChaseCandidate(c, tierScore)
      const prev = bestChaseBySet.get(sid)
      if (!prev || score > prev.score) {
        bestChaseBySet.set(sid, { score, imageUrl: `${c.image}/high.webp` })
      }
    }
  }

  for (const [setId, cardId] of Object.entries(ICONIC_CHASE_CARD_BY_SET)) {
    const match = cardById.get(cardId)
    if (match?.image) {
      bestChaseBySet.set(setId, { score: 999, imageUrl: `${match.image}/high.webp` })
    }
  }

  const boosterSeries = allSeries.filter((s) => !EXCLUDED_SERIES_IDS.has(s.id))
  boosterSeries.sort((a, b) => {
    const ia = KNOWN_SERIES_ORDER.indexOf(a.id)
    const ib = KNOWN_SERIES_ORDER.indexOf(b.id)
    if (ia === -1 && ib === -1) return b.id.localeCompare(a.id)
    if (ia === -1) return -1
    if (ib === -1) return 1
    return ia - ib
  })

  const seriesDetails = await Promise.allSettled(
    boosterSeries.map((s) => fetchJson(`${API_BASE}/series/${encodeURIComponent(s.id)}`)),
  )

  const discoveredSeries = []
  const discoveredSets = []
  const newlyAddedSets = []

  boosterSeries.forEach((seriesBrief, idx) => {
    const detRes = seriesDetails[idx]
    if (detRes.status !== 'fulfilled' || !Array.isArray(detRes.value.sets)) return
    const det = detRes.value

    const validSetsInSeries = []
    for (const s of [...det.sets].reverse()) {
      if (EXCLUDED_SET_IDS.has(s.id) || BONUS_SUBSET_IDS.has(s.id)) continue
      const total = s.cardCount?.total || 0
      const bonusIds = PARENT_TO_BONUS_SUBSETS[s.id] || []
      const imgCount =
        (imageCountBySet.get(s.id) || 0) +
        bonusIds.reduce((sum, b) => sum + (imageCountBySet.get(b) || 0), 0)
      if (imgCount < 5) continue
      if (total < 12 && imgCount < 10) continue

      const isBrandNew = existing !== null && !existingSetIds.has(s.id)
      const remoteChaseUrl =
        bestChaseBySet.get(s.id)?.imageUrl ||
        bonusIds.map((b) => bestChaseBySet.get(b)?.imageUrl).find(Boolean)

      const entry = {
        id: s.id,
        name: s.name,
        seriesId: seriesBrief.id,
        seriesName: det.name || seriesBrief.name,
        cardCount: Math.max(total, imgCount),
        remoteLogoUrl: s.logo ? `${s.logo}.webp` : undefined,
        remoteSymbolUrl: s.symbol ? `${s.symbol}.webp` : undefined,
        remoteChaseCardUrl: remoteChaseUrl,
        discoveredAt: existingDiscoveredAt.get(s.id) || nowIso,
      }
      validSetsInSeries.push(entry)
      discoveredSets.push(entry)
      if (isBrandNew) newlyAddedSets.push(entry)
    }

    if (validSetsInSeries.length > 0) {
      discoveredSeries.push({
        id: seriesBrief.id,
        name: det.name || seriesBrief.name,
        remoteLogoUrl: det.logo
          ? `${det.logo}.webp`
          : seriesBrief.logo
            ? `${seriesBrief.logo}.webp`
            : undefined,
        setCount: validSetsInSeries.length,
        isDynamic: !KNOWN_SERIES_ORDER.includes(seriesBrief.id),
      })
    }
  })

  // Resolve real pack front remote URLs via TCGCSV
  const realPackUrls = await resolveRealPackFrontUrls(discoveredSets, existingRemotePackMap)
  for (const entry of discoveredSets) {
    const url = realPackUrls.get(entry.id)
    if (url) entry.remotePackFrontUrl = url
  }

  // Download & cache ALL series logos, set logos, set symbols, chase cards, and real pack fronts locally!
  const downloadTasks = []
  let cachedCounts = { seriesLogos: 0, logos: 0, symbols: 0, chase: 0, packs: 0 }

  for (const ser of discoveredSeries) {
    if (ser.remoteLogoUrl) {
      downloadTasks.push(async () => {
        const local = await downloadToLocalCache(
          ser.remoteLogoUrl,
          'series-logos',
          `${sanitizeFilename(ser.id)}.webp`,
        )
        ser.logoUrl = local || ser.remoteLogoUrl
        if (local) cachedCounts.seriesLogos += 1
      })
    }
  }

  for (const entry of discoveredSets) {
    const safeId = sanitizeFilename(entry.id)

    if (entry.remoteLogoUrl) {
      downloadTasks.push(async () => {
        const local = await downloadToLocalCache(entry.remoteLogoUrl, 'logos', `${safeId}.webp`)
        if (local) {
          entry.logoUrl = local
          cachedCounts.logos += 1
        }
      })
    } else if (fs.existsSync(path.join(ASSETS_CACHE_DIR, 'logos', `${safeId}.webp`))) {
      entry.logoUrl = `/assets-cache/logos/${safeId}.webp`
      cachedCounts.logos += 1
    }

    if (entry.remoteSymbolUrl) {
      downloadTasks.push(async () => {
        const local = await downloadToLocalCache(entry.remoteSymbolUrl, 'symbols', `${safeId}.webp`)
        if (local) {
          entry.symbolUrl = local
          cachedCounts.symbols += 1
        }
      })
    } else if (fs.existsSync(path.join(ASSETS_CACHE_DIR, 'symbols', `${safeId}.webp`))) {
      entry.symbolUrl = `/assets-cache/symbols/${safeId}.webp`
      cachedCounts.symbols += 1
    }

    if (entry.remoteChaseCardUrl) {
      downloadTasks.push(async () => {
        const local = await downloadToLocalCache(entry.remoteChaseCardUrl, 'chase', `${safeId}.webp`)
        entry.chaseCardUrl = local || entry.remoteChaseCardUrl
        if (local) cachedCounts.chase += 1
      })
    }

    if (entry.remotePackFrontUrl) {
      downloadTasks.push(async () => {
        const local = await downloadToLocalCache(entry.remotePackFrontUrl, 'packs', `${safeId}.jpg`)
        entry.realPackFrontUrl = local || entry.remotePackFrontUrl
        if (local) cachedCounts.packs += 1
      })
    }

    if (fs.existsSync(path.join(ASSETS_CACHE_DIR, 'etbs', `${safeId}.webp`))) {
      entry.etbArtUrl = `/assets-cache/etbs/${safeId}.webp`
    }
  }

  await runPool(downloadTasks, 16)

  const fourteenDaysMs = 14 * 24 * 60 * 60 * 1000
  const recentNewIds = new Set(newlyAddedSets.map((s) => s.id))
  if (existing?.newlyAddedSetIds) {
    for (const prevId of existing.newlyAddedSetIds) {
      const ts = existingDiscoveredAt.get(prevId)
      if (ts && Date.now() - Date.parse(ts) < fourteenDaysMs) {
        recentNewIds.add(prevId)
      }
    }
  }

  const catalog = {
    schemaVersion: 3,
    lastCheckedAt: nowIso,
    schedule: '0 0 * * 0 (Every Sunday at 00:00)',
    totalSeries: discoveredSeries.length,
    totalSets: discoveredSets.length,
    newlyAddedSetIds: Array.from(recentNewIds),
    series: discoveredSeries.map(({ remoteLogoUrl: _r, ...rest }) => rest),
    sets: discoveredSets.map(
      ({ remoteLogoUrl: _rl, remoteSymbolUrl: _rs, remoteChaseCardUrl: _rc, ...rest }) => rest,
    ),
  }

  await fs.mkdir(path.dirname(OUT_PATH), { recursive: true })
  const tmpPath = `${OUT_PATH}.tmp`
  await fs.writeFile(tmpPath, JSON.stringify(catalog, null, 2) + '\n', 'utf-8')
  await fs.rename(tmpPath, OUT_PATH)

  console.log(
    `[weekly-sync] Cached locally -> packs: ${cachedCounts.packs}/${discoveredSets.length}, chase cards: ${cachedCounts.chase}/${discoveredSets.length}, set logos: ${cachedCounts.logos}, symbols: ${cachedCounts.symbols}, series logos: ${cachedCounts.seriesLogos}/${discoveredSeries.length}`,
  )
  if (newlyAddedSets.length > 0) {
    console.log(
      `[weekly-sync] Found ${newlyAddedSets.length} NEW booster set(s): ${newlyAddedSets.map((s) => `${s.name} (${s.id})`).join(', ')}`,
    )
  } else {
    console.log(
      `[weekly-sync] Up to date (${discoveredSets.length} booster sets across ${discoveredSeries.length} series). No new sets found.`,
    )
  }

  // Also sync current sealed single booster pack selling prices (GBP) into pack-prices.json
  await syncSealedPackPrices(discoveredSets, nowIso)
}

const PROMO_PACK_PRICE_LOOKUPS = {
  tt24: { groupId: 23561, pid: 579930 },
  tt23: { groupId: 23266, pid: 505945 },
  tt22: { groupId: 3179, pid: 280301 },
  mc24: { groupId: 24163, pid: 615609 },
  mc23: { groupId: 23306, pid: 516527 },
  mc22: { groupId: 3150, pid: 282530 },
  mc21: { groupId: 2782, pid: 232748 },
  gm21: { groupId: 2374, pid: 232770 },
  gm19: { groupId: 2374, pid: 190359 },
  fpi1: { groupId: 24584, pid: 694977 },
  fpi2: { groupId: 24584, pid: 701484 },
  fpi3: { groupId: 24584, pid: 701485 },
  fpp21: { groupId: 2776, pid: 231306 },
  pop1: { groupId: 1422, pid: 141227 },
  pop2: { groupId: 1447, pid: 141228 },
  pop3: { groupId: 1442, pid: 190532 },
  pop4: { groupId: 1452, pid: 190533 },
  pop5: { groupId: 1439, pid: 190534 },
  pop6: { groupId: 1432, pid: 141229 },
  pop7: { groupId: 1414, pid: 190535 },
  pop8: { groupId: 1450, pid: 190536 },
  pop9: { groupId: 1446, pid: 190537 },
}

async function fetchLiveUsdToGbpRate() {
  try {
    const res = await fetchJson('https://open.er-api.com/v6/latest/USD')
    const gbp = res?.rates?.GBP
    if (typeof gbp === 'number' && gbp > 0.3 && gbp < 2) {
      return gbp
    }
  } catch {
    // Fall back cleanly if FX API is unreachable
  }
  return 0.763
}

async function syncSealedPackPrices(discoveredSets, nowIso) {
  const pricesOutPath =
    process.env.PACK_PRICES_PATH || path.resolve(path.dirname(OUT_PATH), 'pack-prices.json')
  const USD_TO_GBP = await fetchLiveUsdToGbpRate()

  let existingUsdPrices = {}
  let existingPrices = {}
  try {
    const raw = await fs.readFile(pricesOutPath, 'utf-8')
    const parsed = JSON.parse(raw)
    if (parsed?.todayUsdBySet && typeof parsed.todayUsdBySet === 'object') {
      existingUsdPrices = { ...parsed.todayUsdBySet }
    }
    if (parsed?.todayGbpBySet && typeof parsed.todayGbpBySet === 'object') {
      existingPrices = { ...parsed.todayGbpBySet }
    }
  } catch {
    // First run
  }

  let groups = []
  try {
    const res = await fetchJson(`${TCGCSV_BASE}/groups`)
    groups = res.results || []
  } catch (err) {
    console.warn('[weekly-sync] Skipping pack price sync (TCGCSV groups unreachable):', err.message)
    return
  }

  const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
  const groupCache = new Map()
  async function getGroupData(groupId) {
    if (groupCache.has(groupId)) return groupCache.get(groupId)
    const [prodsRes, pricesRes] = await Promise.all([
      fetchJson(`${TCGCSV_BASE}/${groupId}/products`).catch(() => ({ results: [] })),
      fetchJson(`${TCGCSV_BASE}/${groupId}/prices`).catch(() => ({ results: [] })),
    ])
    const priceByPid = new Map()
    for (const p of pricesRes.results || []) {
      const val = p.marketPrice ?? p.midPrice ?? p.lowPrice ?? null
      if (typeof val === 'number' && val > 0 && !priceByPid.has(p.productId)) {
        priceByPid.set(p.productId, val)
      }
    }
    const data = { prods: prodsRes.results || [], priceByPid }
    groupCache.set(groupId, data)
    return data
  }

  const updatedUsdPrices = { ...existingUsdPrices }
  const updatedPrices = { ...existingPrices }
  let refreshedCount = 0

  // 1. Sync all 22 Promo & Mini-Pack sealed prices
  for (const [setId, info] of Object.entries(PROMO_PACK_PRICE_LOOKUPS)) {
    try {
      const { priceByPid } = await getGroupData(info.groupId)
      const usd = priceByPid.get(info.pid)
      if (typeof usd === 'number' && usd > 0) {
        updatedUsdPrices[setId] = Math.round(usd * 100) / 100
        updatedPrices[setId] = Math.round(usd * USD_TO_GBP * 100) / 100
        refreshedCount++
      }
    } catch {
      // Keep previous price
    }
  }

  // 2. Sync all expansion booster pack sealed prices in batches of 8
  const priceOverrides = {
    base1: 'base set',
    base2: 'jungle',
    base3: 'fossil',
    base4: 'base set 2',
    base5: 'team rocket',
    ecard1: 'expedition',
    ecard2: 'aquapolis',
    ecard3: 'skyridge',
    lc: 'legendary collection',
    ex1: 'ruby and sapphire',
    ex6: 'firered and leafgreen',
    ex16: 'power keepers',
    hgss1: 'heartgold soulsilver',
    col1: 'call of legends',
    bw1: 'black and white',
    dv1: 'dragon vault',
    xy1: 'xy base set',
    dc1: 'double crisis',
    g1: 'generations',
    sm1: 'sm base set',
    sm115: 'hidden fates',
    det1: 'detective pikachu',
    swsh1: 'swsh01 sword shield base set',
    'swsh3.5': 'champions path',
    'swsh4.5': 'shining fates',
    cel25: 'celebrations',
    'swsh10.5': 'pokemon go',
    'swsh12.5': 'crown zenith',
    sv01: 'sv01 scarlet violet base set',
    'sv03.5': 'sv scarlet violet 151',
    'sv04.5': 'sv paldean fates',
    'sv06.5': 'sv shrouded fable',
    'sv08.5': 'sv prismatic evolutions',
    'sv10.5b': 'sv black bolt',
    'sv10.5w': 'sv white flare',
    '30th': 'me 30th celebration',
  }

  const findGroup = (s) => {
    const target = priceOverrides[s.id] || GROUP_NAME_ALIASES[s.id] || norm(s.name)
    let match = groups.find((g) => norm(g.name) === target)
    if (!match) {
      match = groups.find((g) => {
        const gn = norm(g.name)
        return gn.endsWith(target) || gn.includes(target)
      })
    }
    return match || null
  }

  for (let i = 0; i < discoveredSets.length; i += 8) {
    const batch = discoveredSets.slice(i, i + 8)
    await Promise.all(
      batch.map(async (s) => {
        const g = findGroup(s)
        if (!g) return
        try {
          const { prods, priceByPid } = await getGroupData(g.groupId)
          const candidates = prods.filter((p) => {
            const nm = p.name || ''
            if (!/booster pack/i.test(nm)) return false
            if (/box|case|bundle|display|art set|lot|set of|blister|3-pack|2-pack|6-pack|checklane|tin|collection|code card|sleeve/i.test(nm)) {
              return false
            }
            return priceByPid.has(p.productId)
          })
          candidates.sort((a, b) => {
            const sc = (nm) =>
              (/unlimited/i.test(nm) ? 20 : 0) -
              (/1st edition|first edition|shadowless|heavy|long crimp/i.test(nm) ? 30 : 0) +
              (/^[^[]+$/.test(nm) ? 5 : 0)
            return sc(b.name) - sc(a.name)
          })
          const chosen =
            candidates[0] ||
            prods.find(
              (p) =>
                /sleeved booster pack/i.test(p.name || '') &&
                !/case|art set|box|bundle/i.test(p.name || '') &&
                priceByPid.has(p.productId),
            )
          if (chosen) {
            const usd = priceByPid.get(chosen.productId)
            if (typeof usd === 'number' && usd > 0) {
              updatedUsdPrices[s.id] = Math.round(usd * 100) / 100
              updatedPrices[s.id] = Math.round(usd * USD_TO_GBP * 100) / 100
              refreshedCount++
            }
          }
        } catch {
          // Keep previous price
        }
      }),
    )
  }

  const outPayload = {
    updatedAt: nowIso,
    currency: 'GBP',
    usdToGbpRate: USD_TO_GBP,
    source: 'TCGplayer sealed booster pack market prices via TCGCSV (live USD→GBP conversion)',
    todayUsdBySet: updatedUsdPrices,
    todayGbpBySet: updatedPrices,
  }
  const tmpPricesPath = `${pricesOutPath}.tmp`
  await fs.writeFile(tmpPricesPath, JSON.stringify(outPayload, null, 2) + '\n', 'utf-8')
  await fs.rename(tmpPricesPath, pricesOutPath)
  console.log(
    `[weekly-sync] Synced live sealed pack prices -> ${refreshedCount} sets updated (${Object.keys(updatedPrices).length} total in pack-prices.json)`,
  )
}

main().catch((err) => {
  console.error('[weekly-sync] Sync failed:', err)
  process.exitCode = 1
})
