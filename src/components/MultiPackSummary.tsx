import React, { useMemo, useState } from 'react'
import {
  ArrowLeft,
  Award,
  Check,
  Copy,
  Download,
  Layers,
  Package,
  PoundSterling,
  RotateCcw,
  Sparkles,
} from 'lucide-react'
import type { GeneratedPack, PackCard } from '../types'
import { PokemonCardView } from './PokemonCardView'
import { formatUsdAsGbp, usdToGbp } from '../lib/currency'
import { formatGbp } from '../lib/packPricing'
import { copyPullCardPng, downloadPullCardPng } from '../lib/pullCardExport'

export interface MultiPackBatchResult {
  setId: string
  setName: string
  seriesName: string
  packCount: number
  modeLabel: string // e.g. "ETB (9 Packs)" or "Booster Box (36 Packs)"
  packs: GeneratedPack[]
  allCards: PackCard[]
  totalValueUsd: number
  todayCostGbp: number
  releaseRrpGbp: number
  bestPull: PackCard
}

interface MultiPackSummaryProps {
  batch: MultiPackBatchResult
  onRipAnotherBatch: () => void
  onChooseAnotherSet: () => void
  onInspectCard: (card: PackCard) => void
  onOpenBinder: () => void
}

type BoxFilter = 'top' | 'hits' | 'all'

