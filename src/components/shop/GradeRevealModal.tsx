import { useEffect, useState } from 'react'
import confetti from 'canvas-confetti'
import { Award, Hammer, Sparkles, X } from 'lucide-react'
import { formatGbp } from '../../lib/currency'
import { getItemCurrentValueGbp, getItemDisplayName } from '../../lib/shopEngine'
import { soundEngine } from '../../lib/sound'
import type { ShopInventoryItem, ShopSaveState } from '../../types/shop'
import { AceSlabView, formatSlabSerial, getAceGradeLabelText } from './AceSlabView'

interface GradeRevealModalProps {
  item: ShopInventoryItem
  shopState: ShopSaveState
  onClose: () => void
  onListNow?: (itemId: string) => void
  onCrackNow?: (item: ShopInventoryItem) => void
}

export function GradeRevealModal({
  item,
  shopState,
  onClose,
  onListNow,
  onCrackNow,
}: GradeRevealModalProps) {
  const [step, setStep] = useState(0) // 0..4 subgrades, 5 = final grade!
  const grade = item.grade!

  useEffect(() => {
    const timers = [
      window.setTimeout(() => setStep(1), 280),
      window.setTimeout(() => setStep(2), 560),
      window.setTimeout(() => setStep(3), 840),
      window.setTimeout(() => setStep(4), 1120),
      window.setTimeout(() => {
        setStep(5)
        if (grade.score >= 10) {
          soundEngine.playCardFlip(4)
          confetti({
            particleCount: 90,
            spread: 75,
            origin: { y: 0.55 },
            colors: ['#facc15', '#38bdf8', '#f472b6', '#ffffff'],
          })
        } else if (grade.score === 9) {
          soundEngine.playCardFlip(3)
        } else {
          soundEngine.playCardFlip(1)
        }
      }, 1550),
    ]
    return () => timers.forEach((t) => window.clearTimeout(t))
  }, [grade.score])

  const newValueGbp = getItemCurrentValueGbp(item, shopState)
  const netProfitGbp = newValueGbp - item.purchasePriceGbp
  const title = getItemDisplayName(item)

  return (
    <div className="modal-backdrop" onClick={step >= 5 ? onClose : undefined}>
      <div className="modal-panel grade-reveal-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-row">
            <Award size={20} />
            <div>
              <h2>Stewling Grading Return</h2>
              <p>
                {grade.labelStyle === 'ace_art' ? 'Stewling Art Slab Encapsulation' : 'Stewling Slab'} ·{' '}
                {formatSlabSerial(grade.certNumber)}
              </p>
            </div>
          </div>
          {step >= 5 && (
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close grade reveal">
              <X size={18} />
            </button>
          )}
        </div>

        <div className="grade-reveal-body">
          <div className={`grade-reveal-slab-stage ${step >= 5 ? 'is-revealed' : 'is-masked'}`}>
            {step >= 5 ? (
              <AceSlabView
                grade={grade}
                itemType={item.itemType === 'graded_pack' ? 'graded_pack' : 'graded_card'}
                title={title}
                setName={item.setName}
                card={item.card}
                packArtUrl={item.packArtUrl}
                etbArtUrl={item.etbArtUrl}
                sealedFormat={item.sealedFormat}
                size="lg"
                interactive
              />
            ) : (
              <div className="grade-blind-box">
                <Sparkles size={34} />
                <strong>Inspecting Stewling Subgrades...</strong>
                <span>{title}</span>
              </div>
            )}
          </div>

          <div className="grade-reveal-details">
            <div className="subgrade-reveal-grid tabular-nums">
              <div className={`subgrade-tile ${step >= 1 ? 'shown' : ''}`}>
                <span>Centering</span>
                <strong>{step >= 1 ? grade.subgrades.centering : '—'}</strong>
              </div>
              <div className={`subgrade-tile ${step >= 2 ? 'shown' : ''}`}>
                <span>Corners</span>
                <strong>{step >= 2 ? grade.subgrades.corners : '—'}</strong>
              </div>
              <div className={`subgrade-tile ${step >= 3 ? 'shown' : ''}`}>
                <span>Edges</span>
                <strong>{step >= 3 ? grade.subgrades.edges : '—'}</strong>
              </div>
              <div className={`subgrade-tile ${step >= 4 ? 'shown' : ''}`}>
                <span>Surface</span>
                <strong>{step >= 4 ? grade.subgrades.surface : '—'}</strong>
              </div>
            </div>

            {step >= 5 && (
              <>
                <div className={`final-grade-callout ${grade.score >= 10 ? 'is-gem10' : ''}`}>
                  <span className="final-grade-badge tabular-nums">STEWLING {grade.score}</span>
                  <div>
                    <strong>{getAceGradeLabelText(grade.score)}</strong>
                    <span>
                      {grade.labelStyle === 'ace_art'
                        ? 'Colourful Stewling Art Slab (+Resale Bonus!)'
                        : 'Stewling Metallic Collector Slab'}
                    </span>
                  </div>
                </div>

                <div className="grade-value-summary tabular-nums">
                  <div>
                    <span>Total Cost (Item + Fee)</span>
                    <strong>{formatGbp(item.purchasePriceGbp)}</strong>
                  </div>
                  <div>
                    <span>New Slab Value</span>
                    <strong>{formatGbp(newValueGbp)}</strong>
                  </div>
                  <div>
                    <span>Est. Net Profit</span>
                    <strong className={netProfitGbp >= 0 ? 'roi-pos-text' : 'roi-neg-text'}>
                      {netProfitGbp >= 0 ? '+' : ''}
                      {formatGbp(netProfitGbp)}
                    </strong>
                  </div>
                </div>

                <div className="grade-reveal-actions">
                  {onListNow && (
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => {
                        onListNow(item.id)
                        onClose()
                      }}
                    >
                      List in Display Case
                    </button>
                  )}
                  {onCrackNow && (
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() => {
                        onClose()
                        onCrackNow(item)
                      }}
                    >
                      <Hammer size={14} /> Crack Slab
                    </button>
                  )}
                  <button type="button" className="btn-ghost" onClick={onClose}>
                    Keep in Vault
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
