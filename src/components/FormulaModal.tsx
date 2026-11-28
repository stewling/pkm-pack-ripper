import React from 'react'
import { Info, X } from 'lucide-react'
import type { PackTrickMode, PoolStats } from '../types'
import type { BoosterSetOption } from '../lib/seriesCatalog'
import { getPackRuleProfile } from '../lib/packRules'

interface FormulaModalProps {
  trickMode: PackTrickMode
  selectedSet?: BoosterSetOption
  poolStats: PoolStats | null
  onChangeMode: (mode: PackTrickMode) => void
  onClose: () => void
}

export const FormulaModal: React.FC<FormulaModalProps> = ({
  trickMode,
  selectedSet,
  poolStats,
  onChangeMode,
  onClose,
}) => {
  const activeRule = selectedSet
    ? getPackRuleProfile(selectedSet.id, selectedSet.seriesId, trickMode)
    : null

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel formula-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-row">
            <Info size={20} />
            <div>
              <h2>Authentic Booster Pack Rules &amp; Pack Trick</h2>
              <p>
                Live card pool powered by TCGdex ({poolStats ? `${poolStats.totalCardsAvailable.toLocaleString()} cards across ${poolStats.setsCount} sets` : 'all released English Pokémon TCG sets'}) • Zero doubles in every pack
              </p>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close formula info">
            <X size={18} />
          </button>
        </div>

        <div className="formula-body">
          {activeRule && selectedSet && selectedSet.id !== 'stewling' && (
            <div className="formula-list">
              <h3>
                Active Set: {selectedSet.name} — {activeRule.title}
              </h3>
              <ol>
                {activeRule.slotsDescription.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ol>
            </div>
          )}

          <div className="formula-mode-picker">
            <button
              type="button"
              className={`mode-card ${trickMode === 'modern' ? 'active' : ''}`}
              onClick={() => onChangeMode('modern')}
            >
              <strong>Modern Standard (S&amp;V / Mega Era)</strong>
              <span>11 Cards • 1-Back Trick • 100% Guaranteed Holo Rare+</span>
            </button>
            <button
              type="button"
              className={`mode-card ${trickMode === 'classic' ? 'active' : ''}`}
              onClick={() => onChangeMode('classic')}
            >
              <strong>Classic Standard (SwSh / SM Era)</strong>
              <span>11 Cards • 4-Back Trick • Authentic Non-Holo Rare vs Hit Odds</span>
            </button>
          </div>

          <div className="formula-list">
            <h3>Authentic Special &amp; Mini Booster Formats (Auto-Applied Per Set)</h3>
            <ol>
              <li><strong>30th Celebration (5-Card All-Foil):</strong> 2 Foils, <strong>100% Holo Pikachu Rare</strong>, Bonus Slot (<strong>10%</strong> Gold-Border Classic Collection, <strong>18%</strong> IR), Main Hit (<strong>21.7%</strong> ex, <strong>5.5%</strong> SIR, <strong>1.2%</strong> Futuristic, <strong>0.15%</strong> RGB Mew).</li>
              <li><strong>Celebrations 25th (4-Card All-Foil):</strong> 2 Legendary Holos, <strong>37% Classic Collection</strong> reprint slot (Base Charizard, Umbreon ☆, Shining Magikarp), Final Hit (Pokémon V, VMAX, Secret Gold Mew).</li>
              <li><strong>Detective Pikachu (4-Card All-Foil), Dragon Vault (5-Card All-Foil) &amp; Double Crisis (7-Card All-Foil):</strong> Authentic all-foil mini-packs with zero Energy cards and set-accurate Ultra/Secret Rare chase rates.</li>
              <li><strong>Generations &amp; Legendary Treasures (10-Card Radiant Collection):</strong> 5 Commons, 2 Uncommons, <strong>2 dedicated Radiant Collection (RC) slots</strong>, and 1 Main Rare/EX slot (3-Back).</li>
              <li><strong>Special Scarlet &amp; Violet Sets:</strong> <em>151</em> Kanto Starter Demi-God Packs; <em>Paldean Fates</em> <strong>26% Shiny Vault</strong>; <em>Prismatic Evolutions</em> Poké Ball (33%) &amp; Master Ball (5%) Holos, Demi-God (3 SIR) &amp; 9-Eeveelution God Packs; <em>Black Bolt / White Flare</em> <strong>22% Unova IR</strong> &amp; Monochrome Black White Rare (BWR).</li>
              <li><strong>Holiday Sets (Crown Zenith, Shining Fates, Hidden Fates, Champion’s Path, Pokémon GO):</strong> <strong>100% Guaranteed Holo Rare+</strong> plus elevated Galarian Gallery (<strong>36%</strong>) &amp; Shiny Vault (<strong>26%</strong>) hit slots.</li>
            </ol>
          </div>

          <div className="formula-list">
            <h3>Authentic Era Collation (1999–2026)</h3>
            <ol>
              <li><strong>WotC Vintage (Base, Jungle, Fossil, Base 2, Rocket, Gym, Neo — 11 Cards):</strong> 1 Basic Energy, 6 Commons, 3 Uncommons, <strong>NO Reverse Holo</strong>, authentic <strong>1-in-3 Holo Rare</strong> (+ Shining Pokémon in Neo Revelation/Destiny).</li>
              <li><strong>Legendary Collection (2002 — 11 Cards):</strong> 1 Basic Energy, 5 Commons, 3 Uncommons, <strong>100% Guaranteed Firework Reverse Holo</strong>, 1-in-3 Holo Rare.</li>
              <li><strong>e-Card &amp; EX Series (2002–2007 — 9 Cards):</strong> Authentic 9-card packs (no Energy), 5 Commons, 2 Uncommons, Stamped Reverse Holo, Rare / Holo / Silver-Border ex / Crystal / Gold Star ☆ (2-Back).</li>
              <li><strong>DP, Platinum, HGSS, Call of Legends, BW &amp; XY (2007–2016 — 10 Cards):</strong> Authentic 10-card packs (no separate Energy), 3-Back trick, Call of Legends Shiny Legendaries (<strong>SL1–SL11</strong>) &amp; XY Gold BREAK reverse slots.</li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  )
}
