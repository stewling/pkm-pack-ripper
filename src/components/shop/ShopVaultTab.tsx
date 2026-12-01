import { useMemo, useState } from 'react'
import { Award, Coins, Eye, Hammer, PackageOpen, Sparkles, Tag, Trash2 } from 'lucide-react'
import { formatGbp } from '../../lib/currency'
import {
  getItemCurrentValueGbp,
  getItemDisplayName,
  getQuickSellValueGbp,
} from '../../lib/shopEngine'
import type { PackCard } from '../../types'
import type { ShopInventoryItem, ShopSaveState } from '../../types/shop'
import { PokemonCardView } from '../PokemonCardView'
import { AceSlabView } from './AceSlabView'
import { SealedProductArtwork } from './SealedProductArtwork'

interface ShopVaultTabProps {
  shopState: ShopSaveState
  onRipSealedPack: (item: ShopInventoryItem) => void
  onOpenSealedBundle: (item: ShopInventoryItem) => void
  onSendToGrading: (itemId: string) => void
  onCrackSlab: (item: ShopInventoryItem) => void
  onOpenListModal: (item: ShopInventoryItem) => void
  onQuickSell: (itemId: string) => void
  onBulkQuickSellJunk: () => void
  onInspectCard: (card: PackCard) => void
  onGoToBuy: () => void
}

type VaultFilter = 'all' | 'sealed_pack' | 'raw_card' | 'graded_card' | 'graded_pack'

