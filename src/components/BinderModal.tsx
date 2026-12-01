import React, { useMemo, useState } from 'react'
import { BookOpen, ChevronRight, Cookie, Eye, Layers, Trash2, X } from 'lucide-react'
import type { PackCard, SavedBinderEntry } from '../types'
import type { BoosterSetOption } from '../lib/seriesCatalog'
import { PokemonCardView } from './PokemonCardView'
import { formatUsdAsGbp } from '../lib/currency'

interface BinderModalProps {
  entries: SavedBinderEntry[]
  allSets: BoosterSetOption[]
  packsRipped: number
  userCookieId: string
  onClose: () => void
  onInspectCard: (card: PackCard) => void
  onClearBinder: () => void
  onRipSet?: (setOption: BoosterSetOption) => void
  onPreviewSetChase?: (setOption: BoosterSetOption) => void
}

type BinderTab = 'cards' | 'sets'
type FilterMode = 'all' | 'hits' | 'chase'
type SortMode = 'recent' | 'value' | 'rarity'

export const BinderModal: React.FC<BinderModalProps> = ({
  entries,
  allSets,
  packsRipped,
  userCookieId,
  onClose,
  onInspectCard,
  onClearBinder,
  onRipSet,
  onPreviewSetChase,
}) => {
  const [activeTab, setActiveTab] = useState<BinderTab>('cards')
  const [filter, setFilter] = useState<FilterMode>('all')
  const [sortBy, setSortBy] = useState<SortMode>('value')

  const totalCards = useMemo(() => entries.reduce((sum, e) => sum + e.count, 0), [entries])

  const totalValue = useMemo(
    () => entries.reduce((sum, e) => sum + (e.card.marketPriceUsd ?? 0) * e.count, 0),
    [entries],
  )

  const filtered = useMemo(() => {
    const base = entries.filter((entry) => {
      if (filter === 'hits') return entry.card.hitTier >= 2
      if (filter === 'chase') return entry.card.hitTier >= 3
      return true
    })

    return [...base].sort((a, b) => {
      if (sortBy === 'value') {
        return (b.card.marketPriceUsd ?? 0) - (a.card.marketPriceUsd ?? 0)
      }
      if (sortBy === 'rarity') {
        if (b.card.hitTier !== a.card.hitTier) return b.card.hitTier - a.card.hitTier
        return (b.card.marketPriceUsd ?? 0) - (a.card.marketPriceUsd ?? 0)
      }
      return b.lastPulledAt - a.lastPulledAt
    })
  }, [entries, filter, sortBy])

  // Master Set Completion Progress grouped by set
  const setProgressRows = useMemo(() => {
    const setLookup = new Map<string, BoosterSetOption>()
    const setByNameLookup = new Map<string, BoosterSetOption>()
    for (const st of allSets) {
      setLookup.set(st.id.toLowerCase(), st)
      setByNameLookup.set(st.name.toLowerCase(), st)
    }

    const grouped = new Map<
      string,
      {
        setId: string
        setName: string
        setOption: BoosterSetOption | null
        uniqueCardIds: Set<string>
        totalCopies: number
        hitsCount: number
        valueUsd: number
      }
    >()

    for (const entry of entries) {
      const rawId = (entry.card.setId || '').toLowerCase()
      const rawName = (entry.card.setName || 'Unknown Set').toLowerCase()
      const matchedOpt = setLookup.get(rawId) || setByNameLookup.get(rawName) || null
      const key = matchedOpt?.id || rawId || rawName

      let row = grouped.get(key)
      if (!row) {
        row = {
          setId: matchedOpt?.id || entry.card.setId || key,
          setName: matchedOpt?.name || entry.card.setName || 'Pokémon TCG',
          setOption: matchedOpt,
          uniqueCardIds: new Set<string>(),
          totalCopies: 0,
          hitsCount: 0,
          valueUsd: 0,
        }
        grouped.set(key, row)
      }
      row.uniqueCardIds.add(entry.card.id)
      row.totalCopies += entry.count
      if (entry.card.hitTier >= 2) row.hitsCount += 1
      row.valueUsd += (entry.card.marketPriceUsd ?? 0) * entry.count
    }

    const SUBSET_TOTALS: Record<string, number> = {
      '30th-c': 30,
      '30th classic collection': 30,
      cel25cc: 25,
      'celebrations classic collection': 25,
      swsh45sv: 122,
      sma: 94,
    }

    return Array.from(grouped.values())
      .map((r) => {
        const subsetTotal =
          SUBSET_TOTALS[r.setId.toLowerCase()] ?? SUBSET_TOTALS[r.setName.toLowerCase()] ?? 0
        const totalInSet = Math.max(
          r.setOption?.cardCount ?? subsetTotal,
          r.uniqueCardIds.size,
        )
        const pct = totalInSet > 0 ? Math.min(100, (r.uniqueCardIds.size / totalInSet) * 100) : 0
        return {
          ...r,
          uniqueCount: r.uniqueCardIds.size,
          totalInSet,
          pct,
        }
      })
      .sort((a, b) => {
        if (b.pct !== a.pct) return b.pct - a.pct
        return b.uniqueCount - a.uniqueCount
      })
  }, [entries, allSets])

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel binder-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-row">
            <BookOpen size={20} />
            <div>
              <div className="binder-title-inline">
                <h2>My Pull Binder</h2>
                <span
                  className="cookie-id-pill"
                  title="Your binder is stored directly in this browser so every device keeps its own private collection"
                >
                  <Cookie size={12} />
                  Cookie Binder • {userCookieId}
                </span>
              </div>
              <p className="tabular-nums">
                {packsRipped} {packsRipped === 1 ? 'pack' : 'packs'} ripped • {totalCards} total
                cards ({entries.length} unique across {setProgressRows.length}{' '}
                {setProgressRows.length === 1 ? 'set' : 'sets'}) • Est. Value{' '}
                {formatUsdAsGbp(totalValue)}
              </p>
            </div>
          </div>

          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close binder">
            <X size={18} />
          </button>
        </div>

        {/* Binder Mode Switcher: My Cards vs Master Set Progress */}
        <div className="binder-view-tabs">
          <button
            type="button"
            className={activeTab === 'cards' ? 'active' : ''}
            onClick={() => setActiveTab('cards')}
          >
            <BookOpen size={14} />
            My Cards ({entries.length})
          </button>
          <button
            type="button"
            className={activeTab === 'sets' ? 'active' : ''}
            onClick={() => setActiveTab('sets')}
          >
            <Layers size={14} />
            Set Progress ({setProgressRows.length})
          </button>
        </div>

        {activeTab === 'cards' ? (
          <>
            <div className="binder-controls">
              <div className="segmented-tabs">
                <button
                  type="button"
                  className={filter === 'all' ? 'active' : ''}
                  onClick={() => setFilter('all')}
                >
                  All ({entries.length})
                </button>
                <button
                  type="button"
                  className={filter === 'hits' ? 'active' : ''}
                  onClick={() => setFilter('hits')}
                >
                  Holo+ Hits ({entries.filter((e) => e.card.hitTier >= 2).length})
                </button>
                <button
                  type="button"
                  className={filter === 'chase' ? 'active' : ''}
                  onClick={() => setFilter('chase')}
                >
                  IR / UR / Chase ({entries.filter((e) => e.card.hitTier >= 3).length})
                </button>
              </div>

              <div className="binder-right-controls">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortMode)}
                  className="binder-select"
                  aria-label="Sort binder cards"
                >
                  <option value="value">Sort: Highest Value</option>
                  <option value="rarity">Sort: Rarity Tier</option>
                  <option value="recent">Sort: Most Recent</option>
                </select>

                {entries.length > 0 && (
                  <button
                    type="button"
                    className="btn-danger-ghost"
                    onClick={onClearBinder}
                    title="Clear binder for this browser"
                  >
                    <Trash2 size={15} />
                    Clear
                  </button>
                )}
              </div>
            </div>

            <div className="binder-body">
              {filtered.length === 0 ? (
                <div className="binder-empty">
                  <p>
                    No cards in this browser&apos;s binder yet. Pick any booster series and rip a
                    pack!
                  </p>
                </div>
              ) : (
                <div className="binder-grid">
                  {filtered.map((entry) => (
                    <div
                      key={`${entry.card.id}-${entry.card.finish}`}
                      className={`binder-item tier-tile-${entry.card.hitTier}`}
                      onClick={() => onInspectCard(entry.card)}
                    >
                      {entry.count > 1 && <span className="binder-qty">×{entry.count}</span>}
                      <PokemonCardView card={entry.card} size="sm" showBadge />
                      <div className="summary-tile-meta">
                        <strong title={entry.card.name}>{entry.card.name}</strong>
                        <div className="summary-tile-sub">
                          <span className={`rarity-dot tier-dot-${entry.card.hitTier}`} />
                          <span className="summary-rarity-text">{entry.card.displayRarity}</span>
                          {entry.card.marketPriceUsd !== null && (
                            <span className="summary-price">
                              {formatUsdAsGbp(entry.card.marketPriceUsd)}
                            </span>
                          )}
                        </div>
                        <span className="summary-set-name">{entry.card.setName}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="binder-body">
            {setProgressRows.length === 0 ? (
              <div className="binder-empty">
                <p>Rip your first pack to start tracking Master Set completion across all 150 sets!</p>
              </div>
            ) : (
              <div className="binder-set-progress-list">
                {setProgressRows.map((row) => (
                  <div key={row.setId} className="set-progress-row">
                    <div className="set-progress-head">
                      <div className="set-progress-title">
                        {row.setOption?.symbolUrl && (
                          <img
                            src={row.setOption.symbolUrl}
                            alt=""
                            className="set-progress-symbol"
                          />
                        )}
                        <div>
                          <strong>{row.setName}</strong>
                          <span className="set-progress-sub tabular-nums">
                            {row.hitsCount} Holo+ hits • {row.totalCopies} total cards •{' '}
                            {formatUsdAsGbp(row.valueUsd)}
                          </span>
                        </div>
                      </div>

                      <div className="set-progress-right">
                        <span className="set-progress-pct tabular-nums">
                          {row.uniqueCount} / {row.totalInSet} ({row.pct.toFixed(1)}%)
                        </span>
                        {row.setOption && (
                          <div className="set-progress-actions">
                            {onPreviewSetChase && (
                              <button
                                type="button"
                                className="set-progress-mini-btn"
                                onClick={() => {
                                  onClose()
                                  onPreviewSetChase(row.setOption!)
                                }}
                                title="View top chase cards & see which ones you still need"
                              >
                                <Eye size={13} />
                                Chases
                              </button>
                            )}
                            {onRipSet && (
                              <button
                                type="button"
                                className="set-progress-mini-btn primary"
                                onClick={() => {
                                  onClose()
                                  onRipSet(row.setOption!)
                                }}
                              >
                                Rip <ChevronRight size={13} />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="set-progress-bar-track">
                      <div
                        className="set-progress-bar-fill"
                        style={{ width: `${Math.max(2, row.pct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
