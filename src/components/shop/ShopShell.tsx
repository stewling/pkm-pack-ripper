import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { Award, Package, ShoppingBag, Store } from 'lucide-react'
import type { BoosterSetOption } from '../../lib/seriesCatalog'
import { formatGbp } from '../../lib/currency'
import {
  ACE_TIERS,
  getAceSubmissionFeeGbp,
  getItemCurrentValueGbp,
  getItemDisplayName,
  getQuickSellValueGbp,
  getSealedPackUnitPriceGbp,
  roundGbp,
  SHOP_UPGRADE_CONFIGS,
} from '../../lib/shopEngine'
import type { PackCard } from '../../types'
import type {
  AceLabelStyle,
  AceServiceTier,
  MorningReport,
  ShopInventoryItem,
  ShopSaveState,
  ShopTab,
  ShopUpgradesState,
} from '../../types/shop'
import { ShopMarketTab } from './ShopMarketTab'
import { ShopVaultTab } from './ShopVaultTab'
import { ShopGradingTab } from './ShopGradingTab'
import { ShopSellTab } from './ShopSellTab'
import { ShopUpgradesModal } from './ShopUpgradesModal'
import { ListItemModal } from './ListItemModal'
import { MorningReportModal } from './MorningReportModal'
import { GradeRevealModal } from './GradeRevealModal'
import { ShopConfirmModal, type PendingShopConfirm } from './ShopConfirmModal'
import { normalizeLegacyGradingText } from '../../lib/shopStorage'

interface ShopShellProps {
  shopState: ShopSaveState
  allSets: BoosterSetOption[]
  activeTab: ShopTab
  counterLoading: boolean
  toastMessage: string | null
  morningReport: MorningReport | null
  revealedSlabItem: ShopInventoryItem | null
  upgradesOpen: boolean
  onCloseUpgrades: () => void
  onChangeTab: (tab: ShopTab) => void
  onEndDay: () => void
  onWorkShift: () => void
  onBuySealed: (setOption: BoosterSetOption, qty: 1 | 9 | 36, ripImmediately?: boolean) => void
  onBuyCounter: (listingId: string) => void
  onHaggleCounter: (listingId: string) => void
  onRipSealedPack: (item: ShopInventoryItem) => void
  onOpenSealedBundle: (itemId: string) => void
  onSubmitGrading: (
    itemId: string,
    tier: AceServiceTier,
    labelStyle: AceLabelStyle,
    artPrimary?: string,
    artSecondary?: string,
  ) => void
  onRevealOrder: (orderId: string) => void
  onCrackSlab: (itemId: string) => void
  onQuickSell: (itemId: string) => void
  onBulkQuickSellJunk: () => void
  onListItem: (itemId: string, askingPriceGbp: number) => void
  onUnlistItem: (itemId: string) => void
  onRespondOffer: (offerId: string, action: 'accept' | 'decline') => void
  onBuyUpgrade: (key: keyof ShopUpgradesState) => void
  onResetShop: () => void
  onInspectCard: (card: PackCard) => void
  onCloseMorningReport: () => void
  onCloseGradeReveal: () => void
}

