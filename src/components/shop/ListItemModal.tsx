import { useState } from 'react'
import { Tag, X } from 'lucide-react'
import { formatGbp } from '../../lib/currency'
import {
  estimateDailySaleChance,
  getItemCurrentValueGbp,
  getItemDisplayName,
  roundGbp,
} from '../../lib/shopEngine'
import type { ShopInventoryItem, ShopSaveState } from '../../types/shop'

interface ListItemModalProps {
  item: ShopInventoryItem
  shopState: ShopSaveState
  onConfirmList: (itemId: string, askingPriceGbp: number) => void
  onClose: () => void
}

export function ListItemModal({
  item,
  shopState,
  onConfirmList,
  onClose,
}: ListItemModalProps) {
  const marketVal = getItemCurrentValueGbp(item, shopState)
  const initialPct = item.askingPriceGbp
    ? Math.max(80, Math.min(135, Math.round((item.askingPriceGbp / Math.max(0.1, marketVal)) * 100)))
    : 105
  const [pct, setPct] = useState(initialPct)

  const askPrice = roundGbp(Math.max(0.1, marketVal * (pct / 100)))
  const netProfit = roundGbp(askPrice - item.purchasePriceGbp)
  const chancePct = Math.round(
    estimateDailySaleChance(askPrice, marketVal, shopState.upgrades.vipReputationLevel) * 100,
  )

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel list-item-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-row">
            <Tag size={18} />
            <div>
              <h2>List in Display Case</h2>
              <p>
                {getItemDisplayName(item)}
                {item.grade ? ` (ACE ${item.grade.score})` : ''}
              </p>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close listing dialog">
            <X size={18} />
          </button>
        </div>

        <div className="list-modal-body tabular-nums">
          <div className="list-price-hero">
            <span className="mini-lbl">Your Asking Price ({pct}% of market)</span>
            <strong>{formatGbp(askPrice)}</strong>
          </div>

          <input
            type="range"
            min={80}
            max={135}
            step={1}
            value={pct}
            onChange={(e) => setPct(Number(e.target.value))}
            className="list-price-slider"
          />

          <div className="list-slider-labels">
            <span>80% Quick Sale</span>
            <span>100% Market ({formatGbp(marketVal)})</span>
            <span>135% Premium</span>
          </div>

          <div className="list-stats-grid">
            <div>
              <span>Est. Sale Chance / Day</span>
              <strong>{chancePct}%</strong>
            </div>
            <div>
              <span>Total Paid</span>
              <strong>{formatGbp(item.purchasePriceGbp)}</strong>
            </div>
            <div>
              <span>Est. Profit if Sold</span>
              <strong className={netProfit >= 0 ? 'roi-pos-text' : 'roi-neg-text'}>
                {netProfit >= 0 ? '+' : ''}
                {formatGbp(netProfit)}
              </strong>
            </div>
          </div>

          <div className="list-modal-actions">
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                onConfirmList(item.id, askPrice)
                onClose()
              }}
            >
              Confirm Listing — {formatGbp(askPrice)}
            </button>
            <button type="button" className="btn-ghost" onClick={onClose}>
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
