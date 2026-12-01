import React, { useEffect, useState } from 'react'
import type { GeneratedPack } from '../types'
import { PokemonCardBack } from './PokemonCardView'
import { soundEngine } from '../lib/sound'

interface PackTrickStageProps {
  pack: GeneratedPack
  onComplete: () => void
}

type TrickPhase = 'emerge' | 'toss-code' | 'move-back' | 'ready'

export const PackTrickStage: React.FC<PackTrickStageProps> = ({
  pack,
  onComplete,
}) => {
  const [phase, setPhase] = useState<TrickPhase>('emerge')

  useEffect(() => {
    soundEngine.playCardWhoosh()

    const t1 = window.setTimeout(() => {
      setPhase('toss-code')
      soundEngine.playCardWhoosh()
    }, 240)

    const t2 = window.setTimeout(() => {
      setPhase('move-back')
      soundEngine.playCardWhoosh()
    }, 600)

    const t3 = window.setTimeout(() => {
      setPhase('ready')
      soundEngine.playCardFlip(1)
    }, 1180)

    const t4 = window.setTimeout(() => {
      onComplete()
    }, 1480)

    return () => {
      window.clearTimeout(t1)
      window.clearTimeout(t2)
      window.clearTimeout(t3)
      window.clearTimeout(t4)
    }
  }, [pack.id, onComplete])

  const moveCount = pack.trickMoveCount

  return (
    <div
      className="trick-stage"
      onClick={onComplete}
      title="Click anywhere to skip straight to card reveal"
      style={{ cursor: 'pointer' }}
    >
      <div className={`trick-deck-arena phase-${phase}`}>
        {/* Main face-down stack of cards */}
        <div className="trick-stack-base">
          <div className="trick-stack-card stack-depth-4">
            <PokemonCardBack />
          </div>
          <div className="trick-stack-card stack-depth-3">
            <PokemonCardBack />
          </div>
          <div className="trick-stack-card stack-depth-2">
            <PokemonCardBack />
          </div>
          <div className="trick-stack-card stack-depth-1">
            <PokemonCardBack />
          </div>

          {/* Code card tossed cleanly aside */}
          <div className={`trick-code-card variant-${pack.codeCardVariant}`}>
            <div className="code-card-inner">
              <div className="code-card-header">POKÉMON TCG LIVE</div>
              <div className="code-card-qr" aria-hidden="true">
                {Array.from({ length: 16 }).map((_, i) => (
                  <span key={i} className={i % 3 === 0 || i % 5 === 1 ? 'on' : ''} />
                ))}
              </div>
              <div className="code-card-code">STW-{pack.id.slice(-4).toUpperCase()}-PACK</div>
              <div className="code-card-foot">CODE CARD</div>
            </div>
          </div>

          {/* Back card(s) sweeping smoothly from back -> front */}
          <div className="trick-moving-packet">
            {Array.from({ length: moveCount }).map((_, idx) => (
              <div
                key={idx}
                className="trick-moving-card"
                style={{
                  transform: `translate(${idx * 4}px, ${idx * -3}px) rotate(${idx * 1.6}deg)`,
                }}
              >
                <PokemonCardBack />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