export const MultiPackSummary: React.FC<MultiPackSummaryProps> = ({
  batch,
  onRipAnotherBatch,
  onChooseAnotherSet,
  onInspectCard,
  onOpenBinder,
}) => {
  const [filter, setFilter] = useState<BoxFilter>('top')
  const [exportStatus, setExportStatus] = useState<'idle' | 'saving' | 'copied'>('idle')

  const sortedCards = useMemo(() => {
    return [...batch.allCards].sort((a, b) => {
      if (b.hitTier !== a.hitTier) return b.hitTier - a.hitTier
      return (b.marketPriceUsd ?? 0) - (a.marketPriceUsd ?? 0)
    })
  }, [batch.allCards])

  const breakdown = useMemo(() => {
    let grails = 0
    let irs = 0
    let ultraOrDouble = 0
    let holos = 0
    for (const c of batch.allCards) {
      if (c.hitTier >= 4 || c.finish === 'special-illustration-rare' || c.finish === 'hyper-rare') {
        grails++
      } else if (c.finish === 'illustration-rare') {
        irs++
      } else if (c.finish === 'ultra-rare' || c.finish === 'double-rare') {
        ultraOrDouble++
      } else if (c.hitTier >= 2) {
        holos++
      }
    }
    return { grails, irs, ultraOrDouble, holos, totalHits: grails + irs + ultraOrDouble + holos }
  }, [batch.allCards])

  const pulledGbp = usdToGbp(batch.totalValueUsd)
  const netVsToday = pulledGbp - batch.todayCostGbp
  const roiPct = batch.todayCostGbp > 0 ? Math.round((netVsToday / batch.todayCostGbp) * 100) : 0

  const luckGrade = useMemo(() => {
    if (roiPct >= 60 || breakdown.grails >= 3) return 'S+ Tier ✨'
    if (roiPct >= 15 || breakdown.grails >= 2) return 'S Tier 🔥'
    if (roiPct >= -20 || breakdown.grails >= 1) return 'A Tier ⭐'
    if (roiPct >= -45) return 'B Tier'
    return 'C Tier'
  }, [roiPct, breakdown.grails])

  const visibleCards = useMemo(() => {
    if (filter === 'top') {
      const big = sortedCards.filter((c) => c.hitTier >= 3)
      return big.length >= 4 ? big.slice(0, 36) : sortedCards.slice(0, 24)
    }
    if (filter === 'hits') {
      return sortedCards.filter((c) => c.hitTier >= 2).slice(0, 80)
    }
    return sortedCards.slice(0, 96)
  }, [filter, sortedCards])

  const buildReceipt = () => ({
    title: `${batch.setName} — ${batch.modeLabel}`,
    badgeText: `${batch.modeLabel} • ${luckGrade}`,
    subtitle: `${batch.packCount} packs ripped • ${batch.allCards.length} cards • ${batch.seriesName}`,
    totalValueUsd: batch.totalValueUsd,
    hitsCount: breakdown.totalHits,
    totalCards: batch.allCards.length,
    costTodayGbp: batch.todayCostGbp,
    bestPull: batch.bestPull,
    runnerUps: sortedCards.filter((c) => c.uid !== batch.bestPull.uid).slice(0, 3),
  })

  const handleSavePng = async () => {
    setExportStatus('saving')
    await downloadPullCardPng(
      buildReceipt(),
      `stewling-${batch.setId}-${batch.packCount}packs.png`,
    )
    setExportStatus('idle')
  }

  const handleCopyPng = async () => {
    setExportStatus('saving')
    const ok = await copyPullCardPng(buildReceipt())
    setExportStatus(ok ? 'copied' : 'idle')
    if (ok) window.setTimeout(() => setExportStatus('idle'), 2000)
  }

  return (
    <div className="summary-stage multipack-summary-stage">
      <div className="summary-header">
        <div className="summary-title-group">
          <span className="summary-eyebrow">
            <Package size={13} />
            {batch.modeLabel.toUpperCase()} • {batch.setName.toUpperCase()}
          </span>
          <h2>
            {batch.setName} — {batch.modeLabel} Results
          </h2>
        </div>

        <div className="summary-stats">
          <div className="stat-chip">
            <PoundSterling size={15} />
            <div>
              <span className="stat-label">Total Pulled Value</span>
              <strong>{formatUsdAsGbp(batch.totalValueUsd)}</strong>
            </div>
          </div>

          <div className="stat-chip">
            <Sparkles size={15} />
            <div>
              <span className="stat-label">vs Today Cost ({formatGbp(batch.todayCostGbp)})</span>
              <strong className={netVsToday >= 0 ? 'roi-pos-text' : 'roi-neg-text'}>
                {netVsToday >= 0 ? '+' : '-'}
                {formatGbp(Math.abs(netVsToday))} ({netVsToday >= 0 ? '+' : ''}
                {roiPct}%)
              </strong>
            </div>
          </div>

          <div className="stat-chip">
            <Award size={15} />
            <div>
              <span className="stat-label">Best Pull</span>
              <strong>{batch.bestPull.name}</strong>
            </div>
          </div>

          <div className="stat-chip">
            <Layers size={15} />
            <div>
              <span className="stat-label">Box Luck Grade</span>
              <strong>{luckGrade}</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Box Hit Breakdown Cards */}
      <div className="box-breakdown-grid">
        <div className="box-breakdown-card tier-b-grail">
          <span>SIR / Hyper / Secret</span>
          <strong>{breakdown.grails}</strong>
        </div>
        <div className="box-breakdown-card tier-b-ir">
          <span>Illustration Rares</span>
          <strong>{breakdown.irs}</strong>
        </div>
        <div className="box-breakdown-card tier-b-ur">
          <span>Double / Ultra Rares</span>
          <strong>{breakdown.ultraOrDouble}</strong>
        </div>
        <div className="box-breakdown-card tier-b-holo">
          <span>Holo Rares</span>
          <strong>{breakdown.holos}</strong>
        </div>
      </div>

      <div className="summary-actions-bar">
        <button type="button" className="btn-primary btn-rip-again" onClick={onRipAnotherBatch}>
          <RotateCcw size={17} />
          Rip Another {batch.modeLabel}
        </button>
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
          disabled={exportStatus === 'saving'}
        >
          <Download size={15} />
          Save Pull Card PNG
        </button>
        <button
          type="button"
          className="btn-ghost"
          onClick={() => void handleCopyPng()}
          disabled={exportStatus === 'saving'}
        >
          {exportStatus === 'copied' ? <Check size={15} /> : <Copy size={15} />}
          {exportStatus === 'copied' ? 'Copied!' : 'Copy PNG'}
        </button>
      </div>

      <div className="box-filter-bar">
        <div className="segmented-tabs">
          <button
            type="button"
            className={filter === 'top' ? 'active' : ''}
            onClick={() => setFilter('top')}
          >
            Top Hits Showcase
          </button>
          <button
            type="button"
            className={filter === 'hits' ? 'active' : ''}
            onClick={() => setFilter('hits')}
          >
            All Holo+ ({breakdown.totalHits})
          </button>
          <button
            type="button"
            className={filter === 'all' ? 'active' : ''}
            onClick={() => setFilter('all')}
          >
            {batch.allCards.length > 96
              ? `All Cards (Top 96 of ${batch.allCards.length})`
              : `All Cards (${batch.allCards.length})`}
          </button>
        </div>
      </div>

      <div className="summary-grid">
        {visibleCards.map((card, index) => (
          <div
            key={card.uid}
            className={`summary-card-tile summary-cascade-tile tier-tile-${card.hitTier}`}
            style={{ '--tile-idx': Math.min(index, 14) } as React.CSSProperties}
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
