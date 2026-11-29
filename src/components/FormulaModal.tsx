import React from 'react'
import { Info, X } from 'lucide-react'
import type { PackTrickMode, PoolStats } from '../types'
import type { BoosterSetOption } from '../lib/seriesCatalog'
import { getPackRuleProfile } from '../lib/packRules'

interface FormulaModalProps {
  trickMode: PackTrickMode
  selectedSet?: BoosterSetOption
  poolStats: PoolStats | null
  onClose: () => void
}

export const FormulaModal: React.FC<FormulaModalProps> = ({
  trickMode,
  selectedSet,
  poolStats,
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
                Every set automatically follows its real-world collation &amp; pack trick ({poolStats ? `${poolStats.totalCardsAvailable.toLocaleString()} cards across ${poolStats.setsCount} sets` : 'all released English sets'}) • Zero doubles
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

          <div className="formula-list">
            <h3>All-Foil Mini, Anniversary &amp; Promo Packs (No Pack Trick — Straight to Reveal)</h3>
            <ol>
              <li><strong>Stewling God Pack (10-Card All-Era God Pack):</strong> 10 guaranteed high-value hits across every set (zero commons or energy) — 2 Holo/Double Rares, 2 Illustration Rares, 2 Ultra Rares, 2 SIR/Secret Rares, 1 Iconic Chase Grail &amp; 1 Ultimate Crown Grail!</li>
              <li><strong>30th Celebration (5-Card All-Foil):</strong> 2 Foils, <strong>100% Holo Pikachu Rare</strong>, Bonus Slot (<strong>10%</strong> Gold-Border Classic Collection, <strong>18%</strong> IR), Main Hit (<strong>21.7%</strong> ex, <strong>5.5%</strong> SIR, <strong>1.2%</strong> Futuristic, <strong>0.15%</strong> RGB Mew).</li>
              <li><strong>Celebrations 25th (4-Card All-Foil):</strong> 2 Legendary Holos, <strong>37% Classic Collection</strong> reprint slot (Base Charizard, Umbreon ☆, Shining Magikarp), Final Hit (Pokémon V, VMAX, Secret Gold Mew).</li>
              <li><strong>First Partner Illustration Series 1–3 &amp; 2021 Pack (3 Cards):</strong> 3 unique Full-Art Starter Illustration Rares (2026 Series 1–3) or a complete 3-starter regional trio (2021 25th Anniversary).</li>
              <li><strong>Halloween Trick or Trade 2022–2024 (3 Cards):</strong> 2 Pumpkin-Stamped Non-Holos + <strong>100% Guaranteed Pumpkin-Stamped Cosmos Holo</strong>.</li>
              <li><strong>McDonald’s Happy Meal 2021–2024 (4 Cards) &amp; General Mills Cereal 2019–2021 (3 Cards):</strong> Non-Holo Promos + <strong>100% Guaranteed Confetti Holo</strong> (McDonald’s) or <strong>Sequins Holo Pikachu</strong> (General Mills).</li>
              <li><strong>POP Series 1–9 (2 Cards), Detective Pikachu (4), Dragon Vault (5) &amp; Double Crisis (7):</strong> Authentic league &amp; mini promo packs (including POP Series 5 <strong>Umbreon ☆ &amp; Espeon ☆</strong>).</li>
            </ol>
          </div>

          <div className="formula-list">
            <h3>Authentic Era &amp; Special Set Pack Tricks (Auto-Applied Per Set)</h3>
            <ol>
              <li><strong>Scarlet &amp; Violet / Mega Evolution (11 Cards • 1-Back Trick):</strong> Discard Code → 1 from back (Energy). <strong>100% Guaranteed Holo Rare+</strong>. Special mechanics: <em>151</em> Kanto Starter Demi-God Packs; <em>Paldean Fates</em> <strong>26% Shiny Vault</strong>; <em>Prismatic Evolutions</em> Poké/Master Ball Holos, Demi-God (3 SIR) &amp; 9-Eeveelution God Packs; <em>Black Bolt / White Flare</em> <strong>22% Unova IR</strong> &amp; BWR.</li>
              <li><strong>Sun &amp; Moon / Sword &amp; Shield (11 Cards • 4-Back Trick):</strong> Discard Code → 4 from back (Energy + 3 Uncommons). Authentic Non-Holo Rare vs Holo/V/GX odds + <em>Trainer Gallery</em> (13.5%); Holiday Sets (<em>Crown Zenith, Shining Fates, Hidden Fates, Champion’s Path, Pokémon GO</em>) guarantee <strong>100% Holo Rare+</strong> &amp; elevated Galarian Gallery (<strong>36%</strong>) / Shiny Vault (<strong>26%</strong>).</li>
              <li><strong>Generations &amp; Legendary Treasures (10 Cards • 3-Back Trick):</strong> 5 Commons, 2 Uncommons, <strong>2 dedicated Radiant Collection (RC) slots</strong>, and 1 Main Rare/EX slot.</li>
              <li><strong>DP, Platinum, HGSS, Call of Legends, BW &amp; XY (10 Cards • 3-Back Trick):</strong> Authentic 10-card packs (no separate Energy), Call of Legends Shiny Legendaries (<strong>SL1–SL11</strong>) &amp; XY Gold BREAK slots.</li>
              <li><strong>e-Card &amp; EX Series (2002–2007 • 9 Cards • 2-Back Trick):</strong> Authentic 9-card packs (no Energy), Stamped EX/e-Card Reverse Holo, Silver-Border ex, Crystal &amp; Gold Star ☆ chase.</li>
              <li><strong>WotC Vintage &amp; Legendary Collection (1999–2002 • 11 Cards • 3-Back Trick):</strong> Base–Neo packs have <strong>NO Reverse Holo</strong> and authentic <strong>1-in-3 Holo Rare</strong> (+ Shining Pokémon); <em>Legendary Collection</em> guarantees a <strong>Firework Reverse Holo</strong> every pack.</li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  )
}
