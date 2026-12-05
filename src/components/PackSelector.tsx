import React, { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, ChevronRight, Dices, Eye, Layers, Search, Sparkles, X } from 'lucide-react'
import {
  OFFICIAL_BOOSTER_SERIES,
  STEWLING_GOD_SERIES,
  STEWLING_GOD_SET_OPTION,
  STEWLING_SERIES,
  STEWLING_SET_OPTION,
  type BoosterSeriesConfig,
  type BoosterSetOption,
  type EraGroup,
  type SeriesId,
} from '../lib/seriesCatalog'
import { ensurePackPricesLoaded, formatGbp, getPackPricingGbp } from '../lib/packPricing'
import { getStaticFactoryFoilUrls, hashStringToSeed } from '../lib/foilNormalMap'
import type { PoolStats } from '../types'

export type PackOpenQty = 1 | 9 | 36

interface PackSelectorProps {
  sets: BoosterSetOption[]
  seriesList: BoosterSeriesConfig[]
  poolStats: PoolStats | null
  loading: boolean
  newlyDiscoveredNames: string[]
  packQty: PackOpenQty
  onChangePackQty: (qty: PackOpenQty) => void
  onSelectSet: (setOption: BoosterSetOption, qtyOverride?: PackOpenQty) => void
  onPreviewChase: (setOption: BoosterSetOption) => void
}

type EraFilter = 'all' | Exclude<EraGroup, 'featured'>

const ERA_FILTERS: Array<{ id: EraFilter; label: string; title: string }> = [
  { id: 'all', label: 'All Eras', title: 'All Eras (1999–2026 + Promos)' },
  { id: 'modern', label: 'Modern', title: 'Modern Era (2020–2026)' },
  { id: 'mid', label: 'Mid-Era', title: 'Mid-Era (2011–2019)' },
  { id: 'classic', label: 'Classic', title: 'Classic Era (2003–2011)' },
  { id: 'vintage', label: 'Vintage', title: 'Vintage WotC Era (1999–2003)' },
  { id: 'promo', label: 'Promo & Mini', title: 'Limited & Promo Mini Packs' },
]

const QTY_OPTIONS: Array<{ qty: PackOpenQty; label: string; short: string; title: string }> = [
  { qty: 1, label: '1 Pack', short: '1', title: 'Interactive swipe-to-rip single booster pack' },
  { qty: 9, label: 'ETB (9)', short: 'ETB (9)', title: 'Open a 9-pack Elite Trainer Box with full hit breakdown' },
  { qty: 36, label: 'Box (36)', short: 'Box (36)', title: 'Open a 36-pack Booster Box with top hits showcase & ROI' },
]

