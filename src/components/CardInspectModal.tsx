import React from 'react'
import { X } from 'lucide-react'
import type { PackCard } from '../types'
import { PokemonCardView } from './PokemonCardView'
import { formatUsdAsGbp } from '../lib/currency'

interface CardInspectModalProps {
  card: PackCard
  onClose: () => void
}

export const CardInspectModal: React.FC<CardInspectModalProps> = ({
  card,
  onClose,
}) => {
  return (
    <div className="modal-backdrop inspect-backdrop" onClick={onClose}>
      <div className="inspect-modal" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="icon-btn inspect-close"
          onClick={onClose}
          aria-label="Close card inspector"
        >
          <X size={20} />
        </button>

        <div className="inspect-layout">
          <div className="inspect-card-wrap">
            <PokemonCardView card={card} size="lg" showBadge />
            <span className="inspect-hint">Move cursor over card to tilt holographic foil</span>
          </div>

          <div className="inspect-details">
            <span className={`rarity-chip tier-chip-${card.hitTier}`}>
              {card.displayRarity}
            </span>
            <h2>{card.name}</h2>
            <p className="inspect-set">
              {card.setName} • #{card.localId}
            </p>

            <dl className="inspect-spec-list">
              <div>
                <dt>Pack Slot</dt>
                <dd>{card.slotLabel}</dd>
              </div>
              <div>
                <dt>Category</dt>
                <dd>{card.category}</dd>
              </div>
              {card.hp && (
                <div>
                  <dt>HP</dt>
                  <dd>{card.hp}</dd>
                </div>
              )}
              {card.types && card.types.length > 0 && (
                <div>
                  <dt>Type</dt>
                  <dd>{card.types.join(', ')}</dd>
                </div>
              )}
              {card.illustrator && (
                <div>
                  <dt>Illustrator</dt>
                  <dd>{card.illustrator}</dd>
                </div>
              )}
              <div>
                <dt>Est. Market Value</dt>
                <dd className="inspect-price">
                  {card.marketPriceUsd !== null
                    ? `${formatUsdAsGbp(card.marketPriceUsd)} GBP`
                    : 'Not tracked'}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </div>
  )
}
