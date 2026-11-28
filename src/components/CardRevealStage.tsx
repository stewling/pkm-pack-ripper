import React, { useEffect, useRef, useState, useCallback } from 'react'
import confetti from 'canvas-confetti'
import { ChevronRight, Eye, Flame, Sparkles, Star } from 'lucide-react'
import type { GeneratedPack, PackCard } from '../types'
import { PokemonCardBack, PokemonCardView } from './PokemonCardView'
import { soundEngine } from '../lib/sound'
import { formatUsdAsGbp } from '../lib/currency'

interface CardRevealStageProps {
  pack: GeneratedPack
  onFinishReveal: () => void
  onInspectCard: (card: PackCard) => void
}

export const CardRevealStage: React.FC<CardRevealStageProps> = ({
  pack,
  onFinishReveal,
  onInspectCard,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0)
  const [isFlipped, setIsFlipped] = useState(false)
  const [revealedCount, setRevealedCount] = useState(0)
  const [isTransitioning, setIsTransitioning] = useState(false)
  const swipeStartX = useRef<number | null>(null)
  const celebratedRef = useRef<Set<number>>(new Set())

  const cards = pack.revealOrder
  const currentCard = cards[currentIndex]
  const isLastCard = currentIndex === cards.length - 1
  const isSuspenseSlot = currentIndex >= cards.length - 3

  const fireCelebration = useCallback((card: PackCard) => {
    if (card.hitTier >= 4) {
      void confetti({
        particleCount: 110,
        spread: 85,
        origin: { y: 0.52 },
        colors: ['#fde047', '#f59e0b', '#38bdf8', '#f472b6', '#ffffff'],
      })
      window.setTimeout(() => {
        void confetti({
          particleCount: 60,
          angle: 60,
          spread: 55,
          origin: { x: 0.15, y: 0.6 },
        })
        void confetti({
          particleCount: 60,
          angle: 120,
          spread: 55,
          origin: { x: 0.85, y: 0.6 },
        })
      }, 220)
    } else if (card.hitTier === 3) {
      void confetti({
        particleCount: 55,
        spread: 68,
        origin: { y: 0.55 },
        colors: ['#38bdf8', '#a855f7', '#fde047', '#ffffff'],
      })
    }
  }, [])

  // Auto-flip the current card cleanly after a short beat so each card pops with excitement!
  useEffect(() => {
    setIsFlipped(false)
    const flipDelay = currentIndex >= cards.length - 2 ? 260 : 120
    const timer = window.setTimeout(() => {
      setIsFlipped(true)
      setRevealedCount((prev) => Math.max(prev, currentIndex + 1))
      soundEngine.playCardFlip(currentCard.hitTier)
      if (!celebratedRef.current.has(currentIndex)) {
        celebratedRef.current.add(currentIndex)
        fireCelebration(currentCard)
      }
    }, flipDelay)

    return () => window.clearTimeout(timer)
  }, [currentIndex, cards.length, currentCard, fireCelebration])

  const goNext = useCallback(() => {
    if (isTransitioning) return
    if (!isFlipped) {
      setIsFlipped(true)
      setRevealedCount((prev) => Math.max(prev, currentIndex + 1))
      return
    }
    if (isLastCard) {
      onFinishReveal()
      return
    }
    setIsTransitioning(true)
    soundEngine.playCardWhoosh()
    window.setTimeout(() => {
      setCurrentIndex((prev) => Math.min(cards.length - 1, prev + 1))
      setIsTransitioning(false)
    }, 180)
  }, [isTransitioning, isFlipped, isLastCard, onFinishReveal, currentIndex, cards.length])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') {
        e.preventDefault()
        goNext()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [goNext])

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    swipeStartX.current = e.clientX
  }

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (swipeStartX.current === null) return
    const dx = e.clientX - swipeStartX.current
    swipeStartX.current = null
    if (Math.abs(dx) > 45) {
      goNext()
    }
  }

  return (
    <div className="reveal-stage">
      {/* Top slot progress bar */}
      <div className="reveal-topbar">
        <div className={`reveal-slot-pill tier-pill-${currentCard.hitTier} ${isSuspenseSlot ? 'suspense' : ''}`}>
          {currentCard.hitTier >= 4 ? (
            <Flame size={14} />
          ) : currentCard.hitTier >= 2 ? (
            <Sparkles size={14} />
          ) : (
            <Star size={14} />
          )}
          <span>
            Card {currentIndex + 1} / {cards.length} • {currentCard.slotLabel}
          </span>
        </div>

        <button type="button" className="reveal-all-btn" onClick={onFinishReveal}>
          Reveal All Cards
        </button>
      </div>

      {/* Main Card Spotlight */}
      <div
        className={`reveal-spotlight tier-bg-${currentCard.hitTier}`}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
      >
        {/* Remaining stack peek behind active card */}
        {!isLastCard && (
          <div className="reveal-next-underlay" aria-hidden="true">
            <PokemonCardBack />
          </div>
        )}

        <div
          className={`reveal-flip-container ${isFlipped ? 'is-flipped' : ''} ${isTransitioning ? 'is-swiping-out' : ''}`}
          onClick={goNext}
        >
          <div className="reveal-flip-face reveal-flip-back">
            <PokemonCardBack />
          </div>
          <div className="reveal-flip-face reveal-flip-front">
            <PokemonCardView key={currentCard.uid} card={currentCard} size="lg" showBadge />
          </div>
        </div>
      </div>

      {/* Card Metadata & Actions */}
      <div className={`reveal-meta-card ${isFlipped ? 'visible' : ''}`}>
        <div className="reveal-meta-left">
          <div className="reveal-name-row">
            <h3>{currentCard.name}</h3>
            {currentCard.marketPriceUsd !== null && (
              <span className="reveal-price-pill">
                {formatUsdAsGbp(currentCard.marketPriceUsd)}
              </span>
            )}
          </div>
          <div className="reveal-sub-row">
            <span className={`rarity-chip tier-chip-${currentCard.hitTier}`}>
              {currentCard.displayRarity}
            </span>
            <span className="set-meta">
              {currentCard.setName} #{currentCard.localId}
            </span>
            {currentCard.illustrator && (
              <span className="artist-meta">Illus. {currentCard.illustrator}</span>
            )}
          </div>
        </div>

        <div className="reveal-actions">
          <button
            type="button"
            className="btn-ghost"
            onClick={(e) => {
              e.stopPropagation()
              onInspectCard(currentCard)
            }}
            title="Inspect full card"
          >
            <Eye size={16} />
            Inspect
          </button>
          <button type="button" className="btn-primary" onClick={goNext}>
            {isLastCard ? 'View Pack Summary' : 'Next Card'}
            <ChevronRight size={17} />
          </button>
        </div>
      </div>

      {/* Mini Filmstrip of Pack Order (Post Pack-Trick) */}
      <div className="reveal-filmstrip" aria-label="Pack reveal progress">
        {cards.map((card, idx) => {
          const isSeen = idx < revealedCount
          const isCurrent = idx === currentIndex
          return (
            <button
              key={card.uid}
              type="button"
              className={`filmstrip-pip ${isCurrent ? 'current' : ''} ${isSeen ? `seen tier-pip-${card.hitTier}` : 'unseen'}`}
              disabled={!isSeen && idx > revealedCount}
              onClick={() => {
                if (isSeen) setCurrentIndex(idx)
              }}
              title={isSeen ? `${idx + 1}. ${card.name} (${card.displayRarity})` : `Card #${idx + 1}`}
            >
              {isSeen ? (
                <img src={card.lowImageUrl} alt={card.name} draggable={false} />
              ) : (
                <span>{idx + 1}</span>
              )}
            </button>
          )
        })}
      </div>

      <p className="reveal-kbd-hint">
        Click card, swipe, or press <kbd>Space</kbd> / <kbd>→</kbd> for next card
      </p>
    </div>
  )
}
