import { useEffect } from 'react'
import { Award, Coins, PackageOpen, ShoppingBag, Tag, X } from 'lucide-react'
import { formatGbp } from '../../lib/currency'
import { roundGbp } from '../../lib/shopEngine'
import type { SealedProductFormat } from '../../types/shop'
import { SealedProductArtwork } from './SealedProductArtwork'

export interface PendingShopConfirm {
  title: string
  subtitle: string
  badgeText?: string
  tone: 'buy' | 'sell' | 'grade' | 'neutral'
  previewImageUrl?: string
  previewSealedFormat?: SealedProductFormat
  /** Negative for costs (buying/grading/upgrades), positive for sales, 0 for Vault actions */
  cashDeltaGbp: number
  currentCashGbp: number
  details?: Array<{ label: string; value: string }>
  confirmLabel: string
  onConfirm: () => void
}

interface ShopConfirmModalProps {
  confirm: PendingShopConfirm
  onCancel: () => void
}

export function ShopConfirmModal({ confirm, onCancel }: ShopConfirmModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onCancel])

  const remainingBalance = roundGbp(confirm.currentCashGbp + confirm.cashDeltaGbp)
  const isSpend = confirm.cashDeltaGbp < 0
  const isIncome = confirm.cashDeltaGbp > 0
  const insufficientFunds = isSpend && confirm.currentCashGbp + confirm.cashDeltaGbp < -0.001

  const renderIcon = () => {
    if (confirm.tone === 'grade') return <Award size={20} />
    if (confirm.tone === 'sell') return <Coins size={20} />
    if (confirm.tone === 'neutral') return <PackageOpen size={20} />
    return <ShoppingBag size={20} />
  }

  return (
    <div className="modal-backdrop shop-confirm-backdrop" onClick={onCancel}>
      <div
        className={`modal-panel shop-confirm-modal tone-${confirm.tone}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="shop-confirm-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="modal-title-row">
            <div className={`shop-confirm-icon tone-${confirm.tone}`}>{renderIcon()}</div>
            <div>
              <h2 id="shop-confirm-title">{confirm.title}</h2>
              <p>{confirm.subtitle}</p>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onCancel} aria-label="Cancel action">
            <X size={18} />
          </button>
        </div>

        <div className="shop-confirm-body">
          {(confirm.previewImageUrl || (confirm.details && confirm.details.length > 0)) && (
            <div className="shop-confirm-item-row">
              {confirm.previewImageUrl &&
                (confirm.previewSealedFormat === 'box' || confirm.previewSealedFormat === 'etb' ? (
                  <div className="shop-confirm-sealed-wrap">
                    <SealedProductArtwork
                      format={confirm.previewSealedFormat}
                      packArtUrl={confirm.previewImageUrl}
                      etbArtUrl={confirm.previewImageUrl}
                      alt={confirm.title}
                      size="sm"
                    />
                  </div>
                ) : (
                  <img
                    src={confirm.previewImageUrl}
                    alt={confirm.title}
                    className="shop-confirm-thumb"
                  />
                ))}
              <div className="shop-confirm-meta">
                {confirm.badgeText && (
                  <span className="shop-confirm-badge">
                    <Tag size={11} /> {confirm.badgeText}
                  </span>
                )}
                {confirm.details && confirm.details.length > 0 && (
                  <dl className="shop-confirm-details">
                    {confirm.details.map((row) => (
                      <div key={row.label} className="shop-confirm-detail-line">
                        <dt>{row.label}</dt>
                        <dd className="tabular-nums">{row.value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            </div>
          )}

          {/* Balance Breakdown */}
          <div className="shop-confirm-ledger tabular-nums">
            <div className="confirm-ledger-row">
              <span>Current Balance</span>
              <strong>{formatGbp(confirm.currentCashGbp)}</strong>
            </div>

            <div className="confirm-ledger-row">
              <span>
                {isSpend ? 'Total Cost' : isIncome ? 'Sale Payout' : 'Cash Cost'}
              </span>
              <strong
                className={
                  isSpend ? 'confirm-delta-spend' : isIncome ? 'roi-pos-text' : ''
                }
              >
                {isSpend
                  ? `-${formatGbp(Math.abs(confirm.cashDeltaGbp))}`
                  : isIncome
                    ? `+${formatGbp(confirm.cashDeltaGbp)}`
                    : formatGbp(0)}
              </strong>
            </div>

            <div className="confirm-ledger-divider" />

            <div className="confirm-ledger-row is-total">
              <span>{isIncome ? 'New Balance After Sale' : 'Remaining Balance'}</span>
              <strong
                className={
                  insufficientFunds
                    ? 'roi-neg-text'
                    : isIncome
                      ? 'roi-pos-text'
                      : 'confirm-balance-after'
                }
              >
                {formatGbp(remainingBalance)}
              </strong>
            </div>
          </div>

          {insufficientFunds && (
            <div className="auth-alert auth-alert-error">
              Insufficient cash balance for this action.
            </div>
          )}

          <div className="shop-confirm-actions">
            <button type="button" className="btn-ghost" onClick={onCancel}>
              Cancel
            </button>
            <button
              type="button"
              className="btn-primary"
              disabled={insufficientFunds}
              onClick={() => {
                confirm.onConfirm()
                onCancel()
              }}
            >
              {confirm.confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
