import { useMemo, useState } from 'react'
import {
  Check,
  Coins,
  History,
  Mail,
  Store,
  Tag,
  X,
} from 'lucide-react'
import { formatGbp } from '../../lib/currency'
import {
  estimateDailySaleChance,
  getItemCurrentValueGbp,
  getItemDisplayName,
  getMaxDisplaySlots,
  getQuickSellValueGbp,
} from '../../lib/shopEngine'
import type { ShopInventoryItem, ShopSaveState } from '../../types/shop'
import { normalizeLegacyGradingText } from '../../lib/shopStorage'
import { PokemonCardView } from '../PokemonCardView'
import { AceSlabView } from './AceSlabView'
import { SealedProductArtwork } from './SealedProductArtwork'

interface ShopSellTabProps {
  shopState: ShopSaveState
  onOpenListModal: (item: ShopInventoryItem) => void
  onUnlistItem: (itemId: string) => void
  onQuickSell: (itemId: string) => void
  onRespondOffer: (offerId: string, action: 'accept' | 'decline') => void
  onGoToVault: () => void
}

export function ShopSellTab({
  shopState,
  onOpenListModal,
  onUnlistItem,
  onQuickSell,
  onRespondOffer,
  onGoToVault,
}: ShopSellTabProps) {
  const [subView, setSubView] = useState<'listings' | 'offers' | 'ledger'>('listings')

  const maxSlots = getMaxDisplaySlots(shopState.upgrades)
  const listedItems = useMemo(
    () => shopState.inventory.filter((i) => i.status === 'listed'),
    [shopState.inventory],
  )
  const pendingOffers = useMemo(
    () => shopState.offers.filter((o) => o.status === 'pending'),
    [shopState.offers],
  )
  const itemById = useMemo(
    () => new Map(shopState.inventory.map((i) => [i.id, i])),
    [shopState.inventory],
  )

  return (
    <div className="shop-tab-pane">
      <div className="shop-subbar">
        <div className="segmented-tabs">
          <button
            type="button"
            className={subView === 'listings' ? 'active' : ''}
            onClick={() => setSubView('listings')}
          >
            <Store size={14} /> Display Case ({listedItems.length}/{maxSlots})
          </button>
          <button
            type="button"
            className={subView === 'offers' ? 'active' : ''}
            onClick={() => setSubView('offers')}
          >
            <Mail size={14} /> Buyer Offers ({pendingOffers.length})
          </button>
          <button
            type="button"
            className={subView === 'ledger' ? 'active' : ''}
            onClick={() => setSubView('ledger')}
          >
            <History size={14} /> P&amp;L Ledger ({shopState.transactions.length})
          </button>
        </div>
      </div>

      {subView === 'listings' && (
        <>
          {listedItems.length === 0 ? (
            <div className="shop-empty-state">
              <Store size={28} />
              <h3>Your Display Case is Empty</h3>
              <p>
                List raw singles, sealed booster packs, or Stewling Grading slabs from your Vault to sell
                above market value or attract NPC buyer offers on End Day!
              </p>
              <button type="button" className="btn-primary" onClick={onGoToVault}>
                Pick Items from Vault
              </button>
            </div>
          ) : (
            <div className="shop-vault-grid">
              {listedItems.map((item) => {
                const title = getItemDisplayName(item)
                const curVal = getItemCurrentValueGbp(item, shopState)
                const ask = item.askingPriceGbp ?? curVal
                const quickVal = getQuickSellValueGbp(item, shopState)
                const salePct = Math.round(
                  estimateDailySaleChance(ask, curVal, shopState.upgrades.vipReputationLevel) * 100,
                )

                return (
                  <div key={item.id} className="shop-vault-card is-listed-card">
                    <div className="shop-counter-badges">
                      <span className="shop-tag-pill is-deal">LISTED · {salePct}%/day</span>
                      <span className="shop-cond-pill">
                        {item.grade ? `STW ${item.grade.score}` : item.condition}
                      </span>
                    </div>

                    <div className="shop-vault-visual">
                      {(item.itemType === 'graded_card' || item.itemType === 'graded_pack') &&
                      item.grade ? (
                        <AceSlabView
                          grade={item.grade}
                          itemType={item.itemType}
                          title={title}
                          setName={item.setName}
                          card={item.card}
                          packArtUrl={item.packArtUrl}
                          etbArtUrl={item.etbArtUrl}
                          sealedFormat={item.sealedFormat}
                          size="sm"
                        />
                      ) : item.itemType === 'sealed_pack' ? (
                        <SealedProductArtwork
                          format={item.sealedFormat || 'pack'}
                          packArtUrl={item.packArtUrl}
                          etbArtUrl={item.etbArtUrl}
                          alt={title}
                          size="md"
                          showBadge={item.sealedFormat === 'etb' || item.sealedFormat === 'box'}
                        />
                      ) : item.card ? (
                        <div className="clear-toploader">
                          <div className="clear-toploader-slot" aria-hidden="true" />
                          <div className="clear-toploader-inner">
                            <PokemonCardView card={item.card} size="sm" />
                          </div>
                        </div>
                      ) : null}
                    </div>

                    <div className="shop-vault-meta">
                      <strong title={title}>{title}</strong>
                      <span className="shop-counter-seller">{item.setName}</span>
                      <div className="shop-counter-pricing tabular-nums">
                        <div>
                          <span className="mini-lbl">Your Ask</span>
                          <strong>{formatGbp(ask)}</strong>
                        </div>
                        <div>
                          <span className="mini-lbl">Est. Market</span>
                          <strong>{formatGbp(curVal)}</strong>
                        </div>
                      </div>
                      <div className="shop-vault-actions">
                        <button
                          type="button"
                          className="btn-ghost shop-sm-btn"
                          onClick={() => onOpenListModal(item)}
                        >
                          <Tag size={13} /> Edit Price
                        </button>
                        <button
                          type="button"
                          className="btn-ghost shop-sm-btn"
                          onClick={() => onQuickSell(item.id)}
                          title={`Instant Quick-Sell for ${formatGbp(quickVal)}`}
                        >
                          <Coins size={13} /> {formatGbp(quickVal)}
                        </button>
                        <button
                          type="button"
                          className="btn-ghost shop-sm-btn"
                          onClick={() => onUnlistItem(item.id)}
                        >
                          Unlist
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </>
      )}

      {subView === 'offers' && (
        <>
          {pendingOffers.length === 0 ? (
            <div className="shop-empty-state">
              <Mail size={28} />
              <h3>No Pending Buyer Offers</h3>
              <p>
                List items in your Display Case and click <strong>End Day</strong> — UK collectors
                will buy outright or send cash offers here.
              </p>
            </div>
          ) : (
            <div className="shop-offers-list">
              {pendingOffers.map((offer) => {
                const item = itemById.get(offer.inventoryItemId)
                if (!item) return null
                const profit = offer.offerPriceGbp - item.purchasePriceGbp
                return (
                  <div key={offer.id} className="shop-offer-row">
                    <img
                      src={item.card?.lowImageUrl || item.card?.imageUrl || item.packArtUrl}
                      alt={getItemDisplayName(item)}
                      className="ace-order-thumb"
                    />
                    <div className="shop-offer-copy">
                      <div className="shop-offer-top">
                        <strong>{offer.buyerName}</strong>
                        <span>
                          Day {offer.dayReceived} · Expires Day {offer.expiresDay}
                        </span>
                      </div>
                      <p className="shop-offer-item">
                        On <strong>{getItemDisplayName(item)}</strong>
                        {item.grade ? ` (Stewling ${item.grade.score})` : ''} — &ldquo;{offer.message}&rdquo;
                      </p>
                      <div className="shop-offer-nums tabular-nums">
                        <span>
                          Offer: <strong>{formatGbp(offer.offerPriceGbp)}</strong>
                        </span>
                        <span>Ask: {formatGbp(offer.askingPriceGbp)}</span>
                        <span className={profit >= 0 ? 'roi-pos-text' : 'roi-neg-text'}>
                          {profit >= 0 ? '+' : ''}
                          {formatGbp(profit)} net
                        </span>
                      </div>
                    </div>
                    <div className="shop-offer-actions">
                      <button
                        type="button"
                        className="btn-primary shop-sm-btn"
                        onClick={() => onRespondOffer(offer.id, 'accept')}
                      >
                        <Check size={14} /> Accept {formatGbp(offer.offerPriceGbp)}
                      </button>
                      <button
                        type="button"
                        className="btn-ghost shop-sm-btn"
                        onClick={() => onRespondOffer(offer.id, 'decline')}
                      >
                        <X size={14} /> Decline
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </>
      )}

      {subView === 'ledger' && (
        <div className="shop-ledger-wrap">
          <div className="shop-ledger-summary tabular-nums">
            <div>
              <span>Total Revenue</span>
              <strong className="roi-pos-text">{formatGbp(shopState.totalRevenueGbp)}</strong>
            </div>
            <div>
              <span>Total Spent</span>
              <strong>{formatGbp(shopState.totalSpentGbp)}</strong>
            </div>
            <div>
              <span>Packs Ripped</span>
              <strong>{shopState.packsRipped}</strong>
            </div>
            <div>
              <span>Stewling Graded (Cards / Packs)</span>
              <strong>
                {shopState.cardsGraded} / {shopState.packsGraded}
              </strong>
            </div>
          </div>

          <div className="shop-ledger-table">
            {shopState.transactions.map((tx) => (
              <div key={tx.id} className="shop-ledger-row tabular-nums">
                <span className="ledger-day">Day {tx.day}</span>
                <span className="ledger-desc">{normalizeLegacyGradingText(tx.description)}</span>
                <strong className={tx.amountGbp >= 0 ? 'roi-pos-text' : 'roi-neg-text'}>
                  {tx.amountGbp >= 0 ? '+' : ''}
                  {formatGbp(tx.amountGbp)}
                </strong>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
