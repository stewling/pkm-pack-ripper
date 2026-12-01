import React, { useEffect, useMemo, useState } from 'react'
import { Check, Crosshair, Sparkles, X } from 'lucide-react'
import type { BoosterSetOption } from '../lib/seriesCatalog'
import type { PackCard, SavedBinderEntry } from '../types'
import { getTopChaseCardsForSet } from '../lib/tcgdex'
import { formatUsdAsGbp } from '../lib/currency'
import { formatGbp, getPackPricingGbp } from '../lib/packPricing'
import { PokemonCardView } from './PokemonCardView'

interface SetChaseModalProps {
  setOption: BoosterSetOption
  binderEntries: SavedBinderEntry[]
  activeHuntCardId?: string
  onClose: () => void
  onRipSet: (setOption: BoosterSetOption) => void
  onStartHunt: (setOption: BoosterSetOption, targetCard: PackCard) => void
  onInspectCard: (card: PackCard) => void
}

export const SetChaseModal: React.FC<SetChaseModalProps> = ({
  setOption,
  binderEntries,
  activeHuntCardId,
  onClose,
  onRipSet,
  onStartHunt,
  onInspectCard,
}) => {
  const [cards, setCards] = useState<PackCard[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const ownedCardIds = useMemo(
    () => new Set(binderEntries.map((e) => e.card.id)),
    [binderEntries],
  )

  const pricing = useMemo(
    () => getPackPricingGbp(setOption.id, setOption.seriesId),
    [setOption.id, setOption.seriesId],
  )

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    void getTopChaseCardsForSet(setOption, 12)
      .then((res) => {
        if (!cancelled) {
          setCards(res)
          setLoading(false)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError('Could not load live chase cards for this set right now.')
          setLoading(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [setOption])

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel chase-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-row">
            <Sparkles size={20} className="chase-modal-icon" />
            <div>
              <div className="binder-title-inline">
                <h2>{setOption.name} — Top Chase Cards</h2>
                <span className="chase-price-pill">
                  Today {formatGbp(pricing.todayPriceGbp)} • RRP{' '}
                  {pricing.releaseRrpGbp === 0 ? 'Free' : formatGbp(pricing.releaseRrpGbp)}
                </span>
              </div>
              <p>
                {setOption.seriesName} • {setOption.cardCount} cards • Preview top hits or pick a
                card to start a Chase Hunt
              </p>
            </div>
          </div>

          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close chase list">
            <X size={18} />
          </button>
        </div>

        <div className="chase-modal-body">
          {loading ? (
            <div className="sets-loading-box">
              <span className="spinner-dot" />
              <span>Loading live chase cards &amp; GBP prices for {setOption.name}…</span>
            </div>
          ) : error ? (
            <div className="binder-empty">
              <p>{error}</p>
            </div>
          ) : cards.length === 0 ? (
            <div className="binder-empty">
              <p>No chase cards found for this set.</p>
            </div>
          ) : (
            <div className="chase-preview-grid">
              {cards.map((card, idx) => {
                const isOwned = ownedCardIds.has(card.id)
                const isHunting = activeHuntCardId === card.id
                return (
                  <div
                    key={card.uid}
                    className={`chase-preview-tile tier-tile-${card.hitTier}`}
                    onClick={() => onInspectCard(card)}
                  >
                    <div className="chase-tile-badges">
                      <span className="chase-rank-badge">#{idx + 1}</span>
                      {isOwned && (
                        <span className="chase-owned-badge">
                          <Check size={11} /> Owned
                        </span>
                      )}
                    </div>

                    <PokemonCardView card={card} size="sm" showBadge />

                    <div className="summary-tile-meta">
                      <strong title={card.name}>{card.name}</strong>
                      <div className="summary-tile-sub">
                        <span className={`rarity-dot tier-dot-${card.hitTier}`} />
                        <span className="summary-rarity-text">{card.displayRarity}</span>
                        {card.marketPriceUsd !== null && (
                          <span className="summary-price">
                            {formatUsdAsGbp(card.marketPriceUsd)}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        className={`chase-hunt-tile-btn ${isHunting ? 'active' : ''}`}
                        onClick={(e) => {
                          e.stopPropagation()
                          onStartHunt(setOption, card)
                        }}
                      >
                        <Crosshair size={13} />
                        {isHunting ? 'Hunting This Card' : 'Hunt This Card'}
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div className="chase-modal-footer">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Close
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              onClose()
              onRipSet(setOption)
            }}
          >
            <Sparkles size={16} />
            Rip {setOption.name}
          </button>
        </div>
      </div>
    </div>
  )
}
