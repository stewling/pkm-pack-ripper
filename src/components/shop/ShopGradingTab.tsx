import { useEffect, useMemo, useState } from 'react'
import { Award, CheckCircle2, Clock, Package, Sparkles } from 'lucide-react'
import { formatGbp } from '../../lib/currency'
import { extractPackArtworkAmbient } from '../../lib/ambientColor'
import {
  ACE_ART_LABEL_FEE_GBP,
  ACE_TIERS,
  getAceGradeMultiplier,
  getAceSubmissionFeeGbp,
  getItemCurrentValueGbp,
  getItemDisplayName,
  roundGbp,
} from '../../lib/shopEngine'
import type { AceLabelStyle, AceServiceTier, ShopSaveState } from '../../types/shop'

interface ShopGradingTabProps {
  shopState: ShopSaveState
  preselectedItemId: string | null
  onClearPreselected: () => void
  onSubmitOrder: (
    itemId: string,
    tier: AceServiceTier,
    labelStyle: AceLabelStyle,
    artPrimary?: string,
    artSecondary?: string,
  ) => void
  onRevealOrder: (orderId: string) => void
}

export function ShopGradingTab({
  shopState,
  preselectedItemId,
  onClearPreselected,
  onSubmitOrder,
  onRevealOrder,
}: ShopGradingTabProps) {
  const eligibleItems = useMemo(
    () =>
      shopState.inventory
        .filter(
          (i) =>
            i.status === 'inventory' &&
            (i.itemType === 'raw_card' || i.itemType === 'sealed_pack'),
        )
        .sort(
          (a, b) => getItemCurrentValueGbp(b, shopState) - getItemCurrentValueGbp(a, shopState),
        ),
    [shopState],
  )

  const [selectedId, setSelectedId] = useState<string>(
    preselectedItemId || eligibleItems[0]?.id || '',
  )
  const [tier, setTier] = useState<AceServiceTier>('economy')
  const [labelStyle, setLabelStyle] = useState<AceLabelStyle>('ace_art')
  const [artColors, setArtColors] = useState<{ primary: string; secondary: string }>({
    primary: '#6366f1',
    secondary: '#ec4899',
  })

  useEffect(() => {
    if (preselectedItemId) {
      setSelectedId(preselectedItemId)
      onClearPreselected()
    } else if (!eligibleItems.some((i) => i.id === selectedId)) {
      setSelectedId(eligibleItems[0]?.id || '')
    }
  }, [preselectedItemId, eligibleItems, selectedId, onClearPreselected])

  const selectedItem = useMemo(
    () => eligibleItems.find((i) => i.id === selectedId) || null,
    [eligibleItems, selectedId],
  )

  useEffect(() => {
    let active = true
    const url =
      (selectedItem?.sealedFormat === 'etb' ? selectedItem.etbArtUrl : undefined) ||
      selectedItem?.packArtUrl ||
      selectedItem?.card?.imageUrl
    if (!url) return
    void extractPackArtworkAmbient(url).then((palette) => {
      if (!active || !palette) return
      setArtColors({ primary: palette.primary, secondary: palette.secondary })
    })
    return () => {
      active = false
    }
  }, [selectedItem])

  const readyOrders = useMemo(
    () => shopState.gradingOrders.filter((o) => o.status === 'ready_to_reveal'),
    [shopState.gradingOrders],
  )
  const inProgressOrders = useMemo(
    () => shopState.gradingOrders.filter((o) => o.status === 'in_progress'),
    [shopState.gradingOrders],
  )

  const feeGbp = getAceSubmissionFeeGbp(tier, labelStyle, shopState.upgrades)
  const canAfford = Boolean(selectedItem) && shopState.cashGbp >= feeGbp
  const rawVal = selectedItem ? getItemCurrentValueGbp(selectedItem, shopState) : 0
  const estAce9 = selectedItem
    ? roundGbp(
        selectedItem.baseMarketGbp *
          getAceGradeMultiplier(selectedItem.itemType, 9, labelStyle),
      )
    : 0
  const estAce10 = selectedItem
    ? roundGbp(
        selectedItem.baseMarketGbp *
          getAceGradeMultiplier(selectedItem.itemType, 10, labelStyle),
      )
    : 0

  return (
    <div className="shop-tab-pane">
      {/* Ready to Reveal Stewling Grading Returns */}
      {readyOrders.length > 0 && (
        <section className="ace-ready-section">
          <div className="shop-section-heading">
            <h3>
              <CheckCircle2 size={16} /> Ready to Reveal — Stewling Slabs Delivered ({readyOrders.length})
            </h3>
            <span>Crack open your Stewling Grading returns to see your subgrades &amp; final scores!</span>
          </div>
          <div className="ace-orders-grid">
            {readyOrders.map((order) => (
              <div key={order.id} className="ace-order-card is-ready">
                <img src={order.previewImageUrl} alt={order.itemName} className="ace-order-thumb" />
                <div className="ace-order-meta">
                  <span className="ace-ready-pill">READY TO REVEAL</span>
                  <strong>{order.itemName}</strong>
                  <span>
                    {order.setName} ·{' '}
                    {order.labelStyle === 'ace_art' ? 'Stewling Art Slab' : 'Stewling Slab'}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => onRevealOrder(order.id)}
                >
                  <Sparkles size={14} /> Reveal Grade
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* New Submission Builder */}
      <section className="ace-submit-panel">
        <div className="shop-section-heading">
          <h3>
            <Award size={16} /> Stewling Grading — Submit Cards &amp; Sealed Booster Packs
          </h3>
          <span>
            Grade raw singles or mint sealed packs into Stewling Slabs or colourful Stewling Art
            Slabs with art-matched glowing borders!
          </span>
        </div>

        {eligibleItems.length === 0 ? (
          <div className="shop-empty-state">
            <Package size={26} />
            <h3>No Ungraded Cards or Sealed Packs in Vault</h3>
            <p>
              Buy sealed packs, rip cards, or pick up NM singles from the Trade Counter to send to
              Stewling Grading.
            </p>
          </div>
        ) : (
          <div className="ace-submit-layout">
            {/* Left: Eligible Vault Item Picker */}
            <div className="ace-picker-col">
              <span className="ace-col-label">
                1. Choose Card or Sealed Pack ({eligibleItems.length})
              </span>
              <div className="ace-eligible-list">
                {eligibleItems.slice(0, 40).map((item) => {
                  const val = getItemCurrentValueGbp(item, shopState)
                  const active = item.id === selectedId
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`ace-eligible-row ${active ? 'active' : ''}`}
                      onClick={() => setSelectedId(item.id)}
                    >
                      <img
                        src={
                          (item.sealedFormat === 'etb' ? item.etbArtUrl : undefined) ||
                          item.card?.lowImageUrl ||
                          item.card?.imageUrl ||
                          item.packArtUrl
                        }
                        alt={getItemDisplayName(item)}
                      />
                      <div className="ace-eligible-info">
                        <strong>{getItemDisplayName(item)}</strong>
                        <span>
                          {item.setName} ·{' '}
                          {item.itemType === 'sealed_pack'
                            ? item.sealedFormat === 'box'
                              ? 'Sealed Box (36)'
                              : item.sealedFormat === 'etb'
                                ? 'Sealed ETB (9)'
                                : 'Sealed Pack'
                            : item.condition}
                        </span>
                      </div>
                      <strong className="tabular-nums">{formatGbp(val)}</strong>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Right: Tier, Label Style & ROI Preview */}
            <div className="ace-config-col">
              <span className="ace-col-label">2. Choose Stewling Slab Style</span>
              <div className="ace-label-grid">
                <button
                  type="button"
                  className={`ace-choice-card ${labelStyle === 'standard' ? 'active' : ''}`}
                  onClick={() => setLabelStyle('standard')}
                >
                  <div className="ace-label-swatch is-std">STEWLING · SLAB</div>
                  <strong>Stewling Slab</strong>
                  <span>Included · Classic dark metallic slab</span>
                </button>

                <button
                  type="button"
                  className={`ace-choice-card ${labelStyle === 'ace_art' ? 'active' : ''}`}
                  onClick={() => setLabelStyle('ace_art')}
                >
                  <div
                    className="ace-label-swatch is-art"
                    style={{
                      background: `linear-gradient(125deg, ${artColors.primary}, ${artColors.secondary}, #22d3ee)`,
                    }}
                  >
                    STEWLING · ART SLAB
                  </div>
                  <strong>
                    Stewling Art Slab (
                    {shopState.upgrades.aceTradeLevel >= 2
                      ? 'FREE!'
                      : `+${formatGbp(ACE_ART_LABEL_FEE_GBP)}`}
                    )
                  </strong>
                  <span>Vibrant art-matched header &amp; colourful border · +8%–12% on 9/10s</span>
                </button>
              </div>

              <span className="ace-col-label">3. Choose Turnaround Tier</span>
              <div className="ace-tier-grid">
                {ACE_TIERS.map((t) => {
                  const tFee = getAceSubmissionFeeGbp(t.id, labelStyle, shopState.upgrades)
                  return (
                    <button
                      key={t.id}
                      type="button"
                      className={`ace-choice-card ${tier === t.id ? 'active' : ''}`}
                      onClick={() => setTier(t.id)}
                    >
                      <div className="ace-tier-top">
                        <strong>{t.label}</strong>
                        <span className="tabular-nums">{formatGbp(tFee)}</span>
                      </div>
                      <span>
                        {t.days} {t.days === 1 ? 'Day' : 'Days'} · {t.tagline}
                      </span>
                    </button>
                  )
                })}
              </div>

              {selectedItem && (
                <div className="ace-roi-preview tabular-nums">
                  <div>
                    <span>Current Raw/Sealed</span>
                    <strong>{formatGbp(rawVal)}</strong>
                  </div>
                  <div>
                    <span>Est. Stewling 9</span>
                    <strong>{formatGbp(estAce9)}</strong>
                  </div>
                  <div>
                    <span>Est. Stewling 10</span>
                    <strong className="roi-pos-text">{formatGbp(estAce10)}</strong>
                  </div>
                </div>
              )}

              <button
                type="button"
                className="btn-primary ace-submit-cta"
                disabled={!canAfford}
                onClick={() =>
                  selectedItem &&
                  onSubmitOrder(
                    selectedItem.id,
                    tier,
                    labelStyle,
                    artColors.primary,
                    artColors.secondary,
                  )
                }
              >
                <Award size={16} />
                <span>
                  Submit to Stewling Grading — {formatGbp(feeGbp)}
                </span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* In-Progress Orders */}
      {inProgressOrders.length > 0 && (
        <section className="ace-progress-section">
          <div className="shop-section-heading">
            <h3>
              <Clock size={15} /> Currently at Stewling Grading ({inProgressOrders.length})
            </h3>
            <span>End Day to advance turnaround timers</span>
          </div>
          <div className="ace-orders-grid">
            {inProgressOrders.map((order) => {
              const daysLeft = Math.max(1, order.readyDay - shopState.day)
              return (
                <div key={order.id} className="ace-order-card">
                  <img src={order.previewImageUrl} alt={order.itemName} className="ace-order-thumb" />
                  <div className="ace-order-meta">
                    <strong>{order.itemName}</strong>
                    <span>
                      {order.setName} ·{' '}
                      {order.labelStyle === 'ace_art' ? 'Stewling Art Slab' : 'Stewling Slab'}
                    </span>
                    <span className="ace-eta-text">
                      Returns Day {order.readyDay} ({daysLeft} {daysLeft === 1 ? 'day' : 'days'} left)
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}
