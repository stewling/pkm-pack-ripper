import React from 'react'
import { ArrowLeft, Award, Layers, PoundSterling, RotateCcw, Sparkles } from 'lucide-react'
import type { GeneratedPack, PackCard } from '../types'
import { PokemonCardView } from './PokemonCardView'
import { formatUsdAsGbp } from '../lib/currency'

interface PackSummaryProps {
  pack: GeneratedPack
  onRipAnother: () => void
  onChooseAnotherSet: () => void
  onInspectCard: (card: PackCard) => void
  onOpenBinder: () => void
}

export const PackSummary: React.FC<PackSummaryProps> = ({
  pack,
  onRipAnother,
  onChooseAnotherSet,
  onInspectCard,
  onOpenBinder,
}) => {
  const hitsCount = pack.revealOrder.filter((c) => c.hitTier >= 2).length
  const ripAnotherLabel =
    pack.setId === 'stewling'
      ? 'Stewling Pack'
      : /\bpack$/i.test(pack.setName.trim())
        ? pack.setName
        : `${pack.setName} Pack`

  return (
    <div className="summary-stage">
      <div className="summary-header">
        <div className="summary-title-group">
          <span className="summary-eyebrow">
            <Sparkles size={13} />
            {pack.setName.toUpperCase()}
            {pack.setId !== 'stewling' ? ` (${pack.seriesName.toUpperCase()})` : ''}
            {pack.packFormatBadge ? ` • ${pack.packFormatBadge.toUpperCase()}` : ' • OPENED'}
          </span>
          <h2>
            {pack.specialEventLabel ? `🔥 ${pack.specialEventLabel}` : 'Pack Pull Summary'}
          </h2>
        </div>

        <div className="summary-stats">
          <div className="stat-chip">
            <PoundSterling size={15} />
            <div>
              <span className="stat-label">Est. Pack Value</span>
              <strong>{formatUsdAsGbp(pack.totalValueUsd)}</strong>
            </div>
          </div>

          <div className="stat-chip">
            <Award size={15} />
            <div>
              <span className="stat-label">Best Pull</span>
              <strong>{pack.bestPull.name}</strong>
            </div>
          </div>

          <div className="stat-chip">
            <Layers size={15} />
            <div>
              <span className="stat-label">Holo+ Hits</span>
              <strong>
                {hitsCount} / {pack.revealOrder.length}
              </strong>
            </div>
          </div>
        </div>
      </div>

      <div className="summary-actions-bar">
        <button type="button" className="btn-primary btn-rip-again" onClick={onRipAnother}>
          <RotateCcw size={17} />
          Rip Another {ripAnotherLabel}
        </button>
        <button type="button" className="btn-ghost" onClick={onChooseAnotherSet}>
          <ArrowLeft size={16} />
          Rip New Pack
        </button>
        <button type="button" className="btn-ghost" onClick={onOpenBinder}>
          Open My Binder
        </button>
      </div>

      <div className="summary-grid">
        {pack.revealOrder.map((card, index) => (
          <div
            key={card.uid}
            className={`summary-card-tile tier-tile-${card.hitTier}`}
            onClick={() => onInspectCard(card)}
          >
            <div className="summary-tile-top">
              <span className="summary-slot-index">#{index + 1}</span>
              <span className="summary-slot-name">{card.slotLabel}</span>
            </div>

            <PokemonCardView card={card} size="sm" showBadge />

            <div className="summary-tile-meta">
              <strong title={card.name}>{card.name}</strong>
              <div className="summary-tile-sub">
                <span className={`rarity-dot tier-dot-${card.hitTier}`} />
                <span className="summary-rarity-text">{card.displayRarity}</span>
                {card.marketPriceUsd !== null && (
                  <span className="summary-price">{formatUsdAsGbp(card.marketPriceUsd)}</span>
                )}
              </div>
              <span className="summary-set-name">{card.setName}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