export function ShopShell({
  shopState,
  allSets,
  activeTab,
  counterLoading,
  toastMessage,
  morningReport,
  revealedSlabItem,
  upgradesOpen,
  onCloseUpgrades,
  onChangeTab,
  onEndDay: _onEndDay,
  onWorkShift: _onWorkShift,
  onBuySealed,
  onBuyCounter,
  onHaggleCounter,
  onRipSealedPack,
  onOpenSealedBundle,
  onSubmitGrading,
  onRevealOrder,
  onCrackSlab,
  onQuickSell,
  onBulkQuickSellJunk,
  onListItem,
  onUnlistItem,
  onRespondOffer,
  onBuyUpgrade,
  onResetShop,
  onInspectCard,
  onCloseMorningReport,
  onCloseGradeReveal,
}: ShopShellProps) {
  void _onEndDay
  void _onWorkShift
  const [listingItem, setListingItem] = useState<ShopInventoryItem | null>(null)
  const [preselectedGradeId, setPreselectedGradeId] = useState<string | null>(null)
  const [pendingConfirm, setPendingConfirm] = useState<PendingShopConfirm | null>(null)

  const vaultCount = useMemo(
    () => shopState.inventory.filter((i) => i.status === 'inventory').length,
    [shopState.inventory],
  )
  const readyGradesCount = useMemo(
    () => shopState.gradingOrders.filter((o) => o.status === 'ready_to_reveal').length,
    [shopState.gradingOrders],
  )
  const activeGradesCount = useMemo(
    () => shopState.gradingOrders.filter((o) => o.status !== 'completed').length,
    [shopState.gradingOrders],
  )
  const pendingOffersCount = useMemo(
    () => shopState.offers.filter((o) => o.status === 'pending').length,
    [shopState.offers],
  )
  const listedCount = useMemo(
    () => shopState.inventory.filter((i) => i.status === 'listed').length,
    [shopState.inventory],
  )

  const handleOpenGradeForItem = (itemId: string) => {
    setPreselectedGradeId(itemId)
    onChangeTab('grading')
  }

  /* ---- Confirmation Wrappers for Every Buy / Sell / Vault / Grade / Upgrade Action ---- */

  const requestBuySealed = (
    setOpt: BoosterSetOption,
    qty: 1 | 9 | 36,
    ripImmediately = false,
  ) => {
    const { unitPriceGbp } = getSealedPackUnitPriceGbp(setOpt, shopState)
    const bundleMult = qty === 36 ? 0.94 : qty === 9 ? 0.97 : 1
    const totalCost = roundGbp(unitPriceGbp * qty * bundleMult)
    const qtyLabel =
      qty === 36 ? 'Booster Box (36 Packs)' : qty === 9 ? 'ETB (9 Packs)' : '1 Booster Pack'

    const isBundle = qty === 9 || qty === 36
    setPendingConfirm({
      title: ripImmediately
        ? isBundle
          ? `Confirm Buy & Break ${qty === 36 ? 'Booster Box' : 'ETB'}`
          : 'Confirm Buy & Rip'
        : isBundle
          ? `Confirm Keep Sealed ${qty === 36 ? 'Booster Box' : 'ETB'}`
          : 'Confirm Keep Sealed in Vault',
      subtitle: `${setOpt.name} — ${qtyLabel}`,
      badgeText: ripImmediately
        ? isBundle
          ? `Unboxes into ${qty} Packs`
          : 'Open Immediately'
        : isBundle
          ? `Sealed ${qty === 36 ? 'Box (36)' : 'ETB (9)'}`
          : 'Store Sealed in Vault',
      tone: 'buy',
      previewImageUrl: qty === 9 && setOpt.etbArtUrl ? setOpt.etbArtUrl : setOpt.officialPackArtUrl,
      previewSealedFormat: qty === 36 ? 'box' : qty === 9 ? 'etb' : undefined,
      cashDeltaGbp: -totalCost,
      currentCashGbp: shopState.cashGbp,
      details: [
        { label: 'Item', value: `${setOpt.name} (${qtyLabel})` },
        {
          label: 'Destination',
          value: ripImmediately
            ? isBundle
              ? `Breaks seal → ${qty} individual Booster Packs in Vault`
              : 'Rip now → Pulled cards go to Vault'
            : isBundle
              ? `1 Sealed ${qty === 36 ? 'Booster Box' : 'ETB'} in Vault (Sell, Grade, or Open later)`
              : 'Vault (Rip, Sell, or Stewling Grade later)',
        },
      ],
      confirmLabel: ripImmediately
        ? isBundle
          ? `Confirm & Open ${qty} Packs (${formatGbp(totalCost)})`
          : `Confirm & Rip (${formatGbp(totalCost)})`
        : `Confirm Purchase (${formatGbp(totalCost)})`,
      onConfirm: () => onBuySealed(setOpt, qty, ripImmediately),
    })
  }

  const requestBuyCounter = (listingId: string) => {
    const listing = shopState.dailyCounter.find((l) => l.id === listingId)
    if (!listing || listing.sold) return
    const itemName = listing.card?.name || `${listing.setName} Pack`
    setPendingConfirm({
      title: 'Confirm Trade Counter Purchase',
      subtitle: `${itemName} · ${listing.setName}`,
      badgeText: normalizeLegacyGradingText(listing.tag),
      tone: 'buy',
      previewImageUrl: listing.card?.imageUrl || listing.packArtUrl,
      cashDeltaGbp: -listing.askingPriceGbp,
      currentCashGbp: shopState.cashGbp,
      details: [
        {
          label: 'Condition / Grade',
          value: listing.grade
            ? `Stewling ${listing.grade.score} (${listing.grade.labelStyle === 'ace_art' ? 'Art Slab' : 'Slab'})`
            : listing.condition,
        },
        { label: 'Est. Market Value', value: formatGbp(listing.marketValueGbp) },
        { label: 'Seller', value: listing.sellerName },
      ],
      confirmLabel: `Confirm Buy (${formatGbp(listing.askingPriceGbp)})`,
      onConfirm: () => onBuyCounter(listingId),
    })
  }

  const requestRipVaultPack = (item: ShopInventoryItem) => {
    const estVal = getItemCurrentValueGbp(item, shopState)
    setPendingConfirm({
      title: 'Confirm Rip Sealed Pack',
      subtitle: `${getItemDisplayName(item)} (from your Vault)`,
      badgeText: 'Consumes Sealed Pack',
      tone: 'neutral',
      previewImageUrl: item.packArtUrl,
      cashDeltaGbp: 0,
      currentCashGbp: shopState.cashGbp,
      details: [
        { label: 'Est. Sealed Value', value: formatGbp(estVal) },
        { label: 'Outcome', value: 'Opens pack and adds all pulled cards to Vault' },
      ],
      confirmLabel: 'Confirm & Rip Pack',
      onConfirm: () => onRipSealedPack(item),
    })
  }

  const requestOpenSealedBundle = (item: ShopInventoryItem) => {
    const packCount = item.sealedFormat === 'box' ? 36 : 9
    const label = item.sealedFormat === 'box' ? 'Booster Box' : 'ETB'
    const estVal = getItemCurrentValueGbp(item, shopState)
    setPendingConfirm({
      title: `Confirm Break Sealed ${label}`,
      subtitle: `${getItemDisplayName(item)} (from your Vault)`,
      badgeText: `Breaks into ${packCount} Packs`,
      tone: 'neutral',
      previewImageUrl: (item.sealedFormat === 'etb' ? item.etbArtUrl : undefined) || item.packArtUrl,
      previewSealedFormat: item.sealedFormat,
      cashDeltaGbp: 0,
      currentCashGbp: shopState.cashGbp,
      details: [
        { label: `Est. Sealed ${label} Value`, value: formatGbp(estVal) },
        {
          label: 'Outcome',
          value: `Removes factory seal → adds ${packCount} individual Booster Packs to Vault`,
        },
      ],
      confirmLabel: `Confirm Break Open (${packCount} Packs)`,
      onConfirm: () => onOpenSealedBundle(item.id),
    })
  }

  const requestCrackSlab = (item: ShopInventoryItem) => {
    const isPack = item.itemType === 'graded_pack'
    const currentSlabVal = getItemCurrentValueGbp(item, shopState)
    const rawPreviewItem: ShopInventoryItem = {
      ...item,
      itemType: isPack ? 'sealed_pack' : 'raw_card',
      grade: undefined,
    }
    const ungradedVal = getItemCurrentValueGbp(rawPreviewItem, shopState)

    setPendingConfirm({
      title: 'Confirm Crack Stewling Slab',
      subtitle: `${getItemDisplayName(item)}${item.grade ? ` (Stewling ${item.grade.score})` : ''}`,
      badgeText: 'Removes Slab Case',
      tone: 'neutral',
      previewImageUrl: item.card?.imageUrl || item.packArtUrl,
      cashDeltaGbp: 0,
      currentCashGbp: shopState.cashGbp,
      details: [
        { label: 'Current Slab Value', value: formatGbp(currentSlabVal) },
        {
          label: isPack ? 'Est. Sealed Pack Value' : `Est. Raw Value (${item.condition})`,
          value: formatGbp(ungradedVal),
        },
        {
          label: 'Result',
          value: isPack
            ? 'Returns as Sealed Pack — Rip, Regrade, or Sell Sealed'
            : `Returns as Raw Card (${item.condition}) — Regrade or Sell Ungraded`,
        },
      ],
      confirmLabel: 'Confirm Crack Slab',
      onConfirm: () => onCrackSlab(item.id),
    })
  }

  const requestSubmitGrading = (
    itemId: string,
    tier: AceServiceTier,
    labelStyle: AceLabelStyle,
    artPrimary?: string,
    artSecondary?: string,
  ) => {
    const item = shopState.inventory.find((i) => i.id === itemId)
    if (!item) return
    const feeGbp = getAceSubmissionFeeGbp(tier, labelStyle, shopState.upgrades)
    const tierCfg = ACE_TIERS.find((t) => t.id === tier) || ACE_TIERS[0]
    const readyDay = shopState.day + tierCfg.days

    setPendingConfirm({
      title: 'Confirm Stewling Grading Submission',
      subtitle: `${getItemDisplayName(item)} · ${item.setName}`,
      badgeText: labelStyle === 'ace_art' ? 'Stewling Art Slab' : 'Stewling Slab',
      tone: 'grade',
      previewImageUrl:
        (item.sealedFormat === 'etb' ? item.etbArtUrl : undefined) ||
        item.card?.imageUrl ||
        item.packArtUrl,
      previewSealedFormat: item.sealedFormat,
      cashDeltaGbp: -feeGbp,
      currentCashGbp: shopState.cashGbp,
      details: [
        {
          label: 'Submission Type',
          value:
            item.itemType === 'sealed_pack'
              ? item.sealedFormat === 'box'
                ? 'Sealed Booster Box Acrylic Slab'
                : item.sealedFormat === 'etb'
                  ? 'Sealed ETB Acrylic Slab'
                  : 'Sealed Booster Pack Slab'
              : 'Card Slab',
        },
        { label: 'Service Tier', value: `${tierCfg.label} (${tierCfg.days}d)` },
        { label: 'Expected Return', value: `Day ${readyDay}` },
      ],
      confirmLabel: `Confirm Submission (${formatGbp(feeGbp)})`,
      onConfirm: () => onSubmitGrading(itemId, tier, labelStyle, artPrimary, artSecondary),
    })
  }

  const requestQuickSell = (itemId: string) => {
    const item = shopState.inventory.find((i) => i.id === itemId)
    if (!item) return
    const marketVal = getItemCurrentValueGbp(item, shopState)
    const payout = getQuickSellValueGbp(item, shopState)
    setPendingConfirm({
      title: 'Confirm Instant Quick-Sell',
      subtitle: `${getItemDisplayName(item)}${item.grade ? ` (Stewling ${item.grade.score})` : ''}`,
      badgeText: 'Instant 72% Cash Buyback',
      tone: 'sell',
      previewImageUrl:
        (item.sealedFormat === 'etb' ? item.etbArtUrl : undefined) ||
        item.card?.imageUrl ||
        item.packArtUrl,
      previewSealedFormat: item.sealedFormat,
      cashDeltaGbp: payout,
      currentCashGbp: shopState.cashGbp,
      details: [
        { label: 'Est. Market Value', value: formatGbp(marketVal) },
        { label: 'Total Paid', value: formatGbp(item.purchasePriceGbp) },
      ],
      confirmLabel: `Confirm Quick-Sell (+${formatGbp(payout)})`,
      onConfirm: () => onQuickSell(itemId),
    })
  }

  const requestBulkQuickSell = () => {
    const lowCards = shopState.inventory.filter(
      (i) =>
        i.status === 'inventory' &&
        i.itemType === 'raw_card' &&
        getItemCurrentValueGbp(i, shopState) <= 1.0,
    )
    if (lowCards.length === 0) return
    const totalPayout = roundGbp(
      lowCards.reduce((sum, it) => sum + getQuickSellValueGbp(it, shopState), 0),
    )
    setPendingConfirm({
      title: 'Confirm Bulk Quick-Sell',
      subtitle: `Sell ${lowCards.length} low-value raw singles (≤£1.00 each)`,
      badgeText: `${lowCards.length} Cards`,
      tone: 'sell',
      cashDeltaGbp: totalPayout,
      currentCashGbp: shopState.cashGbp,
      details: [
        { label: 'Cards Sold', value: `${lowCards.length} raw cards` },
        { label: 'Buyback Rate', value: '72% instant cash' },
      ],
      confirmLabel: `Confirm Bulk Sell (+${formatGbp(totalPayout)})`,
      onConfirm: onBulkQuickSellJunk,
    })
  }

  const requestUnlistItem = (itemId: string) => {
    const item = shopState.inventory.find((i) => i.id === itemId)
    if (!item) return
    setPendingConfirm({
      title: 'Confirm Remove Listing',
      subtitle: `Move ${getItemDisplayName(item)} back to your Vault`,
      badgeText: 'Return to Vault',
      tone: 'neutral',
      previewImageUrl: item.card?.imageUrl || item.packArtUrl,
      cashDeltaGbp: 0,
      currentCashGbp: shopState.cashGbp,
      details: [
        { label: 'Current Asking Price', value: formatGbp(item.askingPriceGbp || 0) },
        { label: 'Destination', value: 'My Vault (free)' },
      ],
      confirmLabel: 'Confirm Unlist',
      onConfirm: () => onUnlistItem(itemId),
    })
  }

  const requestRespondOffer = (offerId: string, action: 'accept' | 'decline') => {
    const offer = shopState.offers.find((o) => o.id === offerId)
    if (!offer) return
    const item = shopState.inventory.find((i) => i.id === offer.inventoryItemId)
    if (!item) return
    const itemName = `${getItemDisplayName(item)}${item.grade ? ` (Stewling ${item.grade.score})` : ''}`

    if (action === 'accept') {
      setPendingConfirm({
        title: 'Confirm Accept Buyer Offer',
        subtitle: `${offer.buyerName} wants to buy ${itemName}`,
        badgeText: 'Instant Offer Sale',
        tone: 'sell',
        previewImageUrl: item.card?.imageUrl || item.packArtUrl,
        cashDeltaGbp: offer.offerPriceGbp,
        currentCashGbp: shopState.cashGbp,
        details: [
          { label: 'Buyer', value: offer.buyerName },
          { label: 'Your Asking Price', value: formatGbp(offer.askingPriceGbp) },
          { label: 'Total Paid', value: formatGbp(item.purchasePriceGbp) },
        ],
        confirmLabel: `Accept Offer (+${formatGbp(offer.offerPriceGbp)})`,
        onConfirm: () => onRespondOffer(offerId, 'accept'),
      })
    } else {
      setPendingConfirm({
        title: 'Confirm Decline Buyer Offer',
        subtitle: `Decline ${offer.buyerName}'s ${formatGbp(offer.offerPriceGbp)} offer`,
        badgeText: 'Keep Listed',
        tone: 'neutral',
        previewImageUrl: item.card?.imageUrl || item.packArtUrl,
        cashDeltaGbp: 0,
        currentCashGbp: shopState.cashGbp,
        details: [
          { label: 'Item', value: itemName },
          { label: 'Status', value: 'Remains listed in Display Case' },
        ],
        confirmLabel: 'Confirm Decline',
        onConfirm: () => onRespondOffer(offerId, 'decline'),
      })
    }
  }

  const requestBuyUpgrade = (key: keyof ShopUpgradesState) => {
    const cfg = SHOP_UPGRADE_CONFIGS.find((u) => u.key === key)
    if (!cfg) return
    const curLvl = shopState.upgrades[key]
    if (curLvl >= cfg.maxLevel) return
    const cost = cfg.costs[curLvl]

    setPendingConfirm({
      title: 'Confirm Shop Upgrade',
      subtitle: `${cfg.name} → Lv.${curLvl + 1}`,
      badgeText: cfg.levelLabels[curLvl + 1],
      tone: 'buy',
      cashDeltaGbp: -cost,
      currentCashGbp: shopState.cashGbp,
      details: [
        { label: 'Current Level', value: cfg.levelLabels[curLvl] },
        { label: 'Unlocked Perk', value: cfg.levelLabels[curLvl + 1] },
      ],
      confirmLabel: `Confirm Upgrade (${formatGbp(cost)})`,
      onConfirm: () => onBuyUpgrade(key),
    })
  }

  return (
    <div className="shop-shell">
      {toastMessage && <div className="shop-toast-bar">{toastMessage}</div>}

      {/* Main 4-Tab Shop Navigation */}
      <nav className="shop-nav-tabs" aria-label="Card Shop sections">
        <button
          type="button"
          className={`shop-nav-tab ${activeTab === 'buy' ? 'active' : ''}`}
          onClick={() => onChangeTab('buy')}
        >
          <ShoppingBag size={16} />
          <span>Buy &amp; Wholesale</span>
        </button>

        <button
          type="button"
          className={`shop-nav-tab ${activeTab === 'vault' ? 'active' : ''}`}
          onClick={() => onChangeTab('vault')}
        >
          <Package size={16} />
          <span>My Vault</span>
          {vaultCount > 0 && <em className="shop-tab-pill tabular-nums">{vaultCount}</em>}
        </button>

        <button
          type="button"
          className={`shop-nav-tab ${activeTab === 'grading' ? 'active' : ''}`}
          onClick={() => onChangeTab('grading')}
        >
          <Award size={16} />
          <span>Stewling Grading</span>
          {readyGradesCount > 0 ? (
            <em className="shop-tab-pill is-alert tabular-nums">{readyGradesCount} Ready!</em>
          ) : activeGradesCount > 0 ? (
            <em className="shop-tab-pill tabular-nums">{activeGradesCount}</em>
          ) : null}
        </button>

        <button
          type="button"
          className={`shop-nav-tab ${activeTab === 'sell' ? 'active' : ''}`}
          onClick={() => onChangeTab('sell')}
        >
          <Store size={16} />
          <span>Display Case &amp; Sales</span>
          {pendingOffersCount > 0 ? (
            <em className="shop-tab-pill is-alert tabular-nums">{pendingOffersCount} Offers</em>
          ) : listedCount > 0 ? (
            <em className="shop-tab-pill tabular-nums">{listedCount}</em>
          ) : null}
        </button>
      </nav>

      {/* Active Tab Content */}
      {activeTab === 'buy' && (
        <ShopMarketTab
          shopState={shopState}
          allSets={allSets}
          counterLoading={counterLoading}
          onBuySealed={requestBuySealed}
          onBuyCounter={requestBuyCounter}
          onHaggleCounter={onHaggleCounter}
        />
      )}

      {activeTab === 'vault' && (
        <ShopVaultTab
          shopState={shopState}
          onRipSealedPack={requestRipVaultPack}
          onOpenSealedBundle={requestOpenSealedBundle}
          onSendToGrading={handleOpenGradeForItem}
          onCrackSlab={requestCrackSlab}
          onOpenListModal={(it) => setListingItem(it)}
          onQuickSell={requestQuickSell}
          onBulkQuickSellJunk={requestBulkQuickSell}
          onInspectCard={onInspectCard}
          onGoToBuy={() => onChangeTab('buy')}
        />
      )}

      {activeTab === 'grading' && (
        <ShopGradingTab
          shopState={shopState}
          preselectedItemId={preselectedGradeId}
          onClearPreselected={() => setPreselectedGradeId(null)}
          onSubmitOrder={requestSubmitGrading}
          onRevealOrder={onRevealOrder}
        />
      )}

      {activeTab === 'sell' && (
        <ShopSellTab
          shopState={shopState}
          onOpenListModal={(it) => setListingItem(it)}
          onUnlistItem={requestUnlistItem}
          onQuickSell={requestQuickSell}
          onRespondOffer={requestRespondOffer}
          onGoToVault={() => onChangeTab('vault')}
        />
      )}

      {/* Modals rendered via portal into document.body so they always sit above top-nav on mobile & desktop */}
      {typeof document !== 'undefined' &&
        createPortal(
          <>
            {upgradesOpen && (
              <ShopUpgradesModal
                shopState={shopState}
                onBuyUpgrade={requestBuyUpgrade}
                onResetShop={onResetShop}
                onClose={onCloseUpgrades}
              />
            )}

            {listingItem && (
              <ListItemModal
                item={listingItem}
                shopState={shopState}
                onConfirmList={onListItem}
                onClose={() => setListingItem(null)}
              />
            )}

            {morningReport && (
              <MorningReportModal
                report={morningReport}
                onClose={onCloseMorningReport}
                onJumpToTab={onChangeTab}
              />
            )}

            {revealedSlabItem && revealedSlabItem.grade && (
              <GradeRevealModal
                item={revealedSlabItem}
                shopState={shopState}
                onClose={onCloseGradeReveal}
                onListNow={(id) => {
                  const target = shopState.inventory.find((i) => i.id === id)
                  if (target) setListingItem(target)
                }}
                onCrackNow={(it) => requestCrackSlab(it)}
              />
            )}

            {pendingConfirm && (
              <ShopConfirmModal
                confirm={pendingConfirm}
                onCancel={() => setPendingConfirm(null)}
              />
            )}
          </>,
          document.body,
        )}
    </div>
  )
}
