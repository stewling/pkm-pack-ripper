import React, { useEffect, useRef, useState, useCallback } from 'react'
import confetti from 'canvas-confetti'
import { ChevronRight, Eye, Flame, Sparkles, Star } from 'lucide-react'
import type { GeneratedPack, PackCard } from '../types'
import { PokemonCardBack, PokemonCardView } from './PokemonCardView'
import { soundEngine } from '../lib/sound'
import { formatUsdAsGbp } from '../lib/currency'
import { getCardAmbientPalette, getCardHoloStyle, type AmbientPalette } from '../lib/ambientColor'
import { getRememberedCardUrl } from '../lib/cardImageLoader'

interface CardRevealStageProps {
  pack: GeneratedPack
  onFinishReveal: () => void
  onInspectCard: (card: PackCard) => void
  onAmbientChange?: (palette: AmbientPalette | null) => void
}

function triggerHaptic(pattern: number | number[]) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern)
    }
  } catch {
    // Ignore unsupported devices
  }
}

export const CardRevealStage: React.FC<CardRevealStageProps> = ({
  pack,
  onFinishReveal,
  onInspectCard,
  onAmbientChange,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0)
  const [revealedCount, setRevealedCount] = useState(1)
  const [leavingCard, setLeavingCard] = useState<{ card: PackCard; seq: number } | null>(null)
  const [grailFlashActive, setGrailFlashActive] = useState(false)

  const swipeStart = useRef<{ x: number; y: number } | null>(null)
  const leaveTimerRef = useRef<number | null>(null)
  const leaveSeqRef = useRef(0)
  const celebratedRef = useRef<Set<number>>(new Set())

  const cards = pack.revealOrder
  const currentCard = cards[currentIndex]
  const remainingCards = cards.length - 1 - currentIndex
  const isLastCard = currentIndex === cards.length - 1
  const isSuspenseSlot = currentIndex >= cards.length - 3
  const currentHoloStyle = getCardHoloStyle(currentCard)

  const fireCelebration = useCallback((card: PackCard) => {
    const isBigGrail =
      card.hitTier >= 4 || (card.marketPriceUsd !== null && card.marketPriceUsd >= 30)
    if (isBigGrail) {
      setGrailFlashActive(true)
      triggerHaptic([24, 36, 48])
      window.setTimeout(() => setGrailFlashActive(false), 680)
      void confetti({
        particleCount: 120,
        spread: 90,
        origin: { y: 0.52 },
        colors: ['#fde047', '#f59e0b', '#38bdf8', '#f472b6', '#ffffff'],
      })
      window.setTimeout(() => {
        void confetti({
          particleCount: 65,
          angle: 60,
          spread: 58,
          origin: { x: 0.14, y: 0.6 },
        })
        void confetti({
          particleCount: 65,
          angle: 120,
          spread: 58,
          origin: { x: 0.86, y: 0.6 },
        })
      }, 220)
    } else if (card.hitTier === 3) {
      triggerHaptic(18)
      void confetti({
        particleCount: 55,
        spread: 68,
        origin: { y: 0.55 },
        colors: ['#38bdf8', '#a855f7', '#fde047', '#ffffff'],
      })
    }
  }, [])

  // Live color-adaptive ambient backdrop matched to every card's type & rarity
  useEffect(() => {
    if (!onAmbientChange) return
    onAmbientChange(getCardAmbientPalette(currentCard, true))
  }, [currentCard, onAmbientChange])

  // Trigger audio + tiered celebration cleanly on each newly surfaced card
  useEffect(() => {
    setRevealedCount((prev) => Math.max(prev, currentIndex + 1))
    soundEngine.playCardFlip(currentCard.hitTier)
    if (!celebratedRef.current.has(currentIndex)) {
      celebratedRef.current.add(currentIndex)
      fireCelebration(currentCard)
    }
  }, [currentIndex, currentCard, fireCelebration])

  useEffect(() => {
    return () => {
      if (leaveTimerRef.current !== null) {
        window.clearTimeout(leaveTimerRef.current)
      }
    }
  }, [])

  const goNext = useCallback(() => {
    if (isLastCard) {
      onFinishReveal()
      return
    }
    const outgoing = cards[currentIndex]
    const seq = ++leaveSeqRef.current
    setLeavingCard({ card: outgoing, seq })
    soundEngine.playCardWhoosh()
    setCurrentIndex((prev) => Math.min(cards.length - 1, prev + 1))

    if (leaveTimerRef.current !== null) {
      window.clearTimeout(leaveTimerRef.current)
    }
    leaveTimerRef.current = window.setTimeout(() => {
      setLeavingCard((prev) => (prev && prev.seq === seq ? null : prev))
    }, 470)
  }, [isLastCard, onFinishReveal, cards, currentIndex])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight' || e.key === 'ArrowUp') {
        e.preventDefault()
        goNext()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [goNext])

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    swipeStart.current = { x: e.clientX, y: e.clientY }
  }

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!swipeStart.current) return
    const dx = e.clientX - swipeStart.current.x
    const dy = e.clientY - swipeStart.current.y
    swipeStart.current = null
    // Swipe UP (natural real-pack gesture) or swipe left/right
    if (dy < -36 || Math.abs(dx) > 45) {
      goNext()
    }
  }

  return (
    <div className="reveal-stage">
      {/* Top slot progress bar */}
      <div className="reveal-topbar">
        <div
          className={`reveal-slot-pill tier-pill-${currentCard.hitTier} ${isSuspenseSlot ? 'suspense' : ''}`}
        >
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

      {/* Main Card Spotlight — Swipe Card Up & Tuck Behind the Pack */}
      <div
        className={`reveal-spotlight tier-bg-${currentCard.hitTier} ${grailFlashActive ? 'grail-flash' : ''}`}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
      >
        {grailFlashActive && <div className="grail-burst-flash" aria-hidden="true" />}

        {/* Layered remaining card stack behind active card */}
        {remainingCards >= 2 && (
          <div className="reveal-stack-layer reveal-stack-deep" aria-hidden="true">
            <PokemonCardBack />
          </div>
        )}
        {remainingCards >= 1 && (
          <div className="reveal-stack-layer reveal-stack-next" aria-hidden="true">
            <PokemonCardBack />
          </div>
        )}

        {/* Outgoing Card: Swipes UP over the top edge & tucks cleanly BEHIND the stack! */}
        {leavingCard && (
          <div
            key={`leaving-${leavingCard.seq}`}
            className="reveal-card-tuck-behind"
            aria-hidden="true"
          >
            <PokemonCardView card={leavingCard.card} size="lg" interactive={false} showBadge />
          </div>
        )}

        {/* Active Card Rising Smoothly Into Front Focus */}
        <div
          key={currentCard.uid}
          className={`reveal-card-motion tier-enter-${currentCard.hitTier}`}
          onClick={goNext}
        >
          <PokemonCardView card={currentCard} size="lg" showBadge />
          <div
            className={`reveal-glint-sweep tier-glint-${currentCard.hitTier}`}
            aria-hidden="true"
          />
        </div>
      </div>

      {/* Card Metadata & Actions */}
      <div key={`meta-${currentCard.uid}`} className="reveal-meta-card visible meta-pop-in">
        <div className="reveal-meta-left">
          <div className="reveal-name-row">
            <h3>{currentCard.name}</h3>
            {currentCard.marketPriceUsd !== null && (
              <span className="reveal-price-pill tabular-nums">
                {formatUsdAsGbp(currentCard.marketPriceUsd)}
              </span>
            )}
          </div>
          <div className="reveal-sub-row">
            <span className={`rarity-chip tier-chip-${currentCard.hitTier}`}>
              {currentCard.displayRarity}
            </span>
            {currentHoloStyle !== 'standard' && (
              <span className="holo-shader-pill">
                ✦{' '}
                {currentHoloStyle === 'cosmos'
                  ? 'Cosmos Holo'
                  : currentHoloStyle === 'etched-sir'
                    ? 'Etched SIR'
                    : 'Gold Hyper'}
              </span>
            )}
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
              title={
                isSeen
                  ? `${idx + 1}. ${card.name} (${card.displayRarity})`
                  : `Card #${idx + 1}`
              }
            >
              {isSeen ? (
                <img
                  src={getRememberedCardUrl(card.id) || card.lowImageUrl}
                  alt={card.name}
                  draggable={false}
                  onError={(e) => {
                    const img = e.currentTarget
                    const tries = Number(img.dataset.tries || '0')
                    if (tries === 0) {
                      img.dataset.tries = '1'
                      window.setTimeout(() => {
                        img.src = card.imageUrl
                      }, 700)
                    } else if (tries === 1) {
                      img.dataset.tries = '2'
                      window.setTimeout(() => {
                        img.src = `${card.lowImageUrl}${card.lowImageUrl.includes('?') ? '&' : '?'}r=1`
                      }, 1300)
                    }
                  }}
                />
              ) : (
                <span>{idx + 1}</span>
              )}
            </button>
          )
        })}
      </div>

      <p className="reveal-kbd-hint">
        Click card, swipe up, or press <kbd>Space</kbd> / <kbd>↑</kbd> / <kbd>→</kbd> to tuck behind
        pack
      </p>
    </div>
  )
}
