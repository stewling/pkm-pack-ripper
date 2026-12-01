import React, { useEffect, useState } from 'react'
import {
  ArrowLeft,
  Award,
  Check,
  Copy,
  Download,
  Layers,
  PoundSterling,
  RotateCcw,
  Sparkles,
} from 'lucide-react'
import type { GeneratedPack, PackCard } from '../types'
import { PokemonCardView } from './PokemonCardView'
import { formatUsdAsGbp } from '../lib/currency'
import { getPackPricingGbp } from '../lib/packPricing'
import { copyPullCardPng, downloadPullCardPng } from '../lib/pullCardExport'

interface PackSummaryProps {
  pack: GeneratedPack
  boxProgress?: {
    modeLabel: string
    openedCount: number
    totalPacks: number
  } | null
  onRipAnother: () => void
  onFinishBoxSummary?: () => void
  onChooseAnotherSet: () => void
  onInspectCard: (card: PackCard) => void
  onOpenBinder: () => void
}

export const PackSummary: React.FC<PackSummaryProps> = ({
  pack,
  boxProgress = null,
  onRipAnother,
  onFinishBoxSummary,
  onChooseAnotherSet,
  onInspectCard,
  onOpenBinder,
}) => {
  const [animatedValueUsd, setAnimatedValueUsd] = useState(0)
  const [exportState, setExportState] = useState<'idle' | 'saving' | 'copied'>('idle')

  const hitsCount = pack.revealOrder.filter((c) => c.hitTier >= 2).length
  const ripAnotherLabel =
    pack.setId === 'stewling'
      ? 'Stewling Pack'
      : /\bpack$/i.test(pack.setName.trim())
        ? pack.setName
        : `${pack.setName} Pack`

  // Crisp odometer count-up on Estimated Pack Value
  useEffect(() => {
    const target = pack.totalValueUsd
    if (target <= 0) {
      setAnimatedValueUsd(0)
      return
    }
    let raf = 0
    const duration = 520
    const start = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - t, 3)
      setAnimatedValueUsd(target * eased)
      if (t < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [pack.id, pack.totalValueUsd])

  const buildReceipt = () => {
    const sorted = [...pack.revealOrder].sort((a, b) => {
      if (b.hitTier !== a.hitTier) return b.hitTier - a.hitTier
      return (b.marketPriceUsd ?? 0) - (a.marketPriceUsd ?? 0)
    })
    const pricing = getPackPricingGbp(pack.setId, pack.seriesId)
    return {
      title: pack.setName,
      badgeText: pack.packFormatBadge || pack.seriesName,
      subtitle: `${pack.revealOrder.length} cards opened • ${pack.seriesName}`,
      totalValueUsd: pack.totalValueUsd,
      hitsCount,
      totalCards: pack.revealOrder.length,
      costTodayGbp: pricing.todayPriceGbp,
      bestPull: pack.bestPull,
      runnerUps: sorted.filter((c) => c.uid !== pack.bestPull.uid).slice(0, 3),
    }
  }

  const handleSavePng = async () => {
    setExportState('saving')
    await downloadPullCardPng(buildReceipt(), `stewling-${pack.setId}-pull.png`)
    setExportState('idle')
  }

  const handleCopyPng = async () => {
    setExportState('saving')
    const ok = await copyPullCardPng(buildReceipt())
    setExportState(ok ? 'copied' : 'idle')
    if (ok) window.setTimeout(() => setExportState('idle'), 2000)
  }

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
              <strong className="tabular-nums">{formatUsdAsGbp(animatedValueUsd)}</strong>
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
              <strong className="tabular-nums">
                {hitsCount} / {pack.revealOrder.length}
              </strong>
            </div>
          </div>
        </div>
      </div>

      <div className="summary-actions-bar">
        {boxProgress && boxProgress.openedCount >= boxProgress.totalPacks && onFinishBoxSummary ? (
          <button type="button" className="btn-primary btn-rip-again" onClick={onFinishBoxSummary}>
            <Award size={17} />
            View Full {boxProgress.modeLabel} Summary
          </button>
        ) : boxProgress ? (
          <button type="button" className="btn-primary btn-rip-again" onClick={onRipAnother}>
            <RotateCcw size={17} />
            Rip Pack {boxProgress.openedCount + 1} of {boxProgress.totalPacks}
          </button>
        ) : (
          <button type="button" className="btn-primary btn-rip-again" onClick={onRipAnother}>
            <RotateCcw size={17} />
            Rip Another {ripAnotherLabel}
          </button>
        )}
        <button type="button" className="btn-ghost" onClick={onChooseAnotherSet}>
          <ArrowLeft size={16} />
          Rip New Pack
        </button>
        <button type="button" className="btn-ghost" onClick={onOpenBinder}>
          Open My Binder
        </button>
        <button
          type="button"
          className="btn-ghost"
          onClick={() => void handleSavePng()}
          disabled={exportState === 'saving'}
          title="Download a shareable Pull Card PNG for Discord, WhatsApp, or Reddit"
        >
          <Download size={15} />
          Save Pull Card
        </button>
        <button
          type="button"
          className="btn-ghost"
          onClick={() => void handleCopyPng()}
          disabled={exportState === 'saving'}
          title="Copy Pull Card PNG directly to clipboard"
        >
          {exportState === 'copied' ? <Check size={15} /> : <Copy size={15} />}
          {exportState === 'copied' ? 'Copied!' : 'Copy PNG'}
        </button>
      </div>

      <div className="summary-grid">
        {pack.revealOrder.map((card, index) => (
          <div
            key={card.uid}
            className={`summary-card-tile summary-cascade-tile tier-tile-${card.hitTier}`}
            style={{ '--tile-idx': Math.min(index, 12) } as React.CSSProperties}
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
                  <span className="summary-price">
                    {formatUsdAsGbp(card.marketPriceUsd)}
                  </span>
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
