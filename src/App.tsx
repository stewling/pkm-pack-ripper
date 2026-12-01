import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import confetti from 'canvas-confetti'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpCircle,
  BookMarked,
  Briefcase,
  CalendarClock,
  Coins,
  Crosshair,
  LayoutGrid,
  Package,
  Palette,
  RefreshCw,
  Sparkles,
  Store,
  Sun,
  TrendingUp,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import {
  ensureAllBoosterSets,
  ensureCardPools,
  generateStandardBoosterPack,
} from './lib/tcgdex'
import {
  STEWLING_SET_OPTION,
  type BoosterSeriesConfig,
  type BoosterSetOption,
} from './lib/seriesCatalog'
import {
  formatSyncDate,
  getLastBrowserSyncTime,
  getNextSundayMidnight,
  isDueForSundaySync,
  recordBrowserSyncTime,
  scheduleSundayMidnightCheck,
} from './lib/weeklySync'
import {
  clearBinderCookies,
  getOrCreateUserCookieId,
  loadBinderFromCookies,
  loadPacksRippedFromCookie,
  saveBinderToCookies,
  savePacksRippedToCookie,
} from './lib/cookieBinder'
import {
  applyThemeToDocument,
  getThemeById,
  loadThemeFromCookie,
  saveThemeToCookie,
  type ThemeId,
} from './lib/themes'
import { soundEngine } from './lib/sound'
import type {
  GeneratedPack,
  PackCard,
  PackTrickMode,
  PoolStats,
  SavedBinderEntry,
} from './types'
import { PackSelector, type PackOpenQty } from './components/PackSelector'
import { FoilBoosterPack } from './components/FoilBoosterPack'
import { PackTrickStage } from './components/PackTrickStage'
import { CardRevealStage } from './components/CardRevealStage'
import { PackSummary } from './components/PackSummary'
import {
  MultiPackSummary,
  type MultiPackBatchResult,
} from './components/MultiPackSummary'
import { BinderModal } from './components/BinderModal'
import { CardInspectModal } from './components/CardInspectModal'
import { FormulaModal } from './components/FormulaModal'
import { ThemeModal } from './components/ThemeModal'
import { SetChaseModal } from './components/SetChaseModal'
import { ensurePackPricesLoaded, formatGbp, getPackPricingGbp } from './lib/packPricing'
import { ensureExchangeRatesLoaded, formatUsdAsGbp, usdToGbp } from './lib/currency'
import {
  extractPackArtworkAmbient,
  getPackFallbackAmbient,
  type AmbientPalette,
} from './lib/ambientColor'
import { AuthModal } from './components/AuthModal'
import { ShopShell } from './components/shop/ShopShell'
import { PersonalCollectionPage } from './components/PersonalCollectionPage'
import {
  loadPersonalCollection,
  savePersonalCollection,
  type PersonalCollectionState,
} from './lib/personalBinder'
import {
  clearCloudBinder,
  getCurrentAuthUser,
  isSupabaseConfigured,
  loadCloudBinder,
  loadCloudShopSave,
  mergeBinderEntries,
  saveCloudShopSave,
  subscribeToAuthChanges,
  syncBinderCardsToCloud,
} from './lib/supabase'
import {
  advanceShopDay,
  attemptHaggleCounterListing,
  bulkQuickSellLowValue,
  buyCounterListing,
  buySealedPacks,
  canWorkTradeShowShift,
  crackGradedSlab,
  createInitialShopState,
  depositRippedPackCards,
  generateDailyCounterListings,
  getShopNetWorthGbp,
  getShopRank,
  listItemInDisplayCase,
  openSealedProductIntoPacks,
  purchaseShopUpgrade,
  quickSellItem,
  respondToBuyerOffer,
  revealCompletedAceOrder,
  submitItemToAceGrading,
  unlistItemFromDisplayCase,
  workTradeShowShift,
} from './lib/shopEngine'
import { clearLocalShopSave, loadLocalShopSave, saveLocalShopSave } from './lib/shopStorage'
import type {
  AceLabelStyle,
  AceServiceTier,
  AppMode,
  AuthUserSummary,
  MorningReport,
  ShopInventoryItem,
  ShopSaveState,
  ShopTab,
  ShopUpgradesState,
} from './types/shop'

type Stage =
  | 'selector'
  | 'sealed'
  | 'pack-trick'
  | 'revealing'
  | 'summary'
  | 'batch-opening'
  | 'batch-summary'

interface SessionCostStats {
  packsOpened: number
  todayCostGbp: number
  releaseRrpGbp: number
  pulledValueGbp: number
}

interface ActiveChaseHunt {
  setOption: BoosterSetOption
  targetCard: PackCard
  packsAttempted: number
  todaySpentGbp: number
  rrpSpentGbp: number
  foundInPack: number | null
}

interface ActiveBoxSession {
  setOption: BoosterSetOption
  totalPacks: 9 | 36
  modeLabel: string
  openedPacks: GeneratedPack[]
}

const SESSION_STATS_KEY = 'stewling_session_cost_v3'

function loadSessionCostStats(): SessionCostStats {
  try {
    const raw = sessionStorage.getItem(SESSION_STATS_KEY)
    if (!raw) return { packsOpened: 0, todayCostGbp: 0, releaseRrpGbp: 0, pulledValueGbp: 0 }
    const parsed = JSON.parse(raw) as Partial<SessionCostStats>
    return {
      packsOpened:
        typeof parsed.packsOpened === 'number' && parsed.packsOpened > 0 ? parsed.packsOpened : 0,
      todayCostGbp:
        typeof parsed.todayCostGbp === 'number' && parsed.todayCostGbp > 0
          ? parsed.todayCostGbp
          : 0,
      releaseRrpGbp:
        typeof parsed.releaseRrpGbp === 'number' && parsed.releaseRrpGbp > 0
          ? parsed.releaseRrpGbp
          : 0,
      pulledValueGbp:
        typeof parsed.pulledValueGbp === 'number' && parsed.pulledValueGbp > 0
          ? parsed.pulledValueGbp
          : 0,
    }
  } catch {
    return { packsOpened: 0, todayCostGbp: 0, releaseRrpGbp: 0, pulledValueGbp: 0 }
  }
}

