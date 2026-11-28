import React, { useEffect, useState } from 'react'
import { FastForward, Sparkles } from 'lucide-react'
import type { GeneratedPack } from '../types'
import { PokemonCardBack } from './PokemonCardView'
import { soundEngine } from '../lib/sound'
import { getPackRuleProfile } from '../lib/packRules'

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
    }, 620)

    const t2 = window.setTimeout(() => {
      setPhase('move-back')
      soundEngine.playCardWhoosh()
    }, 1480)

    const t3 = window.setTimeout(() => {
      setPhase('ready')
      soundEngine.playCardFlip(1)
    }, 2680)

    const t4 = window.setTimeout(() => {
      onComplete()
    }, 3350)

    return () => {
      window.clearTimeout(t1)
      window.clearTimeout(t2)
      window.clearTimeout(t3)
      window.clearTimeout(t4)
    }
  }, [pack.id, onComplete])

  const moveCount = pack.trickMoveCount
  const rule = getPackRuleProfile(pack.setId, pack.seriesId, pack.trickMode)
  const totalCards = pack.revealOrder.length
  const phaseCopy: Record<TrickPhase, { step: string; title: string; detail: string }> = {
    emerge: {
      step: 'STEP 1 OF 3',
      title: rule.isAllFoil
        ? `Sliding ${totalCards} All-Foil Cards Out Face-Down`
        : `Sliding ${totalCards} Cards Out Face-Down`,
      detail: rule.summaryLine,
    },
    'toss-code': {
      step: 'STEP 2 OF 3',
      title: rule.hasCodeCard
        ? 'Setting Aside the TCG Live Code Card'
        : 'Vintage Pack — No Code Card to Remove',
      detail: rule.hasCodeCard
        ? 'Removing the code card so nothing gets spoiled!'
        : 'Authentic pre-Black & White era collation straight to the cards!',
    },
    'move-back': {
      step: 'STEP 3 OF 3',
      title: `Pack Trick: ${moveCount} From the Back → Front!`,
      detail: rule.isAllFoil
        ? `Keeping your ${pack.setName} bonus & final foil hits hidden until last!`
        : rule.hasBasicEnergy
          ? moveCount === 1
            ? 'Moving the Basic Energy to the front so Reverse Holos & Hits land last.'
            : `Moving Basic Energy & Uncommons to the front (${moveCount}-Back trick) so Hits land last.`
          : `Authentic ${totalCards}-card era trick (${moveCount}-Back) — moving Uncommons to the front so your Rare/Hit lands last!`,
    },
    ready: {
      step: 'PACK TRICK COMPLETE',
      title: 'Hits Locked at the Back — Time to Rip!',
      detail: rule.isAllFoil
        ? `${totalCards} all-foil ${pack.setName} cards ready to reveal!`
        : rule.hasBasicEnergy
          ? `${totalCards} cards ready — starting with Basic Energy and building up to your final hits…`
          : `${totalCards} authentic era cards ready — building straight up to your final hits…`,
    },
  }

  const info = phaseCopy[phase]

  return (
    <div className="trick-stage">
      <div className="trick-banner">
        <span className="trick-step-pill">
          <Sparkles size={13} />
          {info.step}
        </span>
        <h2 className="trick-title">{info.title}</h2>
        <p className="trick-detail">{info.detail}</p>
      </div>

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

          {/* Code card that gets tossed away in step 2 */}
          <div className={`trick-code-card variant-${pack.codeCardVariant}`}>
            <div className="code-card-inner">
              <div className="code-card-header">POKÉMON TCG LIVE</div>
              <div className="code-card-qr" aria-hidden="true">
                {Array.from({ length: 16 }).map((_, i) => (
                  <span key={i} className={i % 3 === 0 || i % 5 === 1 ? 'on' : ''} />
                ))}
              </div>
              <div className="code-card-code">STW-{pack.id.slice(-4).toUpperCase()}-PACK</div>
              <div className="code-card-foot">CODE CARD • SET ASIDE</div>
            </div>
          </div>

          {/* Back card(s) sweeping from back -> front during step 3 */}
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
            <div className="trick-move-callout">
              +{moveCount} → FRONT
            </div>
          </div>
        </div>
      </div>

      <button type="button" className="trick-skip-btn" onClick={onComplete}>
        <FastForward size={15} />
        Skip to Card Reveal
      </button>
    </div>
  )
}
