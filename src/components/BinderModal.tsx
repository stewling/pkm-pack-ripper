import React, { useMemo, useState } from 'react'
import { BookOpen, Cookie, Trash2, X } from 'lucide-react'
import type { PackCard, SavedBinderEntry } from '../types'
import { PokemonCardView } from './PokemonCardView'
import { formatUsdAsGbp } from '../lib/currency'

interface BinderModalProps {
  entries: SavedBinderEntry[]
  packsRipped: number
  userCookieId: string
  onClose: () => void
  onInspectCard: (card: PackCard) => void
  onClearBinder: () => void
}

type FilterMode = 'all' | 'hits' | 'chase'
type SortMode = 'recent' | 'value' | 'rarity'

export const BinderModal: React.FC<BinderModalProps> = ({
  entries,
  packsRipped,
  userCookieId,
  onClose,
  onInspectCard,
  onClearBinder,
}) => {
  const [filter, setFilter] = useState<FilterMode>('all')
  const [sortBy, setSortBy] = useState<SortMode>('value')

  const totalCards = useMemo(
    () => entries.reduce((sum, e) => sum + e.count, 0),
    [entries],
  )

  const totalValue = useMemo(
    () =>
      entries.reduce(
        (sum, e) => sum + (e.card.marketPriceUsd ?? 0) * e.count,
        0,
      ),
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
                  title="Your binder is stored directly in browser cookies so every user/device has their own private binder"
                >
                  <Cookie size={12} />
                  Cookie Binder • {userCookieId}
                </span>
              </div>
              <p>
                {packsRipped} {packsRipped === 1 ? 'pack' : 'packs'} ripped • {totalCards} total cards ({entries.length} unique) • Est. Value {formatUsdAsGbp(totalValue)}
              </p>
            </div>
          </div>

          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close binder">
            <X size={18} />
          </button>
        </div>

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
                title="Clear binder cookies for this browser"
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
              <p>No cards in this browser&apos;s binder yet. Pick any booster series and rip a pack!</p>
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
      </div>
    </div>
  )
}
