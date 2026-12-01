import React, { useMemo } from 'react'
import { Sparkles, X } from 'lucide-react'
import type { PackCard } from '../types'
import { PokemonCardView } from './PokemonCardView'
import { formatUsdAsGbp } from '../lib/currency'
import { getCardAmbientPalette, getCardHoloStyle } from '../lib/ambientColor'

interface CardInspectModalProps {
  card: PackCard
  onClose: () => void
}

export const CardInspectModal: React.FC<CardInspectModalProps> = ({ card, onClose }) => {
  const ambient = useMemo(() => getCardAmbientPalette(card, true), [card])
  const holoStyle = useMemo(() => getCardHoloStyle(card), [card])

  return (
    <div className="modal-backdrop inspect-backdrop" onClick={onClose}>
      <div
        className="inspect-modal inspect-showcase"
        style={
          {
            '--inspect-glow-1': ambient.primary,
            '--inspect-glow-2': ambient.secondary,
          } as React.CSSProperties
        }
        onClick={(e) => e.stopPropagation()}
      >
        <div className="inspect-ambient-glow" aria-hidden="true" />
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
            <span className="inspect-hint">Move cursor or tilt phone for 3D holographic foil</span>
          </div>

          <div className="inspect-details">
            <div className="inspect-badge-row">
              <span className={`rarity-chip tier-chip-${card.hitTier}`}>{card.displayRarity}</span>
              {holoStyle !== 'standard' && (
                <span className="holo-shader-pill">
                  <Sparkles size={11} />
                  {holoStyle === 'cosmos'
                    ? 'Cosmos Holo'
                    : holoStyle === 'etched-sir'
                      ? 'Etched SIR'
                      : 'Gold Hyper'}
                </span>
              )}
            </div>

            <h2>{card.name}</h2>
            <p className="inspect-set">
              {card.setName} • #{card.localId}
            </p>

            {/* Hero Value Highlight */}
            <div className="inspect-value-banner tabular-nums">
              <span>Est. Market Value</span>
              <strong>
                {card.marketPriceUsd !== null ? formatUsdAsGbp(card.marketPriceUsd) : 'Not tracked'}
              </strong>
            </div>

            <dl className="inspect-spec-list inspect-stat-chips">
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
                  <dd className="tabular-nums">{card.hp}</dd>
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
            </dl>
          </div>
        </div>
      </div>
    </div>
  )
}
