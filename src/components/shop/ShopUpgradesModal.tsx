import { useEffect } from 'react'
import { ArrowUpCircle, CheckCircle2, RotateCcw, Store, X } from 'lucide-react'
import { formatGbp } from '../../lib/currency'
import { getShopRank, SHOP_UPGRADE_CONFIGS } from '../../lib/shopEngine'
import type { ShopSaveState, ShopUpgradesState } from '../../types/shop'

interface ShopUpgradesModalProps {
  shopState: ShopSaveState
  onBuyUpgrade: (key: keyof ShopUpgradesState) => void
  onResetShop: () => void
  onClose: () => void
}

export function ShopUpgradesModal({
  shopState,
  onBuyUpgrade,
  onResetShop,
  onClose,
}: ShopUpgradesModalProps) {
  const rank = getShopRank(shopState.shopXp)

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel shop-upgrades-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-row">
            <Store size={20} />
            <div>
              <h2>Shop Upgrades &amp; Management</h2>
              <p>
                Rank Lv.{rank.level} {rank.title} · Cash available: {formatGbp(shopState.cashGbp)}
              </p>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close upgrades">
            <X size={18} />
          </button>
        </div>

        <div className="shop-upgrades-body">
          <div className="shop-upgrades-grid">
            {SHOP_UPGRADE_CONFIGS.map((cfg) => {
              const curLvl = shopState.upgrades[cfg.key]
              const isMax = curLvl >= cfg.maxLevel
              const nextCost = isMax ? 0 : cfg.costs[curLvl]
              const canAfford = !isMax && shopState.cashGbp >= nextCost

              return (
                <div key={cfg.key} className={`shop-upgrade-card ${isMax ? 'is-max' : ''}`}>
                  <div className="upgrade-head">
                    <strong>{cfg.name}</strong>
                    <span className="upgrade-lvl-pill">
                      Lv.{curLvl}/{cfg.maxLevel}
                    </span>
                  </div>
                  <p>{cfg.description}</p>
                  <div className="upgrade-current-perk">
                    Current: <strong>{cfg.levelLabels[curLvl]}</strong>
                    {!isMax && (
                      <>
                        {' '}
                        → Next: <strong>{cfg.levelLabels[curLvl + 1]}</strong>
                      </>
                    )}
                  </div>
                  {isMax ? (
                    <div className="upgrade-max-tag">
                      <CheckCircle2 size={14} /> Max Level Unlocked
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="btn-primary shop-sm-btn"
                      disabled={!canAfford}
                      onClick={() => onBuyUpgrade(cfg.key)}
                    >
                      <ArrowUpCircle size={14} /> Upgrade — {formatGbp(nextCost)}
                    </button>
                  )}
                </div>
              )
            })}
          </div>

          <div className="shop-reset-footer">
            <span>Want a fresh £100 challenge? (Does not affect your Free Rip Binder)</span>
            <div className="shop-reset-footer-btns">
              <button
                type="button"
                className="btn-danger-ghost"
                onClick={() => {
                  if (
                    window.confirm(
                      'Reset your Card Shop Simulator save back to Day 1 with £100.00? Your Free Rip Binder will NOT be affected.',
                    )
                  ) {
                    onResetShop()
                    onClose()
                  }
                }}
              >
                <RotateCcw size={14} /> Reset Shop to £100
              </button>
              <button type="button" className="btn-ghost" onClick={onClose}>
                Close
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
