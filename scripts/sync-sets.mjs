#!/usr/bin/env node
/**
 * Weekly Pokémon TCG Booster Set Sync Script
 * Checks TCGdex for any newly released English physical booster sets or series,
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

async function main() {
  const nowIso = new Date().toISOString()
  console.log(`[weekly-sync] Checking TCGdex for new booster sets at ${nowIso}...`)

  const existing = await readExistingCatalog(OUT_PATH)
  const existingSetIds = new Set((existing?.sets || []).map((s) => s.id))
  const existingDiscoveredAt = new Map(
    (existing?.sets || []).map((s) => [s.id, s.discoveredAt]),
  )

  const allSeries = await fetchJson(`${API_BASE}/series`)
  const boosterSeries = allSeries.filter((s) => !EXCLUDED_SERIES_IDS.has(s.id))

  // Sort: brand-new unknown series at the very top, then newest->oldest known series
  boosterSeries.sort((a, b) => {
    const ia = KNOWN_SERIES_ORDER.indexOf(a.id)
    const ib = KNOWN_SERIES_ORDER.indexOf(b.id)
    if (ia === -1 && ib === -1) return b.id.localeCompare(a.id)
    if (ia === -1) return -1
    if (ib === -1) return 1
    return ia - ib
  })

  // Fetch all cards with images in Common/Uncommon/Rare/Holo/Chase to verify a set has uploaded card art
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
        logoUrl: det.logo ? `${det.logo}.webp` : seriesBrief.logo ? `${seriesBrief.logo}.webp` : undefined,
        setCount: validSetsInSeries.length,
        isDynamic: !KNOWN_SERIES_ORDER.includes(seriesBrief.id),
      })
    }
  })

  // Keep recently added IDs for 14 days so users see a "NEW" badge on fresh sets
  const fourteenDaysMs = 14 * 24 * 60 * 60 * 1000
  const recentNewIds = new Set(
    newlyAddedSets.map((s) => s.id),
  )
  if (existing?.newlyAddedSetIds) {
    for (const prevId of existing.newlyAddedSetIds) {
      const ts = existingDiscoveredAt.get(prevId)
      if (ts && Date.now() - Date.parse(ts) < fourteenDaysMs) {
        recentNewIds.add(prevId)
      }
    }
  }

  const catalog = {
    schemaVersion: 1,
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
