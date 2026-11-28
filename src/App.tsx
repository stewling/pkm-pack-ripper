import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  CalendarClock,
  LayoutGrid,
  Palette,
  RefreshCw,
  Sparkles,
  Volume2,
  VolumeX,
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
import { PackSelector } from './components/PackSelector'
import { FoilBoosterPack } from './components/FoilBoosterPack'
import { PackTrickStage } from './components/PackTrickStage'
import { CardRevealStage } from './components/CardRevealStage'
import { PackSummary } from './components/PackSummary'
import { BinderModal } from './components/BinderModal'
import { CardInspectModal } from './components/CardInspectModal'
import { FormulaModal } from './components/FormulaModal'
import { ThemeModal } from './components/ThemeModal'
import { ensurePackPricesLoaded, formatGbp, getPackPricingGbp } from './lib/packPricing'
import { ensureExchangeRatesLoaded } from './lib/currency'

type Stage = 'selector' | 'sealed' | 'pack-trick' | 'revealing' | 'summary'

interface SessionCostStats {
  packsOpened: number
  todayCostGbp: number
  releaseRrpGbp: number
}

const SESSION_STATS_KEY = 'stewling_session_cost_v2'

function loadSessionCostStats(): SessionCostStats {
  try {
    const raw = sessionStorage.getItem(SESSION_STATS_KEY)
    if (!raw) return { packsOpened: 0, todayCostGbp: 0, releaseRrpGbp: 0 }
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
    }
  } catch {
    return { packsOpened: 0, todayCostGbp: 0, releaseRrpGbp: 0 }
  }
}

