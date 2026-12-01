import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import confetti from 'canvas-confetti'
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  CalendarClock,
  Crosshair,
  LayoutGrid,
  Package,
  Palette,
  RefreshCw,
  Sparkles,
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
    setStage('selector')
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  const handleRipComplete = useCallback(() => {
    if (!pack) return
    recordPacksToBinderAndStats([pack])
    setActiveBoxSession((prev) => {
      if (!prev) return null
      if (prev.openedPacks.some((p) => p.id === pack.id)) return prev
      return { ...prev, openedPacks: [...prev.openedPacks, pack] }
    })
    setStage(pack.trickMoveCount > 0 ? 'pack-trick' : 'revealing')
  }, [pack, recordPacksToBinderAndStats])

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
  }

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
              <span>Rip New Pack</span>
            </button>
          )}
        </div>

        <div className="nav-controls">
          <button
            type="button"
            className="icon-btn formula-icon-btn"
            onClick={() => setShowFormula(true)}
            aria-label="Authentic Booster Pack Rules & Pack Trick"
            title="Authentic Booster Pack Rules & Pack Trick"
          >
            !
          </button>

          <button
            type="button"
            className="nav-pill-btn binder-btn"
            onClick={() => setShowBinder(true)}
          >
            <BookOpen size={15} />
            <span>Binder</span>
            {binder.length > 0 && <em className="nav-badge tabular-nums">{binder.length}</em>}
          </button>
        </div>
      </header>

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
              onRipAnother={() => void prepareFreshPack(selectedSet, trickMode)}
              onFinishBoxSummary={
                activeBoxSession ? () => finalizeBoxSession(activeBoxSession) : undefined
              }
              onChooseAnotherSet={handleBackToSelector}
              onInspectCard={setInspectedCard}
              onOpenBinder={() => setShowBinder(true)}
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
              onOpenBinder={() => setShowBinder(true)}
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

      {!showBinder && !showFormula && !showThemes && !inspectedCard && !chasePreviewSet && (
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
    </div>
  )
}

export default App
