import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  BookOpen,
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
  getLastBrowserSyncTime,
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

type Stage = 'selector' | 'sealed' | 'pack-trick' | 'revealing' | 'summary'

const UK_PACK_RRP_GBP = 4.29
const SESSION_PACKS_KEY = 'stewling_session_packs_v1'

function loadSessionPacksOpened(): number {
  try {
    const raw = sessionStorage.getItem(SESSION_PACKS_KEY)
    const parsed = raw ? Number.parseInt(raw, 10) : 0
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0
  } catch {
    return 0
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
  const [sessionPacksOpened, setSessionPacksOpened] = useState<number>(() =>
    loadSessionPacksOpened(),
  )
  const [showBinder, setShowBinder] = useState(false)
  const [showFormula, setShowFormula] = useState(false)
  const [showThemes, setShowThemes] = useState(false)
  const [themeId, setThemeId] = useState<ThemeId>(() => loadThemeFromCookie())
  const [inspectedCard, setInspectedCard] = useState<PackCard | null>(null)

  const activeThemeDef = getThemeById(themeId)

  useEffect(() => {
    applyThemeToDocument(themeId)
    saveThemeToCookie(themeId)
  }, [themeId])

  const requestSeqRef = useRef(0)
  const knownSetIdsRef = useRef<Set<string>>(new Set())
  const scrollContainerRef = useRef<HTMLDivElement>(null)

  const syncCatalog = useCallback(async (forceRefresh = false) => {
    try {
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

    setSessionPacksOpened((prev) => {
      const next = prev + 1
      try {
        sessionStorage.setItem(SESSION_PACKS_KEY, String(next))
      } catch {
        // Ignore storage errors
      }
      return next
    })
  }, [])

  const handleRipComplete = useCallback(() => {
    if (!pack) return
    recordPackToBinder(pack)
    setStage('pack-trick')
  }, [pack, recordPackToBinder])

  const handleTrickComplete = useCallback(() => {
    setStage('revealing')
  }, [])

  const handleToggleMute = () => {
    const next = !muted
    setMuted(next)
    soundEngine.setMuted(next)
  }

  const handleChangeTrickMode = (nextMode: PackTrickMode) => {
    if (nextMode === trickMode) return
    setTrickMode(nextMode)
    if (stage === 'sealed') {
      void prepareFreshPack(selectedSet, nextMode)
    }
  }

  const handleClearBinder = () => {
    setBinder([])
    setPacksRipped(0)
    clearBinderCookies()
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

          <div className="trick-toggle" role="group" aria-label="Pack trick mode">
            <button
              type="button"
              className={trickMode === 'modern' ? 'active' : ''}
              onClick={() => handleChangeTrickMode('modern')}
              title="Modern Scarlet & Violet Standard Pack Trick: 1 card from back to front"
            >
              1-Back (S&amp;V)
            </button>
            <button
              type="button"
              className={trickMode === 'classic' ? 'active' : ''}
              onClick={() => handleChangeTrickMode('classic')}
              title="Classic Sword & Shield / Vintage Pack Trick: 4 cards from back to front"
            >
              4-Back (Classic)
            </button>
          </div>

          <button
            type="button"
            className="icon-btn formula-icon-btn"
            onClick={() => setShowFormula(true)}
            aria-label="Standard Booster Pack & Pack Trick Formula"
            title="Standard Booster Pack & Pack Trick Formula"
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
            lastCheckedAt={lastCheckedAt}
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
          <span className="footer-credit">Vibecoded with Google Antigravity</span>

          <div
            className="footer-session-stats"
            title={`Calculated using £${UK_PACK_RRP_GBP.toFixed(2)} UK RRP per single English Pokémon TCG booster pack`}
          >
            <span>
              Session:{' '}
              <strong>
                {sessionPacksOpened} {sessionPacksOpened === 1 ? 'pack' : 'packs'}
              </strong>{' '}
              opened
            </span>
            <span className="footer-sep">•</span>
            <span>
              Est. Cost:{' '}
              <strong className="footer-cost-value">
                £{(sessionPacksOpened * UK_PACK_RRP_GBP).toFixed(2)}
              </strong>{' '}
              <small>(£{UK_PACK_RRP_GBP.toFixed(2)} UK RRP)</small>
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
        </footer>
      </div>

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
          onChangeMode={handleChangeTrickMode}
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