export const App: React.FC = () => {
  const [stage, setStage] = useState<Stage>('selector')
  const [allSets, setAllSets] = useState<BoosterSetOption[]>([])
  const [seriesList, setSeriesList] = useState<BoosterSeriesConfig[]>([])
  const [selectedSet, setSelectedSet] = useState<BoosterSetOption>(STEWLING_SET_OPTION)
  const [trickMode, setTrickMode] = useState<PackTrickMode>('modern')
  const [pack, setPack] = useState<GeneratedPack | null>(null)
  const [packKey, setPackKey] = useState(0)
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
  const [showThemes, setShowThemes] = useState(false)
  const [themeId, setThemeId] = useState<ThemeId>(() => loadThemeFromCookie())
  const [inspectedCard, setInspectedCard] = useState<PackCard | null>(null)
  const [, setFxLoadedTick] = useState(0)

  const activeThemeDef = getThemeById(themeId)
  const nextSundayText = useMemo(() => formatSyncDate(getNextSundayMidnight()), [])

  useEffect(() => {
    void ensureExchangeRatesLoaded().then(() => {
      setFxLoadedTick((n) => n + 1)
    })
  }, [])

  useEffect(() => {
    applyThemeToDocument(themeId)
    saveThemeToCookie(themeId)
  }, [themeId])

  const requestSeqRef = useRef(0)
  const knownSetIdsRef = useRef<Set<string>>(new Set())
  const scrollContainerRef = useRef<HTMLDivElement>(null)

  const syncCatalog = useCallback(async (forceRefresh = false) => {
    try {
      void ensurePackPricesLoaded()
      const catalog = await ensureAllBoosterSets(forceRefresh)
      const pools = await ensureCardPools()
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

  // Initial load (forcing a fresh check if a Sunday midnight window passed) + recurring Sunday 00:00 timer
  useEffect(() => {
    void syncCatalog(isDueForSundaySync())
    const cancelSchedule = scheduleSundayMidnightCheck(() => {
      void syncCatalog(true)
    })
    return cancelSchedule
  }, [syncCatalog])

  const prepareFreshPack = useCallback(
    async (setOption: BoosterSetOption, mode: PackTrickMode) => {
      const seq = ++requestSeqRef.current
      setErrorMsg(null)
      setPack(null)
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

  const handleSelectSet = useCallback(
    (setOption: BoosterSetOption) => {
      setSelectedSet(setOption)
      setTrickMode(setOption.defaultTrickMode)
      scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'instant' })
      void prepareFreshPack(setOption, setOption.defaultTrickMode)
    },
    [prepareFreshPack],
  )

  const handleBackToSelector = useCallback(() => {
    requestSeqRef.current += 1
    setErrorMsg(null)
    setPack(null)
    setStage('selector')
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  const recordPackToBinder = useCallback((openedPack: GeneratedPack) => {
    setBinder((prev) => {
      const map = new Map<string, SavedBinderEntry>()
      for (const entry of prev) {
        map.set(`${entry.card.id}__${entry.card.finish}`, entry)
      }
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
      const next = Array.from(map.values())
      saveBinderToCookies(next)
      return next
    })

    setPacksRipped((prev) => {
      const next = prev + 1
      savePacksRippedToCookie(next)
      return next
    })

    const { todayPriceGbp, releaseRrpGbp } = getPackPricingGbp(
      openedPack.setId,
      openedPack.seriesId,
    )
    setSessionStats((prev) => {
      const next: SessionCostStats = {
        packsOpened: prev.packsOpened + 1,
        todayCostGbp: Math.round((prev.todayCostGbp + todayPriceGbp) * 100) / 100,
        releaseRrpGbp: Math.round((prev.releaseRrpGbp + releaseRrpGbp) * 100) / 100,
      }
      try {
        sessionStorage.setItem(SESSION_STATS_KEY, JSON.stringify(next))
      } catch {
        // Ignore storage errors
      }
      return next
    })
  }, [])

  const handleRipComplete = useCallback(() => {
    if (!pack) return
    recordPackToBinder(pack)
    // Skip the Pack Trick animation for sets that don't require a pack trick
    setStage(pack.trickMoveCount > 0 ? 'pack-trick' : 'revealing')
  }, [pack, recordPackToBinder])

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

  return (
    <div className="app-shell">
      <div className="ambient-bg" aria-hidden="true" />

      <header className="top-nav">
        <div className="nav-left">
          <button
            type="button"
            className="nav-brand nav-brand-btn"
            onClick={handleBackToSelector}
            title="Back to All Booster Sets"
          >
            <div className="nav-pokeball-dot" aria-hidden="true" />
            <div>
              <h1>Stewling Pack Ripper</h1>
              <span className="nav-sub">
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
            {binder.length > 0 && <em className="nav-badge">{binder.length}</em>}
          </button>
        </div>
      </header>

      <div ref={scrollContainerRef} className="playmat-scroll">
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
              <button
                type="button"
                className="btn-ghost"
                onClick={handleBackToSelector}
              >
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
            onSelectSet={handleSelectSet}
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
          />
        ) : stage === 'summary' && pack ? (
          <PackSummary
            pack={pack}
            onRipAnother={() => void prepareFreshPack(selectedSet, trickMode)}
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
              className="footer-session-stats"
              title="Compares today's current sealed booster pack market selling prices vs original UK retail RRP when each ripped pack was released"
            >
              <span>
                Session:{' '}
                <strong>
                  {sessionStats.packsOpened}{' '}
                  {sessionStats.packsOpened === 1 ? 'pack' : 'packs'}
                </strong>{' '}
                opened
              </span>
              <span className="footer-sep">•</span>
              <span>
                Cost to open today:{' '}
                <strong className="footer-cost-value">
                  {formatGbp(sessionStats.todayCostGbp)}
                </strong>
              </span>
              <span className="footer-sep">•</span>
              <span>
                Release RRP total:{' '}
                <strong className="footer-rrp-value">
                  {formatGbp(sessionStats.releaseRrpGbp)}
                </strong>
              </span>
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
              <strong>Weekly Auto-Sync (Sets &amp; Pack Prices):</strong> Every Sunday at 12:00 AM • Next update:{' '}
              <em>{nextSundayText}</em>
              {lastCheckedAt && <> • Last updated: {formatSyncDate(lastCheckedAt)}</>}
            </span>
          </div>
        </footer>
      </div>

      {!showBinder && !showFormula && !showThemes && !inspectedCard && (
        <div className="scroll-nav-fab" role="group" aria-label="Scroll to top or bottom">
          <button
            type="button"
            className="scroll-nav-btn"
            onClick={handleScrollToTop}
            aria-label="Scroll to top"
            title="Scroll to Top"
          >
            <ArrowUp size={17} />
          </button>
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
          packsRipped={packsRipped}
          userCookieId={userCookieId}
          onClose={() => setShowBinder(false)}
          onInspectCard={(card) => setInspectedCard(card)}
          onClearBinder={handleClearBinder}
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
        <CardInspectModal
          card={inspectedCard}
          onClose={() => setInspectedCard(null)}
        />
      )}
    </div>
  )
}

export default App