export const PackSelector: React.FC<PackSelectorProps> = ({
  sets,
  seriesList,
  poolStats,
  loading,
  newlyDiscoveredNames,
  packQty,
  onChangePackQty,
  onSelectSet,
  onPreviewChase,
}) => {
  const [eraFilter, setEraFilter] = useState<EraFilter>('all')
  const [seriesFilter, setSeriesFilter] = useState<SeriesId | 'all'>('all')
  const [seriesMenuOpen, setSeriesMenuOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [, setPricesLoadedTick] = useState(0)
  const seriesPopoverRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    void ensurePackPricesLoaded().then(() => {
      setPricesLoadedTick((n) => n + 1)
    })
  }, [])

  useEffect(() => {
    if (!seriesMenuOpen) return
    const onPointerDown = (e: MouseEvent) => {
      if (seriesPopoverRef.current && !seriesPopoverRef.current.contains(e.target as Node)) {
        setSeriesMenuOpen(false)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSeriesMenuOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [seriesMenuOpen])

  const activeSeriesList = seriesList.length > 0 ? seriesList : OFFICIAL_BOOSTER_SERIES

  const availableSeriesInEra = useMemo(() => {
    if (eraFilter === 'all') return activeSeriesList
    return activeSeriesList.filter((s) => s.era === eraFilter)
  }, [eraFilter, activeSeriesList])

  const activeSeriesObj = useMemo(
    () =>
      seriesFilter === 'all'
        ? null
        : availableSeriesInEra.find((s) => s.id === seriesFilter) ?? null,
    [seriesFilter, availableSeriesInEra],
  )

  const handleSelectEra = (nextEra: EraFilter) => {
    setEraFilter(nextEra)
    setSeriesFilter('all')
    setSeriesMenuOpen(false)
  }

  const handleSelectSeries = (nextSeries: SeriesId | 'all') => {
    setSeriesFilter(nextSeries)
    setSeriesMenuOpen(false)
  }

  const groupedBySeries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const groups: Array<{ series: BoosterSeriesConfig; sets: BoosterSetOption[] }> = []

    for (const series of availableSeriesInEra) {
      if (seriesFilter !== 'all' && series.id !== seriesFilter) continue
      const matchingSets = sets.filter((st) => {
        if (st.seriesId !== series.id) return false
        if (!q) return true
        return (
          st.name.toLowerCase().includes(q) ||
          st.id.toLowerCase().includes(q) ||
          series.name.toLowerCase().includes(q) ||
          series.years.toLowerCase().includes(q)
        )
      })
      if (matchingSets.length > 0) {
        groups.push({ series, sets: matchingSets })
      }
    }
    return groups
  }, [availableSeriesInEra, seriesFilter, sets, searchQuery])

  const totalVisibleSets = useMemo(
    () => groupedBySeries.reduce((sum, g) => sum + g.sets.length, 0),
    [groupedBySeries],
  )

  const setCountBySeries = useMemo(() => {
    const map: Record<string, number> = {}
    for (const st of sets) {
      map[st.seriesId] = (map[st.seriesId] || 0) + 1
    }
    return map
  }, [sets])

  const handleSurpriseMe = () => {
    const pool = groupedBySeries.flatMap((g) => g.sets)
    const source = pool.length > 0 ? pool : sets
    if (source.length === 0) {
      onSelectSet(STEWLING_SET_OPTION)
      return
    }
    const pick = source[Math.floor(Math.random() * source.length)]
    onSelectSet(pick)
  }

  const qtyCtaLabel = packQty === 1 ? 'Rip' : packQty === 9 ? 'ETB (9)' : 'Box (36)'

  const staticFoilVariants = useMemo(
    () => [0, 1, 2, 3].map((v) => getStaticFactoryFoilUrls(v)),
    [],
  )
  const stewlingFoil = staticFoilVariants[0]
  const stewlingGodFoil = staticFoilVariants[1]

  return (
    <div className="selector-stage">
      {/* Featured Side-by-Side Modern Glass Bento Stewling Signature Packs */}
      <section className="stewling-duo-grid" aria-label="Signature Stewling Booster Packs">
        {/* Pack 1: Classic Stewling All-Era Booster Pack */}
        <article
          className="stewling-hero-card stewling-pack-option bento-modern"
          onClick={() => onSelectSet(STEWLING_SET_OPTION)}
        >
          <div className="stewling-hero-mini-pack" aria-hidden="true">
            <div className="mini-foil-crimp" />
            <div className="mini-foil-body">
              <div className="mini-foil-shine" />
              {stewlingFoil && (
                <>
                  <img
                    src={stewlingFoil.bumpUrl}
                    alt=""
                    aria-hidden="true"
                    className="factory-foil-static-bump"
                  />
                  <img
                    src={stewlingFoil.specUrl}
                    alt=""
                    aria-hidden="true"
                    className="factory-foil-static-spec"
                  />
                </>
              )}
              <span className="mini-foil-badge">ALL SETS</span>
              <div className="mini-foil-orb" />
              <div className="mini-foil-title">STEWLING</div>
              <div className="mini-foil-sub">POKEMON CARD BOOSTER PACK</div>
            </div>
            <div className="mini-foil-crimp" />
          </div>

          <div className="stewling-hero-copy">
            <span className="hero-eyebrow">
              <Sparkles size={13} />
              ALL-ERA STANDARD • 11 CARDS
            </span>
            <h2>{STEWLING_SERIES.name}</h2>
            <p className="stewling-pack-desc">
              11 all-era cards (1999–2026) with standard odds: 4 Commons, 3 Uncommons, 2 Reverse
              Holos, 1 Holo Rare+ &amp; 1 Energy.
            </p>

            <div className="hero-meta-pills">
              <span className="hero-pill">
                <Layers size={12} />
                {sets.length || poolStats?.setsCount || 150} Sets Pool
              </span>
              <span className="hero-pill">Guaranteed Holo Rare+</span>
            </div>

            <button
              type="button"
              className="btn-primary hero-rip-btn"
              onClick={(e) => {
                e.stopPropagation()
                onSelectSet(STEWLING_SET_OPTION)
              }}
            >
              {packQty === 1 ? 'Rip Standard Pack' : `Rip ${qtyCtaLabel} Standard`}
              <ChevronRight size={17} />
            </button>
          </div>
        </article>

        {/* Pack 2: Stewling God Pack (High-Value All-Era Hits) */}
        <article
          className="stewling-hero-card stewling-pack-option stewling-pack-god bento-modern-god"
          onClick={() => onSelectSet(STEWLING_GOD_SET_OPTION)}
        >
          <div className="stewling-hero-mini-pack stewling-mini-god" aria-hidden="true">
            <div className="mini-foil-crimp mini-foil-crimp-gold" />
            <div className="mini-foil-body mini-foil-body-god">
              <div className="mini-foil-shine" />
              {stewlingGodFoil && (
                <>
                  <img
                    src={stewlingGodFoil.bumpUrl}
                    alt=""
                    aria-hidden="true"
                    className="factory-foil-static-bump"
                  />
                  <img
                    src={stewlingGodFoil.specUrl}
                    alt=""
                    aria-hidden="true"
                    className="factory-foil-static-spec"
                  />
                </>
              )}
              <span className="mini-foil-badge mini-foil-badge-god">ULTRA GOD</span>
              <div className="mini-foil-orb mini-foil-orb-god" />
              <div className="mini-foil-title mini-foil-title-god">STEWLING</div>
              <div className="mini-foil-sub">ULTRA GOD PACK</div>
            </div>
            <div className="mini-foil-crimp mini-foil-crimp-gold" />
          </div>

          <div className="stewling-hero-copy">
            <span className="hero-eyebrow hero-eyebrow-god">
              <Sparkles size={13} />
              HIGH-VALUE GOD PACK • 10 ALL HITS
            </span>
            <h2>{STEWLING_GOD_SERIES.name}</h2>
            <p className="stewling-pack-desc">
              10 guaranteed all-era hits (no commons or energy): Holo/ex, IRs, Ultra Rares, SIRs,
              Secret Rares &amp; 2 Iconic Chase Grails!
            </p>

            <div className="hero-meta-pills">
              <span className="hero-pill hero-pill-god">10/10 Guaranteed Hits</span>
              <span className="hero-pill hero-pill-god">Crown Grail Final Slot</span>
            </div>

            <button
              type="button"
              className="btn-primary hero-rip-btn hero-rip-btn-god"
              onClick={(e) => {
                e.stopPropagation()
                onSelectSet(STEWLING_GOD_SET_OPTION)
              }}
            >
              {packQty === 1 ? 'Rip Stewling God Pack' : `Rip ${qtyCtaLabel} God Packs`}
              <ChevronRight size={17} />
            </button>
          </div>
        </article>
      </section>

      {/* All Released Booster Sets Grouped by Era & Series */}
      <section className="series-shelf-section">
        <div className="series-shelf-header">
          <div>
            <h3>
              All Released Booster Pack Sets
              {sets.length > 0 && <span className="sets-total-count"> ({totalVisibleSets})</span>}
            </h3>
            <p>
              Every expansion has its own foil pack and pulls exclusively from cards released in that
              set
            </p>
          </div>

          <div className="shelf-header-tools">
            {/* Multi-Pack Quantity Mode: 1 Pack / ETB (9) / Box (36) */}
            <div
              className="pack-qty-toggle"
              role="group"
              aria-label="Choose single pack, ETB (9 packs), or Booster Box (36 packs)"
            >
              {QTY_OPTIONS.map((opt) => (
                <button
                  key={opt.qty}
                  type="button"
                  className={packQty === opt.qty ? 'active' : ''}
                  title={opt.title}
                  onClick={() => onChangePackQty(opt.qty)}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              className="surprise-me-btn"
              onClick={handleSurpriseMe}
              title="Pick a random booster set to rip right now"
            >
              <Dices size={15} />
              <span>Surprise Me</span>
            </button>

            <div className="set-search-box">
              <Search size={15} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search set (e.g. 151, Base Set, Evolving Skies)…"
                aria-label="Search booster pack sets"
              />
              {searchQuery && (
                <button
                  type="button"
                  className="search-clear-btn"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>
        </div>

        {newlyDiscoveredNames.length > 0 && (
          <div className="new-sets-banner">
            <Sparkles size={16} />
            <span>
              <strong>
                {newlyDiscoveredNames.length} New Booster Set
                {newlyDiscoveredNames.length > 1 ? 's' : ''} Added:
              </strong>{' '}
              {newlyDiscoveredNames.join(', ')}
            </span>
          </div>
        )}

        {/* Compact Single-Row Filter Bar: Era Pill Tabs + Series Popover */}
        <div className="filter-bar-row">
          <div className="era-filter-bar" role="tablist" aria-label="Filter booster sets by era">
            {ERA_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={eraFilter === f.id}
                className={eraFilter === f.id ? 'active' : ''}
                title={f.title}
                onClick={() => handleSelectEra(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="series-popover-wrap" ref={seriesPopoverRef}>
            <button
              type="button"
              className={`series-popover-trigger ${seriesFilter !== 'all' ? 'has-selection' : ''} ${seriesMenuOpen ? 'open' : ''}`}
              aria-expanded={seriesMenuOpen}
              aria-haspopup="listbox"
              onClick={() => setSeriesMenuOpen((prev) => !prev)}
            >
              <span className="series-trigger-label">Series:</span>
              <strong>
                {activeSeriesObj
                  ? activeSeriesObj.shortName
                  : `All (${availableSeriesInEra.length})`}
              </strong>
              <ChevronDown size={15} className="series-trigger-chevron" />
            </button>

            {seriesFilter !== 'all' && (
              <button
                type="button"
                className="series-clear-chip-btn"
                onClick={() => handleSelectSeries('all')}
                aria-label="Clear series filter"
                title="Show all series in this era"
              >
                <X size={13} />
              </button>
            )}

            {seriesMenuOpen && (
              <div className="series-popover-panel" role="listbox" aria-label="Choose a series">
                <div className="series-popover-header">
                  <span>Select Series</span>
                  <small>{availableSeriesInEra.length} available</small>
                </div>
                <div className="series-popover-grid">
                  <button
                    type="button"
                    role="option"
                    aria-selected={seriesFilter === 'all'}
                    className={`series-popover-option ${seriesFilter === 'all' ? 'active' : ''}`}
                    onClick={() => handleSelectSeries('all')}
                  >
                    <span>All Series</span>
                    <small>
                      {availableSeriesInEra.reduce((sum, s) => sum + (setCountBySeries[s.id] ?? 0), 0)}
                    </small>
                  </button>
                  {availableSeriesInEra.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      role="option"
                      aria-selected={seriesFilter === s.id}
                      className={`series-popover-option ${seriesFilter === s.id ? 'active' : ''}`}
                      onClick={() => handleSelectSeries(s.id)}
                    >
                      <span>{s.shortName}</span>
                      {setCountBySeries[s.id] ? <small>{setCountBySeries[s.id]}</small> : null}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {loading && sets.length === 0 ? (
          <div className="sets-loading-box">
            <span className="spinner-dot" />
            <span>Loading all released Pokémon TCG booster sets…</span>
          </div>
        ) : groupedBySeries.length === 0 ? (
          <div className="sets-empty-box">
            <p>No booster sets matched &ldquo;{searchQuery}&rdquo;. Try another set or clear filters.</p>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                setSearchQuery('')
                setEraFilter('all')
                setSeriesFilter('all')
              }}
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="series-groups-list">
            {groupedBySeries.map(({ series, sets: seriesSets }) => (
              <div key={series.id} className="series-group-block">
                <div className="series-group-heading">
                  <div className="series-group-title-wrap">
                    {series.logoUrl && (
                      <img
                        src={series.logoUrl}
                        alt={`${series.name} series logo`}
                        className="series-group-logo"
                        loading="lazy"
                        draggable={false}
                      />
                    )}
                    <div>
                      <h4>{series.name} Series</h4>
                      <span>
                        {series.years} • {seriesSets.length}{' '}
                        {seriesSets.length === 1 ? 'Booster Set' : 'Booster Sets'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="set-pack-grid">
                  {seriesSets.map((setItem) => {
                    const packPricing = getPackPricingGbp(setItem.id, setItem.seriesId)
                    const totalToday = packPricing.todayPriceGbp * packQty
                    const totalRrp = packPricing.releaseRrpGbp * packQty
                    const setFoil =
                      staticFoilVariants[hashStringToSeed(setItem.id) % staticFoilVariants.length]
                    return (
                      <div
                        key={setItem.id}
                        role="button"
                        tabIndex={0}
                        className="set-pack-card modern-pack-tile"
                        style={
                          {
                            '--series-accent': setItem.accentPrimary,
                            '--series-accent-2': setItem.accentSecondary,
                            '--series-foil-bg': setItem.foilBg,
                          } as React.CSSProperties
                        }
                        onClick={() => onSelectSet(setItem)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            onSelectSet(setItem)
                          }
                        }}
                      >
                        {/* Official Set Logo Above the Pack Front */}
                        <div className="set-card-logo-header">
                          {setItem.logoUrl ? (
                            <img
                              src={setItem.logoUrl}
                              alt={`${setItem.name} logo`}
                              className="set-card-top-logo"
                              loading="lazy"
                              draggable={false}
                            />
                          ) : (
                            <span className="set-card-top-text-logo">{setItem.name}</span>
                          )}
                        </div>

                        {/* Real Uncropped Pack Front (100% unobstructed top!) + Sleek Bottom-Left Chase Card */}
                        <div className="set-mini-foil-wrap set-mini-real-wrapper">
                          {setItem.isNew && <span className="set-new-badge">NEW</span>}
                          <div className="set-mini-foil-body set-mini-real-body">
                            {(setItem.officialPackArtUrl || setItem.featuredCardImageUrl) && (
                              <img
                                src={setItem.officialPackArtUrl || setItem.featuredCardImageUrl}
                                alt={`${setItem.name} booster pack front`}
                                className="set-mini-real-pack-full"
                                loading="lazy"
                                draggable={false}
                              />
                            )}

                            {setFoil && (
                              <>
                                <img
                                  src={setFoil.bumpUrl}
                                  alt=""
                                  aria-hidden="true"
                                  className="factory-foil-static-bump is-shelf"
                                />
                                <img
                                  src={setFoil.specUrl}
                                  alt=""
                                  aria-hidden="true"
                                  className="factory-foil-static-spec is-shelf"
                                />
                              </>
                            )}

                            {setItem.featuredCardImageUrl && (
                              <div
                                className="set-mini-chase-card tilted-chase"
                                title={`Top Chase Card from ${setItem.name}`}
                              >
                                <img
                                  src={setItem.featuredCardImageUrl}
                                  alt={`${setItem.name} top chase card`}
                                  loading="lazy"
                                  draggable={false}
                                />
                              </div>
                            )}

                            {/* Quick Chase List Preview Pill */}
                            <button
                              type="button"
                              className="set-chase-preview-btn"
                              onClick={(e) => {
                                e.stopPropagation()
                                onPreviewChase(setItem)
                              }}
                              title={`View top chase cards & start a Chase Hunt in ${setItem.name}`}
                            >
                              <Eye size={12} />
                              <span>Chase</span>
                            </button>

                            {setItem.symbolUrl && (
                              <img
                                src={setItem.symbolUrl}
                                alt=""
                                aria-hidden="true"
                                className="set-mini-symbol"
                                loading="lazy"
                                draggable={false}
                              />
                            )}
                          </div>
                        </div>

                        <div className="set-pack-meta">
                          <strong title={setItem.name}>{setItem.name}</strong>
                          <div
                            className="set-pack-price-strip tabular-nums"
                            title={`${packQty === 1 ? "Today's sealed pack" : `${qtyCtaLabel} today`} price: ${formatGbp(totalToday)} • Release UK RRP: ${formatGbp(totalRrp)}`}
                          >
                            <span className="strip-today">{formatGbp(totalToday)}</span>
                            <span className="strip-rrp">
                              RRP {totalRrp === 0 ? 'Free' : formatGbp(totalRrp)}
                            </span>
                          </div>
                          <div className="set-pack-meta-row">
                            <span className="tabular-nums">{setItem.cardCount} cards</span>
                            <span className="series-rip-cta">
                              {qtyCtaLabel} <ChevronRight size={13} />
                            </span>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
