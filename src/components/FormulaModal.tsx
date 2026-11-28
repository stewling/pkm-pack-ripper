import React from 'react'
import { Info, X } from 'lucide-react'
import type { PackTrickMode, PoolStats } from '../types'

interface FormulaModalProps {
  trickMode: PackTrickMode
  poolStats: PoolStats | null
  onChangeMode: (mode: PackTrickMode) => void
  onClose: () => void
}

export const FormulaModal: React.FC<FormulaModalProps> = ({
  trickMode,
  poolStats,
  onChangeMode,
  onClose,
}) => {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel formula-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-row">
            <Info size={20} />
            <div>
              <h2>Standard Booster Pack &amp; Pack Trick</h2>
              <p>
                Live card pool powered by TCGdex ({poolStats ? `${poolStats.totalCardsAvailable.toLocaleString()} cards across ${poolStats.setsCount} sets` : 'all released English Pokémon TCG sets'})
              </p>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close formula info">
            <X size={18} />
          </button>
        </div>

        <div className="formula-body">
          <div className="formula-mode-picker">
            <button
              type="button"
              className={`mode-card ${trickMode === 'modern' ? 'active' : ''}`}
              onClick={() => onChangeMode('modern')}
            >
              <strong>Modern Standard (S&amp;V / Mega Era)</strong>
              <span>Pack Trick: Discard Code Card → 1 from the back to the front</span>
            </button>
            <button
              type="button"
              className={`mode-card ${trickMode === 'classic' ? 'active' : ''}`}
              onClick={() => onChangeMode('classic')}
            >
              <strong>Classic Standard (SwSh / SM Era)</strong>
              <span>Pack Trick: Discard Code Card → 4 from the back to the front</span>
            </button>
          </div>

          {trickMode === 'modern' ? (
            <div className="formula-list">
              <h3>Modern Standard Booster Pack (10 Game Cards + 1 Energy + Code)</h3>
              <ol>
                <li><strong>Card 1 (Moved from back):</strong> Basic Energy</li>
                <li><strong>Cards 2–5:</strong> 4 × Common cards</li>
                <li><strong>Cards 6–8:</strong> 3 × Uncommon cards</li>
                <li><strong>Card 9:</strong> Reverse Holo #1 (with chance for ACE SPEC / Radiant / Shiny bonus)</li>
                <li><strong>Card 10:</strong> Reverse Holo #2 — upgrades to <em>Illustration Rare</em>, <em>Special Illustration Rare</em>, or <em>Hyper / Secret Rare</em>!</li>
                <li><strong>Card 11 (Final Reveal):</strong> Guaranteed <em>Holo Rare</em> — upgrades to <em>Double Rare (ex/V)</em>, <em>Ultra Rare</em>, or <em>Chase Secret / Hyper Rare</em>!</li>
              </ol>
            </div>
          ) : (
            <div className="formula-list">
              <h3>Classic Standard Booster Pack (10 Game Cards + 1 Energy + Code)</h3>
              <ol>
                <li><strong>Card 1 (Moved from back):</strong> Basic Energy</li>
                <li><strong>Cards 2–4 (Moved from back):</strong> 3 × Uncommon cards</li>
                <li><strong>Cards 5–9:</strong> 5 × Common cards</li>
                <li><strong>Card 10:</strong> Reverse Holo (with chance for Trainer Gallery / Illustration / Radiant hit)</li>
                <li><strong>Card 11 (Final Reveal):</strong> Rare / Holo Rare — upgrades to <em>V / VMAX / VSTAR / ex</em>, <em>Ultra Rare</em>, or <em>Secret / Hyper Rare</em>!</li>
              </ol>
            </div>
          )}
          <div className="formula-list">
            <h3>Special Set: 30th Celebration (5-Card All-Foil Anniversary Pack)</h3>
            <ol>
              <li><strong>Cards 1–2:</strong> 2 × 30th Anniversary Foil cards</li>
              <li><strong>Card 3 (100% Guaranteed):</strong> Holo <em>Pikachu Rare</em> (1 of 30 unique artist cards)</li>
              <li><strong>Card 4 (Bonus Hit Slot):</strong> <strong>10%</strong> Gold-Border <em>30th Classic Collection</em> reprint, <strong>18%</strong> <em>Illustration Rare</em>, or 30th Foil card</li>
              <li><strong>Card 5 (Final Hit Slot):</strong> <em>30th Holo Rare</em> — upgrades to <em>Double Rare ex</em> (<strong>21.7%</strong>), <em>Special Illustration Rare</em> (<strong>5.5%</strong>), <em>Futuristic Rare</em> (<strong>1.2%</strong>), or ultra-scarce <em>RGB Mew Secret Rare</em> (<strong>0.15%</strong>)!</li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  )
}
