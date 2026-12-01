import { useMemo, useState } from 'react'
import {
  Flame,
  Handshake,
  Package,
  RefreshCw,
  Search,
  ShoppingBag,
  Sparkles,
  Tag,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import type { BoosterSetOption } from '../../lib/seriesCatalog'
import { formatGbp } from '../../lib/currency'
import {
  getOfficialShopSets,
  getSealedPackUnitPriceGbp,
  roundGbp,
} from '../../lib/shopEngine'
import type { ShopSaveState } from '../../types/shop'
import { PokemonCardView } from '../PokemonCardView'
import { AceSlabView } from './AceSlabView'

interface ShopMarketTabProps {
  shopState: ShopSaveState
  allSets: BoosterSetOption[]
  counterLoading: boolean
  onBuySealed: (setOption: BoosterSetOption, qty: 1 | 9 | 36, ripImmediately?: boolean) => void
  onBuyCounter: (listingId: string) => void
  onHaggleCounter: (listingId: string) => void
  onRefreshCounter?: () => void
}

export function ShopMarketTab({
  shopState,
  allSets,
  counterLoading,
  onBuySealed,
  onBuyCounter,
  onHaggleCounter,
}: ShopMarketTabProps) {
  const [subView, setSubView] = useState<'sealed' | 'counter'>('sealed')
  const [buyQty, setBuyQty] = useState<1 | 9 | 36>(1)
  const [search, setSearch] = useState('')
  const [maxPriceOnly, setMaxPriceOnly] = useState(false)

  const officialSets = useMemo(() => getOfficialShopSets(allSets), [allSets])
  const setById = useMemo(() => new Map(officialSets.map((s) => [s.id, s])), [officialSets])

  const filteredSets = useMemo(() => {
    const q = search.trim().toLowerCase()
    const bundleMult = buyQty === 36 ? 0.94 : buyQty === 9 ? 0.97 : 1
    return officialSets.filter((s) => {
      if (q && !s.name.toLowerCase().includes(q) && !s.id.toLowerCase().includes(q)) return false
      if (maxPriceOnly) {
        const { unitPriceGbp } = getSealedPackUnitPriceGbp(s, shopState)
        if (roundGbp(unitPriceGbp * buyQty * bundleMult) > shopState.cashGbp) return false
      }
      return true
    })
  }, [officialSets, search, maxPriceOnly, buyQty, shopState])

  const availableCounterCount = shopState.dailyCounter.filter((l) => !l.sold).length
  const bundleMult = buyQty === 36 ? 0.94 : buyQty === 9 ? 0.97 : 1

  return (
    <div className="shop-tab-pane">
      {/* Daily Market Movers Ticker */}
      {shopState.dailyMovers.length > 0 && (
        <div className="shop-movers-strip">
          <span className="shop-movers-label">
            <Flame size={14} /> Day {shopState.day} Market
          </span>
          <div className="shop-movers-pills">
            {shopState.dailyMovers.map((m) => (
              <span
                key={m.setId}
                className={`market-mover-pill ${m.deltaPct >= 0 ? 'is-up' : 'is-down'}`}
              >
                {m.deltaPct >= 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
                {m.setName} {m.deltaPct >= 0 ? '+' : ''}
                {Math.round(m.deltaPct * 100)}%
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Sub-navigation: Sealed Distributor vs Daily Singles & Slabs Counter */}
      <div className="shop-subbar">
        <div className="segmented-tabs">
          <button
            type="button"
            className={subView === 'sealed' ? 'active' : ''}
            onClick={() => setSubView('sealed')}
          >
            <Package size={14} /> Sealed Distributor ({officialSets.length} Sets)
          </button>
          <button
            type="button"
            className={subView === 'counter' ? 'active' : ''}
            onClick={() => setSubView('counter')}
          >
            <Sparkles size={14} /> Daily Singles &amp; Slabs ({availableCounterCount})
          </button>
        </div>

        {subView === 'sealed' && (
          <div className="shop-market-tools">
            <div className="pack-qty-toggle">
              {([1, 9, 36] as const).map((q) => (
                <button
                  key={q}
                  type="button"
                  className={buyQty === q ? 'active' : ''}
                  onClick={() => setBuyQty(q)}
                >
                  {q === 1 ? '1 Pack' : q === 9 ? 'ETB (9)' : 'Box (36)'}
                </button>
              ))}
            </div>
            <label className="shop-affordable-check">
              <input
                type="checkbox"
                checked={maxPriceOnly}
                onChange={(e) => setMaxPriceOnly(e.target.checked)}
              />
              <span>Affordable only</span>
            </label>
            <div className="set-search-box shop-search">
              <Search size={14} />
              <input
                type="text"
                placeholder="Search official sets..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        )}
      </div>

      {subView === 'sealed' ? (
        <>
          {/* Daily Distributor Deals */}
          {shopState.dailyDeals.length > 0 && !search.trim() && (
            <section className="shop-deals-section">
              <div className="shop-section-heading">
                <h3>
                  <Tag size={15} /> Today&apos;s Distributor Deals
                </h3>
                <span>Discounted sealed stock refreshes on End Day</span>
              </div>
              <div className="shop-deals-grid">
                {shopState.dailyDeals.map((deal) => {
                  const setOpt = setById.get(deal.setId)
                  if (!setOpt) return null
                  const { unitPriceGbp, baseTodayGbp } = getSealedPackUnitPriceGbp(setOpt, shopState)
                  const totalCost = roundGbp(unitPriceGbp * buyQty * bundleMult)
                  const canAfford = shopState.cashGbp >= totalCost && deal.stockLeft > 0
                  return (
                    <div key={deal.setId} className="shop-deal-card">
                      <div className="shop-deal-art">
                        <img src={setOpt.officialPackArtUrl} alt={setOpt.name} loading="lazy" />
                        <span className="shop-deal-badge">
                          -{Math.round(deal.discountPct * 100)}%
                        </span>
                      </div>
                      <div className="shop-deal-info">
                        <strong>{setOpt.name}</strong>
                        <div className="shop-deal-prices tabular-nums">
                          <span className="deal-now">{formatGbp(totalCost)}</span>
                          <span className="deal-was">{formatGbp(baseTodayGbp * buyQty)}</span>
                        </div>
                        <span className="shop-deal-stock">
                          {deal.stockLeft > 0 ? `${deal.stockLeft} packs left at deal price` : 'Sold out'}
                        </span>
                        <div className="shop-deal-btns">
                          <button
                            type="button"
                            className="btn-primary shop-sm-btn"
                            disabled={!canAfford}
                            onClick={() => onBuySealed(setOpt, buyQty, buyQty === 1)}
                          >
                            {buyQty === 1 ? 'Buy & Rip' : `Buy ${buyQty}`}
                          </button>
                          {buyQty === 1 && (
                            <button
                              type="button"
                              className="btn-ghost shop-sm-btn"
                              disabled={!canAfford}
                              onClick={() => onBuySealed(setOpt, 1, false)}
                            >
                              Keep Sealed
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>
          )}

          {/* Full Official 150-Set Sealed Catalog (No Stewling Packs!) */}
          <div className="shop-sealed-grid">
            {filteredSets.map((setOpt) => {
              const { unitPriceGbp, dealDiscountPct } = getSealedPackUnitPriceGbp(setOpt, shopState)
              const totalCost = roundGbp(unitPriceGbp * buyQty * bundleMult)
              const canAfford = shopState.cashGbp >= totalCost
              return (
                <div key={setOpt.id} className="shop-sealed-tile">
                  <div className="shop-sealed-top">
                    {setOpt.logoUrl ? (
                      <img src={setOpt.logoUrl} alt={setOpt.name} className="shop-set-logo" loading="lazy" />
                    ) : (
                      <span className="shop-set-title-fallback">{setOpt.name}</span>
                    )}
                  </div>
                  <div className="shop-sealed-pack-wrap">
                    <img src={setOpt.officialPackArtUrl} alt={setOpt.name} loading="lazy" />
                    {dealDiscountPct > 0 && (
                      <span className="shop-deal-badge">-{Math.round(dealDiscountPct * 100)}%</span>
                    )}
                  </div>
                  <div className="shop-sealed-meta">
                    <strong title={setOpt.name}>{setOpt.name}</strong>
                    <div className="shop-sealed-price-row tabular-nums">
                      <span className="shop-price-main">{formatGbp(totalCost)}</span>
                      <span className="shop-price-sub">
                        {buyQty === 1 ? '1 pack' : buyQty === 9 ? 'ETB · -3%' : 'Box · -6%'}
                      </span>
                    </div>
                    <div className="shop-tile-actions">
                      <button
                        type="button"
                        className="btn-primary shop-sm-btn"
                        disabled={!canAfford}
                        onClick={() => onBuySealed(setOpt, buyQty, buyQty === 1)}
                      >
                        <ShoppingBag size={13} />
                        {buyQty === 1 ? 'Buy & Rip' : `Buy ${buyQty}`}
                      </button>
                      {buyQty === 1 && (
                        <button
                          type="button"
                          className="btn-ghost shop-sm-btn"
                          disabled={!canAfford}
                          onClick={() => onBuySealed(setOpt, 1, false)}
                          title="Store sealed in your Vault to resell or send to Stewling Grading"
                        >
                          Vault
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </>
      ) : (
        <div className="shop-counter-section">
          <div className="shop-section-heading">
            <h3>Local Singles &amp; Stewling Slabs Trade Counter — Day {shopState.day}</h3>
            <span>Spot underpriced Binder Finds, flip Stewling Slabs, or haggle before buying!</span>
          </div>

          {counterLoading && shopState.dailyCounter.length === 0 ? (
            <div className="sets-loading-box">
              <RefreshCw size={18} className="spin-icon" />
              <span>Setting out today&apos;s UK trade counter singles &amp; Stewling slabs...</span>
            </div>
          ) : (
            <div className="shop-counter-grid">
              {shopState.dailyCounter.map((listing) => {
                const diffPct = Math.round(
                  ((listing.askingPriceGbp - listing.marketValueGbp) /
                    Math.max(0.1, listing.marketValueGbp)) *
                    100,
                )
                const canAfford = !listing.sold && shopState.cashGbp >= listing.askingPriceGbp
                const title = listing.card?.name || `${listing.setName} Pack`
                return (
                  <div
                    key={listing.id}
                    className={`shop-counter-card ${listing.sold ? 'is-sold' : ''}`}
                  >
                    <div className="shop-counter-badges">
                      <span
                        className={`shop-tag-pill ${diffPct <= -5 ? 'is-deal' : ''}`}
                      >
                        {listing.tag}
                      </span>
                      <span className="shop-cond-pill">
                        {listing.grade ? `STW ${listing.grade.score}` : listing.condition}
                      </span>
                    </div>

                    <div className="shop-counter-visual">
                      {listing.grade ? (
                        <AceSlabView
                          grade={listing.grade}
                          itemType={listing.listingType === 'graded_pack' ? 'graded_pack' : 'graded_card'}
                          title={title}
                          setName={listing.setName}
                          card={listing.card}
                          packArtUrl={listing.packArtUrl}
                          size="sm"
                        />
                      ) : listing.card ? (
                        <PokemonCardView card={listing.card} size="sm" />
                      ) : null}
                    </div>

                    <div className="shop-counter-meta">
                      <strong title={title}>{title}</strong>
                      <span className="shop-counter-seller">
                        {listing.setName} · {listing.sellerName}
                      </span>
                      <div className="shop-counter-pricing tabular-nums">
                        <div>
                          <span className="mini-lbl">Ask Price</span>
                          <strong>{formatGbp(listing.askingPriceGbp)}</strong>
                        </div>
                        <div>
                          <span className="mini-lbl">Est. Value</span>
                          <strong className={diffPct < 0 ? 'roi-pos-text' : ''}>
                            {formatGbp(listing.marketValueGbp)}
                          </strong>
                        </div>
                      </div>

                      {listing.sold ? (
                        <div className="shop-sold-banner">Purchased! Added to Vault</div>
                      ) : (
                        <div className="shop-tile-actions">
                          <button
                            type="button"
                            className="btn-primary shop-sm-btn"
                            disabled={!canAfford}
                            onClick={() => onBuyCounter(listing.id)}
                          >
                            Buy {formatGbp(listing.askingPriceGbp)}
                          </button>
                          <button
                            type="button"
                            className="btn-ghost shop-sm-btn"
                            disabled={listing.haggled}
                            onClick={() => onHaggleCounter(listing.id)}
                            title="Try haggling 10% off the seller's asking price"
                          >
                            <Handshake size={13} />
                            {listing.haggled ? 'Haggled' : 'Haggle'}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
