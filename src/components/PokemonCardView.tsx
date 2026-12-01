import React, { useEffect, useMemo, useState, useRef } from 'react'
import type { PackCard } from '../types'
import { getCardHoloStyle } from '../lib/ambientColor'
import { buildCardImageAttempts, rememberCardImageUrl } from '../lib/cardImageLoader'

interface PokemonCardViewProps {
  card: PackCard
  interactive?: boolean
  size?: 'sm' | 'md' | 'lg'
  onClick?: () => void
  className?: string
  showBadge?: boolean
}

export const PokemonCardBack: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`pkm-card-back ${className}`}>
    <div className="pkm-card-back-border">
      <div className="pkm-card-back-vortex">
        <div className="pkm-card-back-ring" />
        <div className="pkm-card-back-ball">
          <div className="pkm-card-back-ball-top" />
          <div className="pkm-card-back-ball-band" />
          <div className="pkm-card-back-ball-center" />
        </div>
        <span className="pkm-card-back-label pkm-card-back-label-top">STEWLING TCG</span>
        <span className="pkm-card-back-label pkm-card-back-label-bottom">STEWLING TCG</span>
      </div>
    </div>
  </div>
)

export const PokemonCardView: React.FC<PokemonCardViewProps> = ({
  card,
  interactive = true,
  size = 'lg',
  onClick,
  className = '',
  showBadge = false,
}) => {
  const cardRef = useRef<HTMLDivElement>(null)
  const rectRef = useRef<DOMRect | null>(null)
  const rafRef = useRef<number | null>(null)
  const retryTimerRef = useRef<number | null>(null)
  const pendingRef = useRef<{ rx: number; ry: number; px: number; py: number } | null>(null)
  const pointerActiveRef = useRef(false)

  const attempts = useMemo(() => buildCardImageAttempts(card), [card.id, card.imageUrl, card.lowImageUrl, card.setId, card.localId])
  const [attemptIdx, setAttemptIdx] = useState(0)
  const [imgLoaded, setImgLoaded] = useState(false)
  const [imgFailed, setImgFailed] = useState(false)
  const [isRetrying, setIsRetrying] = useState(false)

  const holoStyle = useMemo(() => getCardHoloStyle(card), [card])
  const activeUrl = attempts[attemptIdx]?.url ?? card.imageUrl

  const applyTiltDom = (rx: number, ry: number, px: number, py: number, active: boolean) => {
    const el = cardRef.current
    if (!el) return
    el.style.setProperty('--rx', `${rx.toFixed(2)}deg`)
    el.style.setProperty('--ry', `${ry.toFixed(2)}deg`)
    el.style.setProperty('--px', `${px.toFixed(1)}%`)
    el.style.setProperty('--py', `${py.toFixed(1)}%`)
    el.style.setProperty('--bg-x', `${(50 + (px - 50) * 0.72).toFixed(1)}%`)
    el.style.setProperty('--bg-y', `${(50 + (py - 50) * 0.72).toFixed(1)}%`)
    el.classList.toggle('is-tilting', active)
  }

  useEffect(() => {
    if (retryTimerRef.current !== null) {
      window.clearTimeout(retryTimerRef.current)
      retryTimerRef.current = null
    }
    setAttemptIdx(0)
    setImgLoaded(false)
    setImgFailed(false)
    setIsRetrying(false)
    rectRef.current = null
    applyTiltDom(0, 0, 50, 50, false)
  }, [card.imageUrl, card.uid])

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
      if (retryTimerRef.current !== null) window.clearTimeout(retryTimerRef.current)
    }
  }, [])

  const handleImageError = () => {
    const nextIdx = attemptIdx + 1
    if (nextIdx >= attempts.length) {
      setIsRetrying(false)
      setImgFailed(true)
      return
    }
    const delay = attempts[nextIdx].delayMs
    setIsRetrying(true)
    if (retryTimerRef.current !== null) window.clearTimeout(retryTimerRef.current)
    if (delay <= 0) {
      setAttemptIdx(nextIdx)
    } else {
      retryTimerRef.current = window.setTimeout(() => {
        retryTimerRef.current = null
        setAttemptIdx(nextIdx)
      }, delay)
    }
  }

  const handleImageLoad = () => {
    setImgLoaded(true)
    setIsRetrying(false)
    setImgFailed(false)
    rememberCardImageUrl(card.id, activeUrl)
  }

  // Subtle mobile gyroscope 3D holo tilt for featured large cards (zero React re-renders)
  useEffect(() => {
    if (!interactive || size !== 'lg' || typeof window === 'undefined') return
    if (!('DeviceOrientationEvent' in window)) return

    const onOrient = (e: DeviceOrientationEvent) => {
      if (pointerActiveRef.current) return
      if (e.gamma === null || e.beta === null) return
      const normX = Math.max(-1, Math.min(1, e.gamma / 28))
      const normY = Math.max(-1, Math.min(1, (e.beta - 45) / 28))
      if (Math.abs(normX) < 0.04 && Math.abs(normY) < 0.04) return

      pendingRef.current = {
        rx: -normY * 14,
        ry: normX * 14,
        px: 50 + normX * 42,
        py: 50 + normY * 42,
      }
      if (rafRef.current === null) {
        rafRef.current = requestAnimationFrame(() => {
          rafRef.current = null
          const p = pendingRef.current
          if (p) applyTiltDom(p.rx, p.ry, p.px, p.py, true)
        })
      }
    }

    window.addEventListener('deviceorientation', onOrient, { passive: true })
    return () => window.removeEventListener('deviceorientation', onOrient)
  }, [interactive, size])

  const handlePointerEnter = () => {
    if (!interactive || !cardRef.current) return
    rectRef.current = cardRef.current.getBoundingClientRect()
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive || !cardRef.current) return
    pointerActiveRef.current = true
    const rect = rectRef.current ?? cardRef.current.getBoundingClientRect()
    rectRef.current = rect
    const x = (e.clientX - rect.left) / rect.width
    const y = (e.clientY - rect.top) / rect.height
    const clampX = Math.max(0, Math.min(1, x))
    const clampY = Math.max(0, Math.min(1, y))
    pendingRef.current = {
      rx: (0.5 - clampY) * 22,
      ry: (clampX - 0.5) * 22,
      px: clampX * 100,
      py: clampY * 100,
    }
    if (rafRef.current === null) {
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null
        const p = pendingRef.current
        if (p) applyTiltDom(p.rx, p.ry, p.px, p.py, true)
      })
    }
  }

  const handlePointerLeave = () => {
    pointerActiveRef.current = false
    rectRef.current = null
    pendingRef.current = null
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    applyTiltDom(0, 0, 50, 50, false)
  }

  return (
    <div
      ref={cardRef}
      className={`pkm-card-shell pkm-card-${size} finish-${card.finish} holo-style-${holoStyle} tier-${card.hitTier} ${className}`}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onClick={onClick}
    >
      <div className="pkm-card-inner">
        {!imgFailed ? (
          <>
            {!imgLoaded && (
              <div className="pkm-card-loading-shimmer" aria-hidden="true">
                <span>{isRetrying ? 'Retrying art…' : card.name}</span>
              </div>
            )}
            <img
              key={`${card.uid}-${attemptIdx}`}
              src={activeUrl}
              alt={`${card.name} (${card.setName})`}
              className={`pkm-card-img ${imgLoaded ? 'is-loaded' : 'is-loading'}`}
              loading={size === 'sm' ? 'lazy' : 'eager'}
              decoding="async"
              draggable={false}
              onLoad={handleImageLoad}
              onError={handleImageError}
            />
          </>
        ) : (
          <div className="pkm-card-fallback">
            <span className="pkm-card-fallback-set">{card.setName}</span>
            <strong className="pkm-card-fallback-name">{card.name}</strong>
            <span className="pkm-card-fallback-rarity">{card.displayRarity}</span>
            <button
              type="button"
              className="pkm-card-retry-btn"
              onClick={(e) => {
                e.stopPropagation()
                setImgFailed(false)
                setImgLoaded(false)
                setAttemptIdx(0)
              }}
            >
              Retry Art
            </button>
          </div>
        )}

        {/* GPU-friendly 3D holographic & etched foil layers */}
        <div className="pkm-card-foil" aria-hidden="true" />
        {holoStyle !== 'standard' && <div className="pkm-card-texture" aria-hidden="true" />}
        <div className="pkm-card-glare" aria-hidden="true" />
        {(card.hitTier >= 3 || holoStyle === 'cosmos') && (
          <div className="pkm-card-sparkles" aria-hidden="true" />
        )}

        {showBadge && card.hitTier >= 2 && (
          <div className={`pkm-card-corner-badge tier-badge-${card.hitTier}`}>
            {card.hitTier === 4 ? 'CHASE' : card.hitTier === 3 ? 'HIT' : 'HOLO'}
          </div>
        )}
      </div>
    </div>
  )
}
