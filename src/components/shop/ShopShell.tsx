import { useMemo, useState } from 'react'
import {
  ArrowUpCircle,
  Award,
  Briefcase,
  Coins,
  Package,
  ShoppingBag,
  Store,
  Sun,
  TrendingUp,
} from 'lucide-react'
import type { BoosterSetOption } from '../../lib/seriesCatalog'
import { formatGbp } from '../../lib/currency'
import {
  canWorkTradeShowShift,
  getShopNetWorthGbp,
  getShopRank,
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

interface ShopShellProps {
  shopState: ShopSaveState
  allSets: BoosterSetOption[]
  activeTab: ShopTab
  counterLoading: boolean
  toastMessage: string | null
  morningReport: MorningReport | null
  revealedSlabItem: ShopInventoryItem | null
  onChangeTab: (tab: ShopTab) => void
  onEndDay: () => void
  onWorkShift: () => void
  onBuySealed: (setOption: BoosterSetOption, qty: 1 | 9 | 36, ripImmediately?: boolean) => void
  onBuyCounter: (listingId: string) => void
  onHaggleCounter: (listingId: string) => void
  onRipSealedPack: (item: ShopInventoryItem) => void
  onSubmitGrading: (
    itemId: string,
    tier: AceServiceTier,
    labelStyle: AceLabelStyle,
    artPrimary?: string,
    artSecondary?: string,
  ) => void
  onRevealOrder: (orderId: string) => void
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
  onChangeTab,
  onEndDay,
  onWorkShift,
  onBuySealed,
  onBuyCounter,
  onHaggleCounter,
  onRipSealedPack,
  onSubmitGrading,
  onRevealOrder,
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
  const [upgradesOpen, setUpgradesOpen] = useState(false)
  const [listingItem, setListingItem] = useState<ShopInventoryItem | null>(null)
  const [preselectedGradeId, setPreselectedGradeId] = useState<string | null>(null)

  const netWorthGbp = useMemo(() => getShopNetWorthGbp(shopState), [shopState])
  const rank = useMemo(() => getShopRank(shopState.shopXp), [shopState.shopXp])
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
  const showShiftBailout = useMemo(() => canWorkTradeShowShift(shopState), [shopState])

  const handleOpenGradeForItem = (itemId: string) => {
    setPreselectedGradeId(itemId)
    onChangeTab('grading')
  }

  return (
    <div className="shop-shell">
      {/* Persistent Card Shop HUD */}
      <section className="shop-hud-bar" aria-label="Card Shop Status">
        <div className="shop-hud-stats tabular-nums">
          <div className="shop-hud-stat is-cash">
            <Coins size={16} />
            <div>
              <span>Cash Balance</span>
              <strong>{formatGbp(shopState.cashGbp)}</strong>
            </div>
          </div>
          <div className="shop-hud-stat">
            <TrendingUp size={16} />
            <div>
              <span>Est. Net Worth</span>
              <strong>{formatGbp(netWorthGbp)}</strong>
            </div>
          </div>
          <div className="shop-hud-stat">
            <Store size={16} />
            <div>
              <span>Day {shopState.day}</span>
              <strong>
                Lv.{rank.level} {rank.title}
              </strong>
            </div>
          </div>
        </div>

        <div className="shop-hud-actions">
          {showShiftBailout && (
            <button
              type="button"
              className="btn-ghost shop-shift-btn"
              onClick={onWorkShift}
              title="Low on funds? Work a Weekend Trade Show table shift to earn £25.00 (+1 Day)"
            >
              <Briefcase size={15} /> Trade Show Shift (+£25)
            </button>
          )}
          <button
            type="button"
            className="btn-ghost shop-upgrade-trigger"
            onClick={() => setUpgradesOpen(true)}
          >
            <ArrowUpCircle size={15} /> Upgrades
          </button>
          <button type="button" className="btn-primary shop-end-day-btn" onClick={onEndDay}>
            <Sun size={15} /> End Day {shopState.day} →
          </button>
        </div>
      </section>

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
          <span>ACE Grading Lab</span>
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
          onBuySealed={onBuySealed}
          onBuyCounter={onBuyCounter}
          onHaggleCounter={onHaggleCounter}
        />
      )}

      {activeTab === 'vault' && (
        <ShopVaultTab
          shopState={shopState}
          onRipSealedPack={onRipSealedPack}
          onSendToGrading={handleOpenGradeForItem}
          onOpenListModal={(it) => setListingItem(it)}
          onQuickSell={onQuickSell}
          onBulkQuickSellJunk={onBulkQuickSellJunk}
          onInspectCard={onInspectCard}
          onGoToBuy={() => onChangeTab('buy')}
        />
      )}

      {activeTab === 'grading' && (
        <ShopGradingTab
          shopState={shopState}
          preselectedItemId={preselectedGradeId}
          onClearPreselected={() => setPreselectedGradeId(null)}
          onSubmitOrder={onSubmitGrading}
          onRevealOrder={onRevealOrder}
        />
      )}

      {activeTab === 'sell' && (
        <ShopSellTab
          shopState={shopState}
          onOpenListModal={(it) => setListingItem(it)}
          onUnlistItem={onUnlistItem}
          onQuickSell={onQuickSell}
          onRespondOffer={onRespondOffer}
          onGoToVault={() => onChangeTab('vault')}
        />
      )}

      {/* Modals */}
      {upgradesOpen && (
        <ShopUpgradesModal
          shopState={shopState}
          onBuyUpgrade={onBuyUpgrade}
          onResetShop={onResetShop}
          onClose={() => setUpgradesOpen(false)}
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
        />
      )}
    </div>
  )
}