export const App: React.FC = () => {
  const [stage, setStage] = useState<Stage>('selector')
  const [allSets, setAllSets] = useState<BoosterSetOption[]>([])
  const [seriesList, setSeriesList] = useState<BoosterSeriesConfig[]>([])
  const [selectedSet, setSelectedSet] = useState<BoosterSetOption>(STEWLING_SET_OPTION)
  const [packQty, setPackQty] = useState<PackOpenQty>(1)
  const [trickMode, setTrickMode] = useState<PackTrickMode>('modern')
  const [pack, setPack] = useState<GeneratedPack | null>(null)
  const [packKey, setPackKey] = useState(0)
  const [batchProgress, setBatchProgress] = useState<{
    current: number
    total: number
    setName: string
    modeLabel: string
  } | null>(null)
  const [batchResult, setBatchResult] = useState<MultiPackBatchResult | null>(null)
  const [activeBoxSession, setActiveBoxSession] = useState<ActiveBoxSession | null>(null)

  const [poolStats, setPoolStats] = useState<PoolStats | null>(null)
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [lastCheckedAt, setLastCheckedAt] = useState<Date | null>(() => getLastBrowserSyncTime())
  const [newlyDiscoveredNames, setNewlyDiscoveredNames] = useState<string[]>([])
  const [loadingText, setLoadingText] = useState('Connecting to live Pokémon TCG catalog…')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const [muted, setMuted] = useState(false)
  const [userCookieId] = useState<string>(() => getOrCreateUserCookieId())
  const [binder, setBinder] = useState<SavedBinderEntry[]>(() => loadBinderFromCookies())
  const [packsRipped, setPacksRipped] = useState<number>(() => loadPacksRippedFromCookie())
  const [sessionStats, setSessionStats] = useState<SessionCostStats>(() => loadSessionCostStats())
  const [showBinder, setShowBinder] = useState(false)
  const [showFormula, setShowFormula] = useState(false)
  const [chasePreviewSet, setChasePreviewSet] = useState<BoosterSetOption | null>(null)
  const [activeHunt, setActiveHunt] = useState<ActiveChaseHunt | null>(null)
  const [ambientAura, setAmbientAura] = useState<AmbientPalette | null>(null)

  useEffect(() => {
    let cancelled = false
    if (stage === 'sealed') {
      setAmbientAura(getPackFallbackAmbient(selectedSet))
      const artUrl = selectedSet.officialPackArtUrl || selectedSet.featuredCardImageUrl
      if (artUrl) {
        void extractPackArtworkAmbient(artUrl).then((extracted) => {
          if (!cancelled && extracted) setAmbientAura(extracted)
        })
      }
    } else if (stage === 'selector' || stage === 'summary' || stage === 'batch-summary') {
      setAmbientAura(null)
    }
    return () => {
      cancelled = true
    }
  }, [stage, selectedSet])

  const [showThemes, setShowThemes] = useState(false)
  const [themeId, setThemeId] = useState<ThemeId>(() => loadThemeFromCookie())
  const [inspectedCard, setInspectedCard] = useState<PackCard | null>(null)
  const [showScrollTop, setShowScrollTop] = useState(false)

  // App Mode (Free Rip vs Card Shop & Stewling Grading Simulator) + Supabase Account State
  const [appMode, setAppMode] = useState<AppMode>('free-rip')
  const [authUser, setAuthUser] = useState<AuthUserSummary | null>(null)
  const [showAuthModal, setShowAuthModal] = useState(false)
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle')

  const [shopState, setShopState] = useState<ShopSaveState>(() => {
    const local = loadLocalShopSave()
    return local || createInitialShopState([])
  })
  const [personalCollection, setPersonalCollection] = useState<PersonalCollectionState>(() =>
    loadPersonalCollection(),
  )
  const [shopTab, setShopTab] = useState<ShopTab>('buy')
  const [counterLoading, setCounterLoading] = useState(false)
  const [shopToast, setShopToast] = useState<string | null>(null)
  const [morningReport, setMorningReport] = useState<MorningReport | null>(null)
  const [revealedSlabItem, setRevealedSlabItem] = useState<ShopInventoryItem | null>(null)
  const [shopUpgradesOpen, setShopUpgradesOpen] = useState(false)
  const [activeShopRipPackId, setActiveShopRipPackId] = useState<string | null>(null)
  const toastTimerRef = useRef<number | null>(null)

  const showShopToast = useCallback((msg: string) => {
    setShopToast(msg)
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    toastTimerRef.current = window.setTimeout(() => setShopToast(null), 3800)
  }, [])

  // Persist Shop Save locally whenever it changes
  useEffect(() => {
    saveLocalShopSave(shopState)
  }, [shopState])

  // Persist Personal Collection 10-page 3x3 Binder locally whenever it changes
  useEffect(() => {
    savePersonalCollection(personalCollection)
  }, [personalCollection])

  // Populate initial daily distributor stock, deals & movers once official sets finish loading
  // Also enforce real ETB box art & Booster Box availability on any existing cached allocation
  useEffect(() => {
    if (allSets.length === 0) return
    const setMap = new Map(allSets.map((s) => [s.id, s]))
    setShopState((prev) => {
      const hasStock =
        Array.isArray(prev.dailyDistributorStock) && prev.dailyDistributorStock.length > 0
      if (!hasStock || prev.dailyMovers.length === 0) {
        const seeded = createInitialShopState(allSets)
        return {
          ...prev,
          dailyMovers: prev.dailyMovers.length > 0 ? prev.dailyMovers : seeded.dailyMovers,
          dailyDeals: seeded.dailyDeals,
          dailyDistributorStock: seeded.dailyDistributorStock,
        }
      }

      let changed = false
      const sanitizedStock = prev.dailyDistributorStock!.map((alloc) => {
        const st = setMap.get(alloc.setId)
        if (!st) return alloc
        const nextEtbs = st.etbArtUrl ? alloc.etbsLeft : 0
        const nextBoxes = st.hasBoosterBox ? alloc.boxesLeft : 0
        const nextSingles =
          nextEtbs === 0 && nextBoxes === 0 && alloc.singlePacksLeft === 0
            ? 5
            : alloc.singlePacksLeft
        if (
          nextEtbs !== alloc.etbsLeft ||
          nextBoxes !== alloc.boxesLeft ||
          nextSingles !== alloc.singlePacksLeft
        ) {
          changed = true
          return {
            ...alloc,
            singlePacksLeft: nextSingles,
            etbsLeft: nextEtbs,
            boxesLeft: nextBoxes,
          }
        }
        return alloc
      })

      const hydratedInventory = prev.inventory.map((it) => {
        if (it.sealedFormat === 'etb' && !it.etbArtUrl) {
          const st = setMap.get(it.setId)
          if (st?.etbArtUrl) {
            changed = true
            return { ...it, etbArtUrl: st.etbArtUrl }
          }
        }
        return it
      })

      if (!changed) return prev
      return {
        ...prev,
        dailyDistributorStock: sanitizedStock,
        inventory: hydratedInventory,
      }
    })
  }, [allSets])

  // Generate fresh Daily Singles & Slabs Counter when viewing Shop Mode on a new day
  useEffect(() => {
    if (appMode !== 'shop-sim' || allSets.length === 0) return
    if (shopState.dailyCounterGeneratedForDay === shopState.day && shopState.dailyCounter.length > 0) {
      return
    }
    let cancelled = false
    setCounterLoading(true)
    void generateDailyCounterListings(
      allSets,
      shopState.day,
      shopState.dailyMovers,
      shopState.cashGbp,
    )
      .then((listings) => {
        if (cancelled) return
        setShopState((prev) => {
          if (prev.day !== shopState.day) return prev
          return {
            ...prev,
            dailyCounter: listings,
            dailyCounterGeneratedForDay: prev.day,
          }
        })
      })
      .finally(() => {
        if (!cancelled) setCounterLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [
    appMode,
    allSets,
    shopState.day,
    shopState.dailyCounterGeneratedForDay,
    shopState.dailyCounter.length,
    shopState.dailyMovers,
    shopState.cashGbp,
  ])

  // Supabase Auth Hydration & Cloud Merge
  const syncAllToCloud = useCallback(
    async (userId: string, curBinder: SavedBinderEntry[], curPacks: number, curShop: ShopSaveState) => {
      if (!isSupabaseConfigured) return
      setCloudSyncStatus('syncing')
      const [okBinder, okShop] = await Promise.all([
        syncBinderCardsToCloud(userId, curBinder, curPacks),
        saveCloudShopSave(userId, curShop, getShopNetWorthGbp(curShop)),
      ])
      setCloudSyncStatus(okBinder && okShop ? 'synced' : 'error')
    },
    [],
  )

  const hydrateFromCloud = useCallback(
    async (user: AuthUserSummary) => {
      setCloudSyncStatus('syncing')
      try {
        const [cloudBinder, cloudShop] = await Promise.all([
          loadCloudBinder(user.id),
          loadCloudShopSave(user.id),
        ])

        let mergedBinder = binder
        let mergedPacks = packsRipped
        if (cloudBinder) {
          mergedBinder = mergeBinderEntries(binder, cloudBinder.entries)
          mergedPacks = Math.max(packsRipped, cloudBinder.packsOpened)
          setBinder(mergedBinder)
          setPacksRipped(mergedPacks)
          saveBinderToCookies(mergedBinder)
          savePacksRippedToCookie(mergedPacks)
        }

        let resolvedShop = shopState
        if (cloudShop && cloudShop.lastUpdatedAt >= shopState.lastUpdatedAt) {
          resolvedShop = cloudShop
          setShopState(cloudShop)
          saveLocalShopSave(cloudShop)
        }

        await syncAllToCloud(user.id, mergedBinder, mergedPacks, resolvedShop)
      } catch {
        setCloudSyncStatus('error')
      }
    },
    [binder, packsRipped, shopState, syncAllToCloud],
  )

  useEffect(() => {
    if (!isSupabaseConfigured) return
    let active = true
    void getCurrentAuthUser().then((u) => {
      if (!active || !u) return
      setAuthUser(u)
      void hydrateFromCloud(u)
    })
    const unsub = subscribeToAuthChanges((u) => {
      if (!active) return
      setAuthUser(u)
    })
    return () => {
      active = false
      unsub()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Debounced cloud auto-sync when signed in and binder/shop updates
  useEffect(() => {
    if (!authUser || !isSupabaseConfigured) return
    const timer = window.setTimeout(() => {
      void syncAllToCloud(authUser.id, binder, packsRipped, shopState)
    }, 1800)
    return () => window.clearTimeout(timer)
  }, [authUser, binder, packsRipped, shopState, syncAllToCloud])

  const requestSeqRef = useRef(0)
  const knownSetIdsRef = useRef<Set<string>>(new Set())
  const scrollContainerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    applyThemeToDocument(themeId)
    saveThemeToCookie(themeId)
  }, [themeId])

  useEffect(() => {
    const el = scrollContainerRef.current
    if (!el) return
    const onScroll = () => {
      setShowScrollTop(el.scrollTop > 260)
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [])

  const activeThemeDef = useMemo(() => getThemeById(themeId), [themeId])
  const nextSundayText = useMemo(() => formatSyncDate(getNextSundayMidnight()), [lastCheckedAt])

  const syncCatalog = useCallback(async (forceRefresh: boolean) => {
    try {
      const [catalog, pools] = await Promise.all([
        ensureAllBoosterSets(forceRefresh),
        ensureCardPools(),
        ensurePackPricesLoaded(),
        ensureExchangeRatesLoaded(),
      ])

      const prevIds = knownSetIdsRef.current
      const foundNewNames: string[] = []
      if (prevIds.size > 0) {
        for (const st of catalog.sets) {
          if (!prevIds.has(st.id)) {
            foundNewNames.push(st.name)
          }
        }
      }

      const newlyTagged = catalog.sets.map((st) =>
        foundNewNames.includes(st.name) ? { ...st, isNew: true } : st,
      )

      knownSetIdsRef.current = new Set(catalog.sets.map((s) => s.id))
      setPoolStats(pools.stats)
      setAllSets(newlyTagged)
      setSeriesList(catalog.seriesList)

      const now = new Date()
      recordBrowserSyncTime(now)
      setLastCheckedAt(
        catalog.serverLastCheckedAt && Date.parse(catalog.serverLastCheckedAt) > now.getTime()
          ? new Date(catalog.serverLastCheckedAt)
          : now,
      )

      if (foundNewNames.length > 0) {
        setNewlyDiscoveredNames(foundNewNames)
      } else if (catalog.newlyAddedIds.length > 0) {
        const serverNewNames = catalog.sets
          .filter((s) => catalog.newlyAddedIds.includes(s.id))
          .map((s) => s.name)
        if (serverNewNames.length > 0) {
          setNewlyDiscoveredNames(serverNewNames)
        }
      }
    } catch (err) {
      console.error(err)
    } finally {
      setCatalogLoading(false)
    }
  }, [])

  useEffect(() => {
    void syncCatalog(isDueForSundaySync())
    const cancelSchedule = scheduleSundayMidnightCheck(() => {
      void syncCatalog(true)
    })
    return cancelSchedule
  }, [syncCatalog])

  const recordPacksToBinderAndStats = useCallback((openedPacks: GeneratedPack[]) => {
    if (openedPacks.length === 0) return

    setBinder((prev) => {
      const map = new Map<string, SavedBinderEntry>()
      for (const entry of prev) {
        map.set(`${entry.card.id}__${entry.card.finish}`, entry)
      }
      for (const openedPack of openedPacks) {
        for (const card of openedPack.revealOrder) {
          const key = `${card.id}__${card.finish}`
          const existing = map.get(key)
          if (existing) {
            map.set(key, {
              ...existing,
              card,
              count: existing.count + 1,
              lastPulledAt: card.pulledAt,
            })
          } else {
            map.set(key, {
              card,
              count: 1,
              firstPulledAt: card.pulledAt,
              lastPulledAt: card.pulledAt,
            })
          }
        }
      }
      const next = Array.from(map.values())
      saveBinderToCookies(next)
      return next
    })

    setPacksRipped((prev) => {
      const next = prev + openedPacks.length
      savePacksRippedToCookie(next)
      return next
    })

    let addToday = 0
    let addRrp = 0
    let addPulledGbp = 0
    for (const p of openedPacks) {
      const { todayPriceGbp, releaseRrpGbp } = getPackPricingGbp(p.setId, p.seriesId)
      addToday += todayPriceGbp
      addRrp += releaseRrpGbp
      addPulledGbp += usdToGbp(p.totalValueUsd)
    }

    setSessionStats((prev) => {
      const next: SessionCostStats = {
        packsOpened: prev.packsOpened + openedPacks.length,
        todayCostGbp: Math.round((prev.todayCostGbp + addToday) * 100) / 100,
        releaseRrpGbp: Math.round((prev.releaseRrpGbp + addRrp) * 100) / 100,
        pulledValueGbp: Math.round((prev.pulledValueGbp + addPulledGbp) * 100) / 100,
      }
      try {
        sessionStorage.setItem(SESSION_STATS_KEY, JSON.stringify(next))
      } catch {
        // Ignore storage errors
      }
      return next
    })

    // Advance Active Chase Hunt if these packs match the hunted set (or All-Era Stewling packs)
    setActiveHunt((prevHunt) => {
      if (!prevHunt || prevHunt.foundInPack !== null) return prevHunt
      let attempts = prevHunt.packsAttempted
      let spentToday = prevHunt.todaySpentGbp
      let spentRrp = prevHunt.rrpSpentGbp
      let foundAt: number | null = null

      for (const p of openedPacks) {
        const matchesSet =
          p.setId === prevHunt.setOption.id ||
          p.setId === 'stewling' ||
          p.setId === 'stewling-god'
        if (!matchesSet) continue

        attempts += 1
        const { todayPriceGbp, releaseRrpGbp } = getPackPricingGbp(p.setId, p.seriesId)
        spentToday = Math.round((spentToday + todayPriceGbp) * 100) / 100
        spentRrp = Math.round((spentRrp + releaseRrpGbp) * 100) / 100

        const hitTarget = p.revealOrder.some(
          (c) =>
            c.id === prevHunt.targetCard.id ||
            (c.name.toLowerCase() === prevHunt.targetCard.name.toLowerCase() &&
              c.localId === prevHunt.targetCard.localId &&
              c.setId === prevHunt.targetCard.setId),
        )
        if (hitTarget) {
          foundAt = attempts
          void confetti({
            particleCount: 160,
            spread: 110,
            origin: { y: 0.45 },
            colors: ['#fde047', '#f59e0b', '#38bdf8', '#f472b6', '#4ade80'],
          })
          break
        }
      }

      return {
        ...prevHunt,
        packsAttempted: attempts,
        todaySpentGbp: spentToday,
        rrpSpentGbp: spentRrp,
        foundInPack: foundAt,
      }
    })
  }, [])

  const prepareFreshPack = useCallback(
    async (setOption: BoosterSetOption, mode: PackTrickMode) => {
      const seq = ++requestSeqRef.current
      setErrorMsg(null)
      setPack(null)
      setBatchResult(null)
      setStage('sealed')
      setPackKey((k) => k + 1)

      try {
        setLoadingText(`Loading ${setOption.name} card pool…`)
        const pools = await ensureCardPools()
        if (seq !== requestSeqRef.current) return
        setPoolStats(pools.stats)
        setLoadingText(`Sealing ${setOption.name} booster pack…`)
        const freshPack = await generateStandardBoosterPack(mode, setOption)
        if (seq !== requestSeqRef.current) return
        setPack(freshPack)
      } catch (err) {
        if (seq !== requestSeqRef.current) return
        console.error(err)
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Could not reach the Pokémon TCG card catalog. Please try again.',
        )
      }
    },
    [],
  )

  const finalizeBoxSession = useCallback((session: ActiveBoxSession) => {
    const generated = session.openedPacks
    if (generated.length === 0) return
    const allCards = generated.flatMap((p) => p.revealOrder)
    const totalValueUsd =
      Math.round(generated.reduce((sum, p) => sum + p.totalValueUsd, 0) * 100) / 100
    const { todayPriceGbp, releaseRrpGbp } = getPackPricingGbp(
      session.setOption.id,
      session.setOption.seriesId,
    )
    const bestPull = [...allCards].sort((a, b) => {
      if (b.hitTier !== a.hitTier) return b.hitTier - a.hitTier
      return (b.marketPriceUsd ?? 0) - (a.marketPriceUsd ?? 0)
    })[0]

    soundEngine.playCardFlip(bestPull.hitTier)
    if (bestPull.hitTier >= 3) {
      void confetti({
        particleCount: 120,
        spread: 95,
        origin: { y: 0.45 },
      })
    }

    setBatchResult({
      setId: session.setOption.id,
      setName: session.setOption.name,
      seriesName: session.setOption.seriesName,
      packCount: generated.length,
      modeLabel: session.modeLabel,
      packs: generated,
      allCards,
      totalValueUsd,
      todayCostGbp: Math.round(todayPriceGbp * generated.length * 100) / 100,
      releaseRrpGbp: Math.round(releaseRrpGbp * generated.length * 100) / 100,
      bestPull,
    })
    setActiveBoxSession(null)
    setStage('batch-summary')
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'instant' })
  }, [])

  const fastFinishRemainingBox = useCallback(
    async (session: ActiveBoxSession) => {
      const remaining = session.totalPacks - session.openedPacks.length
      if (remaining <= 0) {
        finalizeBoxSession(session)
        return
      }
      const seq = ++requestSeqRef.current
      setErrorMsg(null)
      setPack(null)
      setBatchProgress({
        current: session.openedPacks.length,
        total: session.totalPacks,
        setName: session.setOption.name,
        modeLabel: session.modeLabel,
      })
      setStage('batch-opening')

      try {
        const pools = await ensureCardPools()
        if (seq !== requestSeqRef.current) return
        setPoolStats(pools.stats)

        const newlyGenerated: GeneratedPack[] = []
        for (let i = 0; i < remaining; i += 3) {
          if (seq !== requestSeqRef.current) return
          const sliceSize = Math.min(3, remaining - i)
          const chunk = await Promise.all(
            Array.from({ length: sliceSize }, () =>
              generateStandardBoosterPack(session.setOption.defaultTrickMode, session.setOption),
            ),
          )
          if (seq !== requestSeqRef.current) return
          newlyGenerated.push(...chunk)
          setBatchProgress({
            current: session.openedPacks.length + newlyGenerated.length,
            total: session.totalPacks,
            setName: session.setOption.name,
            modeLabel: session.modeLabel,
          })
        }

        recordPacksToBinderAndStats(newlyGenerated)
        setBatchProgress(null)
        finalizeBoxSession({
          ...session,
          openedPacks: [...session.openedPacks, ...newlyGenerated],
        })
      } catch (err) {
        if (seq !== requestSeqRef.current) return
        console.error(err)
        setBatchProgress(null)
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Could not finish opening the remaining packs. Please try again.',
        )
      }
    },
    [finalizeBoxSession, recordPacksToBinderAndStats],
  )

  const startBoxSession = useCallback(
    (setOption: BoosterSetOption, qty: 9 | 36) => {
      const modeLabel = qty === 9 ? 'ETB (9 Packs)' : 'Booster Box (36 Packs)'
      setSelectedSet(setOption)
      setTrickMode(setOption.defaultTrickMode)
      setActiveBoxSession({
        setOption,
        totalPacks: qty,
        modeLabel,
        openedPacks: [],
      })
      scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'instant' })
      void prepareFreshPack(setOption, setOption.defaultTrickMode)
    },
    [prepareFreshPack],
  )

  const handleSelectSet = useCallback(
    (setOption: BoosterSetOption, qtyOverride?: PackOpenQty) => {
      const effectiveQty = qtyOverride ?? packQty
      setSelectedSet(setOption)
      setTrickMode(setOption.defaultTrickMode)
      scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'instant' })
      if (effectiveQty === 9 || effectiveQty === 36) {
        startBoxSession(setOption, effectiveQty)
      } else {
        setActiveBoxSession(null)
        void prepareFreshPack(setOption, setOption.defaultTrickMode)
      }
    },
    [packQty, startBoxSession, prepareFreshPack],
  )

  const handleStartChaseHunt = useCallback(
    (setOption: BoosterSetOption, targetCard: PackCard) => {
      setActiveHunt({
        setOption,
        targetCard,
        packsAttempted: 0,
        todaySpentGbp: 0,
        rrpSpentGbp: 0,
        foundInPack: null,
      })
      setChasePreviewSet(null)
      handleSelectSet(setOption, 1)
    },
    [handleSelectSet],
  )

  const handleBackToSelector = useCallback(() => {
    requestSeqRef.current += 1
    setErrorMsg(null)
    setPack(null)
    setBatchProgress(null)
    setActiveBoxSession(null)
    setActiveShopRipPackId(null)
    setStage('selector')
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  const handleSwitchAppMode = useCallback(
    (nextMode: AppMode) => {
      if (nextMode === appMode) return
      handleBackToSelector()
      setChasePreviewSet(null)
      setShowBinder(false)
      setShowFormula(false)
      setShowThemes(false)
      setInspectedCard(null)
      setAppMode(nextMode)
    },
    [appMode, handleBackToSelector],
  )

  const handleRipShopVaultPack = useCallback(
    (item: ShopInventoryItem) => {
      const setOpt = allSets.find((s) => s.id === item.setId)
      if (!setOpt) {
        showShopToast('Set catalog is still loading — please try again in a moment.')
        return
      }
      setActiveShopRipPackId(item.id)
      setActiveBoxSession(null)
      setSelectedSet(setOpt)
      setTrickMode(setOpt.defaultTrickMode)
      scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'instant' })
      void prepareFreshPack(setOpt, setOpt.defaultTrickMode)
    },
    [allSets, prepareFreshPack, showShopToast],
  )

  const handleRipComplete = useCallback(() => {
    if (!pack) return
    if (activeShopRipPackId) {
      const consumedId = activeShopRipPackId
      setShopState((prev) => depositRippedPackCards(prev, consumedId, pack))
      setStage(pack.trickMoveCount > 0 ? 'pack-trick' : 'revealing')
      return
    }
    recordPacksToBinderAndStats([pack])
    setActiveBoxSession((prev) => {
      if (!prev) return null
      if (prev.openedPacks.some((p) => p.id === pack.id)) return prev
      return { ...prev, openedPacks: [...prev.openedPacks, pack] }
    })
    setStage(pack.trickMoveCount > 0 ? 'pack-trick' : 'revealing')
  }, [pack, activeShopRipPackId, recordPacksToBinderAndStats])

  const handleTrickComplete = useCallback(() => {
    setStage('revealing')
  }, [])

  const handleToggleMute = () => {
    const next = !muted
    setMuted(next)
    soundEngine.setMuted(next)
  }

  const handleClearBinder = () => {
    setBinder([])
    setPacksRipped(0)
    clearBinderCookies()
    if (authUser) {
      void clearCloudBinder(authUser.id)
    }
  }

  // Card Shop Simulator Handlers
  const handleShopBuySealed = useCallback(
    (setOpt: BoosterSetOption, qty: 1 | 9 | 36, ripImmediately = false) => {
      const keepAsSealedBundle = (qty === 9 || qty === 36) && !ripImmediately
      const res = buySealedPacks(shopState, setOpt, qty, keepAsSealedBundle)
      if (res.error) {
        showShopToast(res.error)
        return
      }
      setShopState(res.nextState)
      if (ripImmediately && qty === 1 && res.createdIds[0]) {
        const boughtPack = res.nextState.inventory.find((i) => i.id === res.createdIds[0])
        if (boughtPack) {
          handleRipShopVaultPack(boughtPack)
          return
        }
      }
      if (ripImmediately && (qty === 9 || qty === 36)) {
        setShopTab('vault')
        showShopToast(
          `Opened ${setOpt.name} ${qty === 36 ? 'Booster Box' : 'ETB'} — ${qty} Booster Packs added to your Vault!`,
        )
        return
      }
      if (keepAsSealedBundle) {
        showShopToast(
          `Stored Sealed ${setOpt.name} ${qty === 36 ? 'Booster Box (36)' : 'ETB (9)'} in your Vault!`,
        )
        return
      }
      showShopToast(
        `Added ${qty}× ${setOpt.name} sealed ${qty === 1 ? 'pack' : 'packs'} to your Vault!`,
      )
    },
    [shopState, handleRipShopVaultPack, showShopToast],
  )

  const handleShopOpenSealedBundle = useCallback(
    (itemId: string) => {
      const res = openSealedProductIntoPacks(shopState, itemId)
      if (res.error) {
        showShopToast(res.error)
        return
      }
      setShopState(res.nextState)
      showShopToast(
        `Broke open ${res.setName} — ${res.packCount} Booster Packs added to your Vault!`,
      )
    },
    [shopState, showShopToast],
  )

  const handleShopBuyCounter = useCallback(
    (listingId: string) => {
      const res = buyCounterListing(shopState, listingId)
      if (res.error) {
        showShopToast(res.error)
        return
      }
      setShopState(res.nextState)
      showShopToast('Purchased from Trade Counter! Added to your Vault.')
    },
    [shopState, showShopToast],
  )

  const handleShopHaggleCounter = useCallback(
    (listingId: string) => {
      const res = attemptHaggleCounterListing(shopState, listingId)
      setShopState(res.nextState)
      showShopToast(res.message)
    },
    [shopState, showShopToast],
  )

  const handleShopSubmitGrading = useCallback(
    (
      itemId: string,
      tier: AceServiceTier,
      labelStyle: AceLabelStyle,
      artPrimary?: string,
      artSecondary?: string,
    ) => {
      const res = submitItemToAceGrading(
        shopState,
        itemId,
        tier,
        labelStyle,
        artPrimary,
        artSecondary,
      )
      if (res.error) {
        showShopToast(res.error)
        return
      }
      setShopState(res.nextState)
      showShopToast('Submitted to Stewling Grading! Advance days via End Day for your slab return.')
    },
    [shopState, showShopToast],
  )

  const handleShopRevealOrder = useCallback(
    (orderId: string) => {
      const res = revealCompletedAceOrder(shopState, orderId)
      if (!res.revealedItem) return
      setShopState(res.nextState)
      setRevealedSlabItem(res.revealedItem)
    },
    [shopState],
  )

  const handleShopCrackSlab = useCallback(
    (itemId: string) => {
      const res = crackGradedSlab(shopState, itemId)
      if (res.error) {
        showShopToast(res.error)
        return
      }
      setShopState(res.nextState)
      showShopToast(
        res.isPack
          ? `Cracked ${res.crackedName} from slab — now a Sealed Pack in your Vault!`
          : `Cracked ${res.crackedName} from slab — ready to regrade or sell ungraded!`,
      )
    },
    [shopState, showShopToast],
  )

  const handleShopQuickSell = useCallback(
    (itemId: string) => {
      setShopState((prev) => quickSellItem(prev, itemId))
      showShopToast('Sold instantly at the buyback desk!')
    },
    [showShopToast],
  )

  const handleShopBulkQuickSell = useCallback(() => {
    const res = bulkQuickSellLowValue(shopState, 1.0)
    if (res.soldCount === 0) return
    setShopState(res.nextState)
    showShopToast(`Bulk quick-sold ${res.soldCount} low-value cards for ${formatGbp(res.totalGbp)}!`)
  }, [shopState, showShopToast])

  const handleShopListItem = useCallback(
    (itemId: string, askingPriceGbp: number) => {
      const res = listItemInDisplayCase(shopState, itemId, askingPriceGbp)
      if (res.error) {
        showShopToast(res.error)
        return
      }
      setShopState(res.nextState)
      showShopToast(`Listed in Display Case for ${formatGbp(askingPriceGbp)}!`)
    },
    [shopState, showShopToast],
  )

  const handleShopUnlistItem = useCallback(
    (itemId: string) => {
      setShopState((prev) => unlistItemFromDisplayCase(prev, itemId))
      showShopToast('Moved item back to your Vault.')
    },
    [showShopToast],
  )

  const handleShopRespondOffer = useCallback(
    (offerId: string, action: 'accept' | 'decline') => {
      setShopState((prev) => respondToBuyerOffer(prev, offerId, action))
      showShopToast(action === 'accept' ? 'Offer accepted! Cash deposited.' : 'Offer declined.')
    },
    [showShopToast],
  )

  const handleShopBuyUpgrade = useCallback(
    (key: keyof ShopUpgradesState) => {
      const res = purchaseShopUpgrade(shopState, key)
      if (res.error) {
        showShopToast(res.error)
        return
      }
      setShopState(res.nextState)
      showShopToast('Shop Upgrade unlocked!')
    },
    [shopState, showShopToast],
  )

  const handleShopEndDay = useCallback(() => {
    const { nextState, report } = advanceShopDay(shopState, allSets)
    setShopState(nextState)
    setMorningReport(report)
  }, [shopState, allSets])

  const handleShopWorkShift = useCallback(() => {
    const { nextState, report } = workTradeShowShift(shopState, allSets)
    setShopState(nextState)
    setMorningReport(report)
    showShopToast('Earned +£25.00 working a Weekend Trade Show shift!')
  }, [shopState, allSets, showShopToast])

  const handleShopReset = useCallback(() => {
    clearLocalShopSave()
    setShopState(createInitialShopState(allSets))
    setShopTab('buy')
    showShopToast('Card Shop Simulator reset to Day 1 with £250.00!')
  }, [allSets, showShopToast])

  const handleScrollToTop = () => {
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleScrollToBottom = () => {
    const el = scrollContainerRef.current
    if (!el) return
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }

  const sessionNetGbp = sessionStats.pulledValueGbp - sessionStats.todayCostGbp
  const sessionRoiPct =
    sessionStats.todayCostGbp > 0
      ? Math.round((sessionNetGbp / sessionStats.todayCostGbp) * 100)
      : 0
  const shopNetWorthGbp = useMemo(() => getShopNetWorthGbp(shopState), [shopState])
  const shopRank = useMemo(() => getShopRank(shopState.shopXp), [shopState.shopXp])
  const showShopShiftBailout = useMemo(() => canWorkTradeShowShift(shopState), [shopState])

  return (
    <div className="app-shell">
      <div className="ambient-bg" aria-hidden="true" />

      <header className="top-nav">
        <div className="nav-left">
          <button
            type="button"
            className="nav-brand nav-brand-btn"
            onClick={handleBackToSelector}
            title="Back to All Booster Pack Sets"
          >
            <div className="nav-pokeball-dot" aria-hidden="true" />
            <div>
              <h1>Stewling Pack Ripper</h1>
              <span className="nav-sub tabular-nums">
                {poolStats
                  ? `${poolStats.totalCardsAvailable.toLocaleString()} live cards • ${allSets.length || poolStats.setsCount} booster sets`
                  : 'All Released Pokémon TCG Booster Sets'}
              </span>
            </div>
          </button>

          {stage !== 'selector' && (
            <button
              type="button"
              className="nav-pill-btn nav-rip-new-btn"
              onClick={handleBackToSelector}
            >
              <LayoutGrid size={15} />
              <span>{activeShopRipPackId ? 'Back to Card Shop' : 'Rip New Pack'}</span>
            </button>
          )}
        </div>

        <div className="nav-mode-switcher" role="tablist" aria-label="Application Mode">
          <button
            type="button"
            role="tab"
            aria-selected={appMode === 'free-rip'}
            className={`nav-mode-btn ${appMode === 'free-rip' ? 'active' : ''}`}
            onClick={() => handleSwitchAppMode('free-rip')}
          >
            <Sparkles size={14} />
            <span>Free Rip</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={appMode === 'shop-sim'}
            className={`nav-mode-btn ${appMode === 'shop-sim' ? 'active' : ''}`}
            onClick={() => handleSwitchAppMode('shop-sim')}
          >
            <Store size={14} />
            <span>Card Shop</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={appMode === 'collection'}
            className={`nav-mode-btn ${appMode === 'collection' ? 'active' : ''}`}
            onClick={() => handleSwitchAppMode('collection')}
          >
            <BookMarked size={14} />
            <span>Collection</span>
          </button>
        </div>

        <div className="nav-controls">
          <button
            type="button"
            className={`nav-pill-btn auth-nav-btn ${authUser ? 'is-signed-in' : ''}`}
            onClick={() => setShowAuthModal(true)}
            title={authUser ? `Signed in as ${authUser.username}` : 'Account & Cloud Sync'}
          >
            <User size={15} />
            <span>{authUser ? authUser.username : 'Account'}</span>
          </button>
        </div>
      </header>

      {appMode === 'shop-sim' && (
        <div className="top-shop-banner" role="region" aria-label="Card Shop Status Bar">
          <div className="top-shop-banner-inner">
            <div className="top-shop-metrics tabular-nums">
              <span className="nav-wallet-chip is-cash" title="Available Cash Balance">
                <Coins size={14} />
                <em>Cash</em>
                <strong>{formatGbp(shopState.cashGbp)}</strong>
              </span>
              <span className="nav-wallet-chip is-net" title="Estimated Total Net Worth">
                <TrendingUp size={14} />
                <em>Net</em>
                <strong>{formatGbp(shopNetWorthGbp)}</strong>
              </span>
              <span className="nav-wallet-chip is-day" title={`Day ${shopState.day} · Lv.${shopRank.level} ${shopRank.title}`}>
                <Store size={14} />
                <strong>Day {shopState.day}</strong>
                <em className="top-shop-rank-lbl">
                  · Lv.{shopRank.level} {shopRank.title}
                </em>
              </span>
            </div>

            <div className="top-shop-actions">
              {showShopShiftBailout && (
                <button
                  type="button"
                  className="btn-ghost top-shop-btn"
                  onClick={handleShopWorkShift}
                  title="Low on funds? Work a Weekend Trade Show table shift to earn £25.00 (+1 Day)"
                >
                  <Briefcase size={14} />
                  <span>Shift +£25</span>
                </button>
              )}
              <button
                type="button"
                className="btn-ghost top-shop-btn shop-upgrade-trigger"
                onClick={() => setShopUpgradesOpen(true)}
              >
                <ArrowUpCircle size={14} />
                <span>Upgrades</span>
              </button>
              <button
                type="button"
                className="btn-primary top-shop-btn shop-end-day-btn"
                onClick={handleShopEndDay}
              >
                <Sun size={14} />
                <span>End Day {shopState.day} →</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <div
        ref={scrollContainerRef}
        className={`playmat-scroll ${ambientAura ? 'has-ambient-aura' : ''}`}
        style={
          ambientAura
            ? ({
                '--ambient-primary': ambientAura.primary,
                '--ambient-secondary': ambientAura.secondary,
                '--ambient-opacity': String(ambientAura.opacity),
              } as React.CSSProperties)
            : undefined
        }
      >
        <div className="ambient-aura-backdrop" aria-hidden="true" />

        {/* Active Sequential ETB / Booster Box Session Strip */}
        {activeBoxSession && stage !== 'selector' && stage !== 'batch-summary' && (
          <div className="box-session-banner">
            <div className="box-session-left">
              <span className="box-session-pill">
                <Package size={13} />
                {activeBoxSession.modeLabel}
              </span>
              <strong className="box-session-count tabular-nums">
                Pack{' '}
                {Math.min(
                  activeBoxSession.totalPacks,
                  stage === 'sealed'
                    ? activeBoxSession.openedPacks.length + 1
                    : Math.max(1, activeBoxSession.openedPacks.length),
                )}{' '}
                of {activeBoxSession.totalPacks}
              </strong>
              <div className="box-session-track" aria-hidden="true">
                <div
                  className="box-session-fill"
                  style={{
                    width: `${Math.round(
                      (activeBoxSession.openedPacks.length / activeBoxSession.totalPacks) * 100,
                    )}%`,
                  }}
                />
              </div>
              {activeBoxSession.openedPacks.length > 0 && (
                <span className="box-session-value tabular-nums">
                  Box Pulled:{' '}
                  <strong>
                    {formatUsdAsGbp(
                      activeBoxSession.openedPacks.reduce((s, p) => s + p.totalValueUsd, 0),
                    )}
                  </strong>
                </span>
              )}
            </div>

            <div className="box-session-actions">
              {activeBoxSession.openedPacks.length < activeBoxSession.totalPacks &&
                stage !== 'batch-opening' && (
                  <button
                    type="button"
                    className="box-session-btn"
                    onClick={() => void fastFinishRemainingBox(activeBoxSession)}
                    title="Auto-rip the remaining unopened packs in this box and jump straight to the Box Summary"
                  >
                    Fast-Rip Remaining (
                    {activeBoxSession.totalPacks - activeBoxSession.openedPacks.length})
                  </button>
                )}
              {activeBoxSession.openedPacks.length > 0 && stage !== 'batch-opening' && (
                <button
                  type="button"
                  className="box-session-btn primary"
                  onClick={() => finalizeBoxSession(activeBoxSession)}
                >
                  Box Summary
                </button>
              )}
              <button
                type="button"
                className="icon-btn chase-hunt-close"
                onClick={handleBackToSelector}
                aria-label="Exit Box Session"
                title="Exit Box Session"
              >
                <X size={15} />
              </button>
            </div>
          </div>
        )}

        {/* Active Chase Hunt Banner */}
        {activeHunt && (
          <div className={`chase-hunt-banner ${activeHunt.foundInPack ? 'is-won' : ''}`}>
            <div className="chase-hunt-left">
              <img
                src={activeHunt.targetCard.lowImageUrl}
                alt={activeHunt.targetCard.name}
                className="chase-hunt-thumb"
                onClick={() => setInspectedCard(activeHunt.targetCard)}
              />
              <div className="chase-hunt-copy">
                <div className="chase-hunt-title">
                  <Crosshair size={14} />
                  {activeHunt.foundInPack ? (
                    <strong>
                      🎉 CHASE PULLED IN PACK #{activeHunt.foundInPack}! —{' '}
                      {activeHunt.targetCard.name}
                    </strong>
                  ) : (
                    <strong>
                      Chase Hunt: {activeHunt.targetCard.name} ({activeHunt.setOption.name})
                    </strong>
                  )}
                </div>
                <span className="chase-hunt-meta tabular-nums">
                  {activeHunt.packsAttempted}{' '}
                  {activeHunt.packsAttempted === 1 ? 'pack' : 'packs'} ripped • Spent Today:{' '}
                  {formatGbp(activeHunt.todaySpentGbp)} • RRP: {formatGbp(activeHunt.rrpSpentGbp)}
                  {activeHunt.targetCard.marketPriceUsd !== null && (
                    <> • Target Value: {formatUsdAsGbp(activeHunt.targetCard.marketPriceUsd)}</>
                  )}
                </span>
              </div>
            </div>

            <div className="chase-hunt-actions">
              {!activeHunt.foundInPack && (
                <>
                  <button
                    type="button"
                    className="chase-hunt-rip-btn"
                    onClick={() => handleSelectSet(activeHunt.setOption, 1)}
                  >
                    Rip Next Pack
                  </button>
                  <button
                    type="button"
                    className="chase-hunt-rip-btn secondary"
                    onClick={() => handleSelectSet(activeHunt.setOption, 36)}
                    title="Open a full 36-pack Booster Box hunting this card"
                  >
                    Box (36)
                  </button>
                </>
              )}
              <button
                type="button"
                className="icon-btn chase-hunt-close"
                onClick={() => setActiveHunt(null)}
                aria-label="End Chase Hunt"
                title="End Chase Hunt"
              >
                <X size={15} />
              </button>
            </div>
          </div>
        )}

        <main className={`playmat-main ${stage === 'selector' ? 'playmat-selector' : ''}`}>
          {errorMsg ? (
            <div className="error-card">
              <Sparkles size={24} />
              <h2>Unable to Load Booster Pack</h2>
              <p>{errorMsg}</p>
              <div className="error-actions">
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => void prepareFreshPack(selectedSet, trickMode)}
                >
                  <RefreshCw size={16} />
                  Retry Live Catalog
                </button>
                <button type="button" className="btn-ghost" onClick={handleBackToSelector}>
                  Browse All Sets
                </button>
              </div>
            </div>
          ) : stage === 'selector' && appMode === 'collection' ? (
            <PersonalCollectionPage
              collection={personalCollection}
              freeRipEntries={binder}
              shopInventory={shopState.inventory}
              onChangeCollection={setPersonalCollection}
              onInspectCard={setInspectedCard}
              onGoToFreeRip={() => handleSwitchAppMode('free-rip')}
            />
          ) : stage === 'selector' && appMode === 'shop-sim' ? (
            <ShopShell
              shopState={shopState}
              allSets={allSets}
              activeTab={shopTab}
              counterLoading={counterLoading}
              toastMessage={shopToast}
              morningReport={morningReport}
              revealedSlabItem={revealedSlabItem}
              upgradesOpen={shopUpgradesOpen}
              onCloseUpgrades={() => setShopUpgradesOpen(false)}
              onChangeTab={setShopTab}
              onEndDay={handleShopEndDay}
              onWorkShift={handleShopWorkShift}
              onBuySealed={handleShopBuySealed}
              onBuyCounter={handleShopBuyCounter}
              onHaggleCounter={handleShopHaggleCounter}
              onRipSealedPack={handleRipShopVaultPack}
              onOpenSealedBundle={handleShopOpenSealedBundle}
              onSubmitGrading={handleShopSubmitGrading}
              onRevealOrder={handleShopRevealOrder}
              onCrackSlab={handleShopCrackSlab}
              onQuickSell={handleShopQuickSell}
              onBulkQuickSellJunk={handleShopBulkQuickSell}
              onListItem={handleShopListItem}
              onUnlistItem={handleShopUnlistItem}
              onRespondOffer={handleShopRespondOffer}
              onBuyUpgrade={handleShopBuyUpgrade}
              onResetShop={handleShopReset}
              onInspectCard={setInspectedCard}
              onCloseMorningReport={() => setMorningReport(null)}
              onCloseGradeReveal={() => setRevealedSlabItem(null)}
            />
          ) : stage === 'selector' ? (
            <PackSelector
              sets={allSets}
              seriesList={seriesList}
              poolStats={poolStats}
              loading={catalogLoading}
              newlyDiscoveredNames={newlyDiscoveredNames}
              packQty={packQty}
              onChangePackQty={setPackQty}
              onSelectSet={handleSelectSet}
              onPreviewChase={setChasePreviewSet}
            />
          ) : stage === 'sealed' ? (
            <FoilBoosterPack
              key={`${selectedSet.id}-${packKey}`}
              setOption={selectedSet}
              ready={Boolean(pack)}
              loadingText={loadingText}
              trickMode={trickMode}
              onRipComplete={handleRipComplete}
              onBackToSelector={handleBackToSelector}
            />
          ) : stage === 'pack-trick' && pack ? (
            <PackTrickStage pack={pack} onComplete={handleTrickComplete} />
          ) : stage === 'revealing' && pack ? (
            <CardRevealStage
              pack={pack}
              onFinishReveal={() => setStage('summary')}
              onInspectCard={setInspectedCard}
              onAmbientChange={setAmbientAura}
            />
          ) : stage === 'summary' && pack ? (
            <PackSummary
              pack={pack}
              boxProgress={
                activeBoxSession
                  ? {
                      modeLabel: activeBoxSession.modeLabel,
                      openedCount: activeBoxSession.openedPacks.length,
                      totalPacks: activeBoxSession.totalPacks,
                    }
                  : null
              }
              onRipAnother={() => {
                if (activeShopRipPackId) {
                  const nextOwnedPack = shopState.inventory.find(
                    (i) => i.status === 'inventory' && i.itemType === 'sealed_pack' && i.setId === selectedSet.id,
                  )
                  if (nextOwnedPack) {
                    handleRipShopVaultPack(nextOwnedPack)
                  } else {
                    handleBackToSelector()
                    setShopTab('vault')
                    showShopToast('All pulled cards added to your Shop Vault!')
                  }
                  return
                }
                void prepareFreshPack(selectedSet, trickMode)
              }}
              onFinishBoxSummary={
                activeBoxSession ? () => finalizeBoxSession(activeBoxSession) : undefined
              }
              onChooseAnotherSet={() => {
                if (activeShopRipPackId) {
                  handleBackToSelector()
                  setShopTab('vault')
                  return
                }
                handleBackToSelector()
              }}
              onInspectCard={setInspectedCard}
              onOpenBinder={() => {
                if (activeShopRipPackId) {
                  handleBackToSelector()
                  setShopTab('vault')
                  return
                }
                handleSwitchAppMode('collection')
              }}
            />
          ) : stage === 'batch-opening' && batchProgress ? (
            <div className="batch-loading-stage">
              <div className="batch-loading-card">
                <Package size={32} className="batch-loading-icon" />
                <span className="batch-loading-badge">{batchProgress.modeLabel}</span>
                <h2>Ripping {batchProgress.setName}…</h2>
                <p className="tabular-nums">
                  Opening pack <strong>{batchProgress.current}</strong> of{' '}
                  <strong>{batchProgress.total}</strong> with authentic collation &amp; live GBP
                  pricing
                </p>
                <div className="batch-progress-track">
                  <div
                    className="batch-progress-fill"
                    style={{
                      width: `${Math.max(4, Math.round((batchProgress.current / batchProgress.total) * 100))}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          ) : stage === 'batch-summary' && batchResult ? (
            <MultiPackSummary
              batch={batchResult}
              onRipAnotherBatch={() =>
                startBoxSession(selectedSet, batchResult.packCount === 36 ? 36 : 9)
              }
              onChooseAnotherSet={handleBackToSelector}
              onInspectCard={setInspectedCard}
              onOpenBinder={() => handleSwitchAppMode('collection')}
            />
          ) : null}
        </main>

        <footer className="app-footer">
          <div className="footer-main-row">
            <span className="footer-credit">Vibecoded with Google Antigravity</span>

            <div
              className="footer-session-stats tabular-nums"
              title="Tracks today's sealed pack cost, original UK release RRP, total pulled card value, and live net ROI"
            >
              <span>
                Session:{' '}
                <strong>
                  {sessionStats.packsOpened}{' '}
                  {sessionStats.packsOpened === 1 ? 'pack' : 'packs'}
                </strong>
              </span>
              <span className="footer-sep">•</span>
              <span>
                Today:{' '}
                <strong className="footer-cost-value">
                  {formatGbp(sessionStats.todayCostGbp)}
                </strong>
              </span>
              <span className="footer-sep">•</span>
              <span>
                RRP:{' '}
                <strong className="footer-rrp-value">
                  {formatGbp(sessionStats.releaseRrpGbp)}
                </strong>
              </span>
              <span className="footer-sep">•</span>
              <span>
                Pulled:{' '}
                <strong className="footer-pulled-value">
                  {formatGbp(sessionStats.pulledValueGbp)}
                </strong>
              </span>
              {sessionStats.packsOpened > 0 && (
                <span
                  className={`footer-roi-pill ${sessionNetGbp >= 0 ? 'positive' : 'negative'}`}
                  title="Net profit/loss of pulled cards vs today's sealed pack cost"
                >
                  {sessionNetGbp >= 0 ? '+' : '-'}
                  {formatGbp(Math.abs(sessionNetGbp))} ({sessionNetGbp >= 0 ? '+' : ''}
                  {sessionRoiPct}%)
                </span>
              )}
            </div>

            <div className="footer-controls">
              <button
                type="button"
                className="nav-pill-btn theme-trigger-btn"
                onClick={() => setShowThemes(true)}
                title={`Theme: ${activeThemeDef.name}`}
              >
                <Palette size={15} />
                <span>Theme: {activeThemeDef.name}</span>
                <span
                  className="theme-nav-swatch"
                  style={{
                    background: `linear-gradient(135deg, ${activeThemeDef.swatches[1]}, ${activeThemeDef.swatches[2]})`,
                  }}
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                className="icon-btn"
                onClick={handleToggleMute}
                aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
                title={muted ? 'Unmute sound effects' : 'Mute sound effects'}
              >
                {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
              </button>
            </div>
          </div>

          <div className="footer-sync-row">
            <CalendarClock size={14} />
            <span>
              <strong>Weekly Auto-Sync (Sets &amp; Pack Prices):</strong> Every Sunday at 12:00 AM •
              Next update: <em>{nextSundayText}</em>
              {lastCheckedAt && <> • Last updated: {formatSyncDate(lastCheckedAt)}</>}
            </span>
          </div>
        </footer>
      </div>

      {stage === 'selector' &&
        appMode !== 'collection' &&
        !showBinder &&
        !showFormula &&
        !showThemes &&
        !showAuthModal &&
        !inspectedCard &&
        !chasePreviewSet && (
        <div
          className={`scroll-nav-fab ${showScrollTop ? 'scrolled' : ''}`}
          role="group"
          aria-label="Scroll to top or bottom"
        >
          {showScrollTop && (
            <button
              type="button"
              className="scroll-nav-btn"
              onClick={handleScrollToTop}
              aria-label="Scroll to top"
              title="Scroll to Top"
            >
              <ArrowUp size={17} />
            </button>
          )}
          <button
            type="button"
            className="scroll-nav-btn"
            onClick={handleScrollToBottom}
            aria-label="Scroll to bottom"
            title="Scroll to Bottom"
          >
            <ArrowDown size={17} />
          </button>
        </div>
      )}

      {showBinder && (
        <BinderModal
          entries={binder}
          allSets={allSets}
          packsRipped={packsRipped}
          userCookieId={userCookieId}
          onClose={() => setShowBinder(false)}
          onInspectCard={(card) => setInspectedCard(card)}
          onClearBinder={handleClearBinder}
          onRipSet={(st) => handleSelectSet(st, 1)}
          onPreviewSetChase={(st) => setChasePreviewSet(st)}
        />
      )}

      {chasePreviewSet && (
        <SetChaseModal
          setOption={chasePreviewSet}
          binderEntries={binder}
          activeHuntCardId={activeHunt?.targetCard.id}
          onClose={() => setChasePreviewSet(null)}
          onRipSet={(st) => handleSelectSet(st)}
          onStartHunt={handleStartChaseHunt}
          onInspectCard={(card) => setInspectedCard(card)}
        />
      )}

      {showFormula && (
        <FormulaModal
          trickMode={trickMode}
          selectedSet={selectedSet}
          poolStats={poolStats}
          onClose={() => setShowFormula(false)}
        />
      )}

      {showThemes && (
        <ThemeModal
          activeTheme={themeId}
          onSelectTheme={(nextTheme) => setThemeId(nextTheme)}
          onClose={() => setShowThemes(false)}
        />
      )}

      {inspectedCard && (
        <CardInspectModal card={inspectedCard} onClose={() => setInspectedCard(null)} />
      )}

      {showAuthModal && (
        <AuthModal
          user={authUser}
          localBinderCount={binder.length}
          localPacksCount={packsRipped}
          shopDay={shopState.day}
          shopCashGbp={shopState.cashGbp}
          syncStatus={cloudSyncStatus}
          onClose={() => setShowAuthModal(false)}
          onAuthenticated={(u) => {
            setAuthUser(u)
            void hydrateFromCloud(u)
          }}
          onSignedOut={() => {
            setAuthUser(null)
            setCloudSyncStatus('idle')
          }}
          onForceSyncNow={async () => {
            if (!authUser) return
            await syncAllToCloud(authUser.id, binder, packsRipped, shopState)
          }}
        />
      )}
    </div>
  )
}

export default App