export function ShopVaultTab({
  shopState,
  onRipSealedPack,
  onOpenSealedBundle,
  onSendToGrading,
  onCrackSlab,
  onOpenListModal,
  onQuickSell,
  onBulkQuickSellJunk,
  onInspectCard,
  onGoToBuy,
}: ShopVaultTabProps) {
  const [filter, setFilter] = useState<VaultFilter>('all')
  const [sortBy, setSortBy] = useState<'value' | 'recent' | 'profit'>('value')

  const vaultItems = useMemo(
    () => shopState.inventory.filter((i) => i.status === 'inventory'),
    [shopState.inventory],
  )

  const lowValCount = useMemo(
    () =>
      vaultItems.filter(
        (i) => i.itemType === 'raw_card' && getItemCurrentValueGbp(i, shopState) <= 1.0,
      ).length,
    [vaultItems, shopState],
  )

  const counts = useMemo(() => {
    const c = { all: vaultItems.length, sealed_pack: 0, raw_card: 0, graded_card: 0, graded_pack: 0 }
    for (const item of vaultItems) c[item.itemType] += 1
    return c
  }, [vaultItems])

  const visibleItems = useMemo(() => {
    const filtered =
      filter === 'all' ? vaultItems : vaultItems.filter((i) => i.itemType === filter)
    return [...filtered].sort((a, b) => {
      if (sortBy === 'recent') return b.acquiredDay - a.acquiredDay
      if (sortBy === 'profit') {
        const pa = getItemCurrentValueGbp(a, shopState) - a.purchasePriceGbp
        const pb = getItemCurrentValueGbp(b, shopState) - b.purchasePriceGbp
        return pb - pa
      }
      return getItemCurrentValueGbp(b, shopState) - getItemCurrentValueGbp(a, shopState)
    })
  }, [vaultItems, filter, sortBy, shopState])

  return (
    <div className="shop-tab-pane">
      <div className="shop-subbar">
        <div className="segmented-tabs">
          <button
            type="button"
            className={filter === 'all' ? 'active' : ''}
            onClick={() => setFilter('all')}
          >
            All ({counts.all})
          </button>
          <button
            type="button"
            className={filter === 'sealed_pack' ? 'active' : ''}
            onClick={() => setFilter('sealed_pack')}
          >
            Sealed ({counts.sealed_pack})
          </button>
          <button
            type="button"
            className={filter === 'raw_card' ? 'active' : ''}
            onClick={() => setFilter('raw_card')}
          >
            Raw Cards ({counts.raw_card})
          </button>
          <button
            type="button"
            className={filter === 'graded_card' ? 'active' : ''}
            onClick={() => setFilter('graded_card')}
          >
            Stewling Cards ({counts.graded_card})
          </button>
          <button
            type="button"
            className={filter === 'graded_pack' ? 'active' : ''}
            onClick={() => setFilter('graded_pack')}
          >
            Stewling Packs ({counts.graded_pack})
          </button>
        </div>

        <div className="shop-market-tools">
          {lowValCount > 0 && (
            <button
              type="button"
              className="btn-ghost shop-sm-btn"
              onClick={onBulkQuickSellJunk}
              title="Quick-sell all raw singles worth £1.00 or less for instant cash"
            >
              <Trash2 size={13} /> Quick-Sell Bulk ({lowValCount} &le;£1)
            </button>
          )}
          <select
            className="binder-select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'value' | 'recent' | 'profit')}
          >
            <option value="value">Sort: Highest Value</option>
            <option value="profit">Sort: Best Profit</option>
            <option value="recent">Sort: Most Recent</option>
          </select>
        </div>
      </div>

      {visibleItems.length === 0 ? (
        <div className="shop-empty-state">
          <Sparkles size={28} />
          <h3>Your Shop Vault is Empty</h3>
          <p>
            Buy sealed booster packs, discounted singles, or pre-graded Stewling slabs from{' '}
            <strong>Buy &amp; Wholesale</strong> to start building your inventory!
          </p>
          <button type="button" className="btn-primary" onClick={onGoToBuy}>
            Browse Buy &amp; Wholesale
          </button>
        </div>
      ) : (
        <div className="shop-vault-grid">
          {visibleItems.map((item) => {
            const title = getItemDisplayName(item)
            const curVal = getItemCurrentValueGbp(item, shopState)
            const quickVal = getQuickSellValueGbp(item, shopState)
            const diff = curVal - item.purchasePriceGbp

            return (
              <div key={item.id} className={`shop-vault-card type-${item.itemType}`}>
                <div className="shop-counter-badges">
                  <span className="shop-cond-pill">
                    {item.grade
                      ? `STW ${item.grade.score}${item.grade.labelStyle === 'ace_art' ? ' ART' : ''}`
                      : item.itemType === 'sealed_pack'
                        ? item.sealedFormat === 'box'
                          ? 'SEALED BOX'
                          : item.sealedFormat === 'etb'
                            ? 'SEALED ETB'
                            : 'SEALED'
                        : item.condition}
                  </span>
                  <span className={`shop-margin-pill tabular-nums ${diff >= 0 ? 'pos' : 'neg'}`}>
                    {diff >= 0 ? '+' : ''}
                    {formatGbp(diff)}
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
                      onClick={item.card ? () => onInspectCard(item.card!) : undefined}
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
                    <div
                      className="clear-toploader is-clickable"
                      onClick={() => onInspectCard(item.card!)}
                    >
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
                      <span className="mini-lbl">Paid</span>
                      <strong>{formatGbp(item.purchasePriceGbp)}</strong>
                    </div>
                    <div>
                      <span className="mini-lbl">Est. Market</span>
                      <strong>{formatGbp(curVal)}</strong>
                    </div>
                  </div>

                  <div className="shop-vault-actions">
                    {item.itemType === 'sealed_pack' &&
                      (item.sealedFormat === 'etb' || item.sealedFormat === 'box' ? (
                        <button
                          type="button"
                          className="btn-primary shop-sm-btn"
                          onClick={() => onOpenSealedBundle(item)}
                        >
                          <PackageOpen size={13} />{' '}
                          {item.sealedFormat === 'box' ? 'Open (36 Packs)' : 'Open (9 Packs)'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn-primary shop-sm-btn"
                          onClick={() => onRipSealedPack(item)}
                        >
                          <PackageOpen size={13} /> Rip Pack
                        </button>
                      ))}

                    {(item.itemType === 'raw_card' || item.itemType === 'sealed_pack') && (
                      <button
                        type="button"
                        className="btn-ghost shop-sm-btn"
                        onClick={() => onSendToGrading(item.id)}
                        title="Submit to Stewling Grading"
                      >
                        <Award size={13} /> Grade
                      </button>
                    )}

                    {(item.itemType === 'graded_card' || item.itemType === 'graded_pack') && (
                      <button
                        type="button"
                        className="btn-ghost shop-sm-btn"
                        onClick={() => onCrackSlab(item)}
                        title="Crack out of slab to regrade, sell ungraded, or rip pack"
                      >
                        <Hammer size={13} /> Crack
                      </button>
                    )}

                    <button
                      type="button"
                      className={
                        item.itemType === 'graded_card' || item.itemType === 'graded_pack'
                          ? 'btn-primary shop-sm-btn'
                          : 'btn-ghost shop-sm-btn'
                      }
                      onClick={() => onOpenListModal(item)}
                    >
                      <Tag size={13} /> List
                    </button>

                    <button
                      type="button"
                      className="btn-ghost shop-sm-btn"
                      onClick={() => onQuickSell(item.id)}
                      title={`Instant sell at 72% market (${formatGbp(quickVal)})`}
                    >
                      <Coins size={13} /> {formatGbp(quickVal)}
                    </button>

                    {item.card && (
                      <button
                        type="button"
                        className="icon-btn shop-inspect-mini"
                        onClick={() => onInspectCard(item.card!)}
                        title="Inspect 3D Card"
                      >
                        <Eye size={13} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
