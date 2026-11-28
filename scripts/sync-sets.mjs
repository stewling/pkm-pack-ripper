#!/usr/bin/env node
/**
 * Weekly Pokémon TCG Booster Set Sync Script
 * Checks TCGdex for any newly released English physical booster sets or series,
 * resolves each set's real physical booster pack front image via TCGCSV (TCGplayer CDN),
 * updates public/catalog-sync.json, and reports newly discovered sets.
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT_DIR = path.resolve(__dirname, '..')
const DEFAULT_OUT = path.join(ROOT_DIR, 'public', 'catalog-sync.json')
const OUT_PATH = process.env.CATALOG_SYNC_PATH || DEFAULT_OUT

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

/** Verified fallback TCGplayer product IDs for sets whose group naming differs or lacks a loose pack SKU */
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

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'stewling-pkm-pack-ripper-sync/1.0' },
  })
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`)
  return res.json()
}

async function readExistingCatalog(filePath) {
  try {
    const raw = await fs.readFile(filePath, 'utf-8')
    return JSON.parse(raw)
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
    /\b(box|bundle|case|display|tin|collection|etb|trainer box|kit|deck|code card|promo|album|binder|portfolio|pin|coin|poster|build & battle|build and battle|stadium|chest|lunchbox|binder|mini tin)\b/.test(
      name,
    )
  ) {
    score -= 120
  }
  if (/\b(art set|set of|lot of|blister|3-pack|2-pack|3 pack|2 pack|checklane|hanger|pack art set)\b/.test(name)) {
    score -= 55
  }
  if (name.includes('sleeved')) {
    score -= 22
  }
  if (name.includes('1st edition') || name.includes('shadowless')) {
    score -= 5
  }
  if (/booster pack(\s*\[[^\]]+\]|\s*\([^)]+\))?$/.test(name)) {
    score += 35
  }
  if (p.imageCount && p.imageCount > 0) {
    score += 10
  }
  return score
}

async function resolveRealPackFrontUrls(sets, existingPackArtMap) {
  const packUrls = new Map(existingPackArtMap)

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
        `https://tcgplayer-cdn.tcgplayer.com/product/${FALLBACK_PACK_PRODUCT_IDS[st.id]}_in_400x400.jpg`,
      )
    }
  }

  // Fetch group products in clean parallel batches of 10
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
            `https://tcgplayer-cdn.tcgplayer.com/product/${best.productId}_in_400x400.jpg`,
          )
          return
        }
      }
      if (FALLBACK_PACK_PRODUCT_IDS[set.id]) {
        packUrls.set(
          set.id,
          `https://tcgplayer-cdn.tcgplayer.com/product/${FALLBACK_PACK_PRODUCT_IDS[set.id]}_in_400x400.jpg`,
        )
      }
    })
  }

  // Ensure hardcoded fallbacks apply for any remaining known sets
  for (const [sid, pid] of Object.entries(FALLBACK_PACK_PRODUCT_IDS)) {
    if (!packUrls.has(sid)) {
      packUrls.set(sid, `https://tcgplayer-cdn.tcgplayer.com/product/${pid}_in_400x400.jpg`)
    }
  }

  return packUrls
}

