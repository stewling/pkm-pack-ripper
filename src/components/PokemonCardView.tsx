import React, { useEffect, useState, useRef } from 'react'
import type { PackCard } from '../types'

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
  const [imgSrc, setImgSrc] = useState(card.imageUrl)
  const [imgFailed, setImgFailed] = useState(false)
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, px: 50, py: 50, active: false })

  useEffect(() => {
    setImgSrc(card.imageUrl)
    setImgFailed(false)
    setTilt({ rx: 0, ry: 0, px: 50, py: 50, active: false })
  }, [card.imageUrl, card.uid])

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive || !cardRef.current) return
    const rect = cardRef.current.getBoundingClientRect()
    const x = (e.clientX - rect.left) / rect.width
    const y = (e.clientY - rect.top) / rect.height
    const clampX = Math.max(0, Math.min(1, x))
    const clampY = Math.max(0, Math.min(1, y))
    const ry = (clampX - 0.5) * 24
    const rx = (0.5 - clampY) * 24
    setTilt({
      rx,
      ry,
      px: clampX * 100,
      py: clampY * 100,
      active: true,
    })
  }

  const handlePointerLeave = () => {
    setTilt({ rx: 0, ry: 0, px: 50, py: 50, active: false })
  }

  const style = {
    '--rx': `${tilt.rx}deg`,
    '--ry': `${tilt.ry}deg`,
    '--px': `${tilt.px}%`,
    '--py': `${tilt.py}%`,
    '--bg-x': `${50 + (tilt.px - 50) * 0.6}%`,
    '--bg-y': `${50 + (tilt.py - 50) * 0.6}%`,
  } as React.CSSProperties

  return (
    <div
      ref={cardRef}
      className={`pkm-card-shell pkm-card-${size} finish-${card.finish} tier-${card.hitTier} ${tilt.active ? 'is-tilting' : ''} ${className}`}
      style={style}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onClick={onClick}
    >
      <div className="pkm-card-inner">
        {!imgFailed ? (
          <img
            src={imgSrc}
            alt={`${card.name} (${card.setName})`}
            className="pkm-card-img"
            draggable={false}
            onError={() => {
              if (imgSrc !== card.lowImageUrl) {
                setImgSrc(card.lowImageUrl)
              } else {
                setImgFailed(true)
              }
            }}
          />
        ) : (
          <div className="pkm-card-fallback">
            <span className="pkm-card-fallback-set">{card.setName}</span>
            <strong className="pkm-card-fallback-name">{card.name}</strong>
            <span className="pkm-card-fallback-rarity">{card.displayRarity}</span>
          </div>
        )}

        {/* Holographic & foil overlays */}
        <div className="pkm-card-foil" aria-hidden="true" />
        <div className="pkm-card-glare" aria-hidden="true" />
        {card.hitTier >= 3 && <div className="pkm-card-sparkles" aria-hidden="true" />}

        {showBadge && card.hitTier >= 2 && (
          <div className={`pkm-card-corner-badge tier-badge-${card.hitTier}`}>
            {card.hitTier === 4 ? 'CHASE' : card.hitTier === 3 ? 'HIT' : 'HOLO'}
          </div>
        )}
      </div>
    </div>
  )
}