async function main() {
  const nowIso = new Date().toISOString()
  console.log(`[weekly-sync] Checking TCGdex for new booster sets at ${nowIso}...`)

  const existing = await readExistingCatalog(OUT_PATH)
  const existingSetIds = new Set((existing?.sets || []).map((s) => s.id))
  const existingDiscoveredAt = new Map(
    (existing?.sets || []).map((s) => [s.id, s.discoveredAt]),
  )
  const existingPackArtMap = new Map(
    (existing?.sets || [])
      .filter((s) => s.realPackFrontUrl)
      .map((s) => [s.id, s.realPackFrontUrl]),
  )

  const allSeries = await fetchJson(`${API_BASE}/series`)
  const boosterSeries = allSeries.filter((s) => !EXCLUDED_SERIES_IDS.has(s.id))

  boosterSeries.sort((a, b) => {
    const ia = KNOWN_SERIES_ORDER.indexOf(a.id)
    const ib = KNOWN_SERIES_ORDER.indexOf(b.id)
    if (ia === -1 && ib === -1) return b.id.localeCompare(a.id)
    if (ia === -1) return -1
    if (ib === -1) return 1
    return ia - ib
  })

  const cardChecks = await Promise.allSettled([
    fetchJson(`${API_BASE}/cards?rarity=eq:Common`),
    fetchJson(`${API_BASE}/cards?rarity=eq:Uncommon`),
    fetchJson(`${API_BASE}/cards?rarity=eq:Rare`),
    fetchJson(`${API_BASE}/cards?rarity=eq:Holo%20Rare`),
    fetchJson(`${API_BASE}/cards?rarity=eq:Ultra%20Rare`),
    fetchJson(`${API_BASE}/cards?rarity=eq:Double%20rare`),
  ])

  const imageCountBySet = new Map()
  for (const res of cardChecks) {
    if (res.status !== 'fulfilled' || !Array.isArray(res.value)) continue
    for (const c of res.value) {
      if (!c.image) continue
      const parts = c.image.split('/')
      const sid = parts.length >= 7 ? parts[5] : ''
      if (!sid) continue
      imageCountBySet.set(sid, (imageCountBySet.get(sid) || 0) + 1)
    }
  }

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
      const imgCount = imageCountBySet.get(s.id) || 0
      if (imgCount < 5) continue
      if (total < 12 && imgCount < 10) continue

      const isBrandNew = existing !== null && !existingSetIds.has(s.id)
      const entry = {
        id: s.id,
        name: s.name,
        seriesId: seriesBrief.id,
        seriesName: det.name || seriesBrief.name,
        cardCount: Math.max(total, imgCount),
        logoUrl: s.logo ? `${s.logo}.webp` : undefined,
        symbolUrl: s.symbol ? `${s.symbol}.webp` : undefined,
        discoveredAt: existingDiscoveredAt.get(s.id) || nowIso,
      }
      validSetsInSeries.push(entry)
      discoveredSets.push(entry)
      if (isBrandNew) {
        newlyAddedSets.push(entry)
      }
    }

    if (validSetsInSeries.length > 0) {
      discoveredSeries.push({
        id: seriesBrief.id,
        name: det.name || seriesBrief.name,
        logoUrl: det.logo
          ? `${det.logo}.webp`
          : seriesBrief.logo
            ? `${seriesBrief.logo}.webp`
            : undefined,
        setCount: validSetsInSeries.length,
        isDynamic: !KNOWN_SERIES_ORDER.includes(seriesBrief.id),
      })
    }
  })

  // Resolve real physical booster pack front artwork URLs for all discovered sets
  const realPackUrls = await resolveRealPackFrontUrls(discoveredSets, existingPackArtMap)
  let withRealPackArt = 0
  for (const entry of discoveredSets) {
    const url = realPackUrls.get(entry.id)
    if (url) {
      entry.realPackFrontUrl = url
      withRealPackArt += 1
    }
  }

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
    schemaVersion: 2,
    lastCheckedAt: nowIso,
    schedule: '0 0 * * 0 (Every Sunday at 00:00)',
    totalSeries: discoveredSeries.length,
    totalSets: discoveredSets.length,
    newlyAddedSetIds: Array.from(recentNewIds),
    series: discoveredSeries,
    sets: discoveredSets,
  }

  await fs.mkdir(path.dirname(OUT_PATH), { recursive: true })
  const tmpPath = `${OUT_PATH}.tmp`
  await fs.writeFile(tmpPath, JSON.stringify(catalog, null, 2) + '\n', 'utf-8')
  await fs.rename(tmpPath, OUT_PATH)

  console.log(
    `[weekly-sync] Real pack front art resolved for ${withRealPackArt} / ${discoveredSets.length} sets.`,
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
}

main().catch((err) => {
  console.error('[weekly-sync] Sync failed:', err)
  process.exitCode = 1
})
