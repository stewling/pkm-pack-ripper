import { useMemo, useState } from 'react'
import {
  Flame,
  Handshake,
  Package,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import type { BoosterSetOption } from '../../lib/seriesCatalog'
import { formatGbp } from '../../lib/currency'
import { getStaticFactoryFoilUrls, hashStringToSeed } from '../../lib/foilNormalMap'
import {
  getOfficialShopSets,
  getSealedPackUnitPriceGbp,
  roundGbp,
} from '../../lib/shopEngine'
import type { ShopSaveState } from '../../types/shop'
import { normalizeLegacyGradingText } from '../../lib/shopStorage'
import { PokemonCardView } from '../PokemonCardView'
import { AceSlabView } from './AceSlabView'

interface ShopMarketTabProps {
  shopState: ShopSaveState
  allSets: BoosterSetOption[]
  counterLoading: boolean
  onBuySealed: (setOption: BoosterSetOption, qty: 1 | 9 | 36, ripImmediately?: boolean) => void
  onBuyCounter: (listingId: string) => void
  onHaggleCounter: (listingId: string) => void
}

type FormatFilter = 'all' | 'singles' | 'etbs' | 'boxes'

export function ShopMarketTab({
  shopState,
  allSets,
  counterLoading,
  onBuySealed,
  onBuyCounter,
  onHaggleCounter,
}: ShopMarketTabProps) {
  const [subView, setSubView] = useState<'sealed' | 'counter'>('sealed')
  const [formatFilter, setFormatFilter] = useState<FormatFilter>('all')
  const [affordableOnly, setAffordableOnly] = useState(false)

  const officialSets = useMemo(() => getOfficialShopSets(allSets), [allSets])
  const setById = useMemo(() => new Map(officialSets.map((s) => [s.id, s])), [officialSets])

  const stockItems = useMemo(() => shopState.dailyDistributorStock || [], [shopState.dailyDistributorStock])

  const formatCounts = useMemo(() => {
    let singles = 0
    let etbs = 0
    let boxes = 0
    for (const s of stockItems) {
      if (s.singlePacksLeft > 0) singles += 1
      if (s.etbsLeft > 0) etbs += 1
      if (s.boxesLeft > 0) boxes += 1
    }
    return { all: stockItems.length, singles, etbs, boxes }
  }, [stockItems])

  const visibleStock = useMemo(() => {
    return stockItems.filter((item) => {
      const setOpt = setById.get(item.setId)
      if (!setOpt) return false

      if (formatFilter === 'singles' && item.singlePacksLeft <= 0) return false
      if (formatFilter === 'etbs' && item.etbsLeft <= 0) return false
      if (formatFilter === 'boxes' && item.boxesLeft <= 0) return false

      if (affordableOnly) {
        const { unitPriceGbp } = getSealedPackUnitPriceGbp(setOpt, shopState)
        const minAffordable =
          (item.singlePacksLeft > 0 && unitPriceGbp <= shopState.cashGbp) ||
          (item.etbsLeft > 0 && roundGbp(unitPriceGbp * 9 * 0.97) <= shopState.cashGbp) ||
          (item.boxesLeft > 0 && roundGbp(unitPriceGbp * 36 * 0.94) <= shopState.cashGbp)
        if (!minAffordable) return false
      }
      return true
    })
  }, [stockItems, setById, formatFilter, affordableOnly, shopState])

  const availableCounterCount = shopState.dailyCounter.filter((l) => !l.sold).length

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
            <Package size={14} /> Sealed Distributor ({stockItems.length} Sets Today)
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
              <button
                type="button"
                className={formatFilter === 'all' ? 'active' : ''}
                onClick={() => setFormatFilter('all')}
              >
                All ({formatCounts.all})
              </button>
              <button
                type="button"
                className={formatFilter === 'singles' ? 'active' : ''}
                onClick={() => setFormatFilter('singles')}
              >
                1 Pack ({formatCounts.singles})
              </button>
              <button
                type="button"
                className={formatFilter === 'etbs' ? 'active' : ''}
                onClick={() => setFormatFilter('etbs')}
              >
                ETB ({formatCounts.etbs})
              </button>
              <button
                type="button"
                className={formatFilter === 'boxes' ? 'active' : ''}
                onClick={() => setFormatFilter('boxes')}
              >
                Box ({formatCounts.boxes})
              </button>
            </div>
            <label className="shop-affordable-check">
              <input
                type="checkbox"
                checked={affordableOnly}
                onChange={(e) => setAffordableOnly(e.target.checked)}
              />
              <span>Affordable only</span>
            </label>
          </div>
        )}
      </div>

      {subView === 'sealed' ? (
        <section className="shop-distributor-section">
          <div className="shop-section-heading">
            <h3>
              <Package size={15} /> Day {shopState.day} UK Distributor Allocation ({stockItems.length}{' '}
              Sets)
            </h3>
            <span>
              Mostly latest in-print releases + random older reprints &amp; warehouse finds. Stock
              &amp; formats rotate every End Day!
            </span>
          </div>

          {visibleStock.length === 0 ? (
            <div className="shop-empty-state">
              <Package size={26} />
              <h3>No Matching Distributor Stock</h3>
              <p>Try switching the format filter or click End Day for a fresh distributor drop.</p>
            </div>
          ) : (
            <div className="shop-alloc-grid">
              {visibleStock.map((alloc) => {
                const setOpt = setById.get(alloc.setId)
                if (!setOpt) return null

                const { unitPriceGbp, baseTodayGbp } = getSealedPackUnitPriceGbp(setOpt, shopState)
                const singleCost = unitPriceGbp
                const etbCost = roundGbp(unitPriceGbp * 9 * 0.97)
                const boxCost = roundGbp(unitPriceGbp * 36 * 0.94)
                const isSoldOut =
                  alloc.singlePacksLeft <= 0 && alloc.etbsLeft <= 0 && alloc.boxesLeft <= 0

                const tagClass =
                  alloc.allocationTag === 'New Wave'
                    ? 'tag-new'
                    : alloc.allocationTag === 'In Print'
                      ? 'tag-print'
                      : alloc.allocationTag === 'Reprint Wave'
                        ? 'tag-reprint'
                        : 'tag-vintage'

                return (
                  <div
                    key={alloc.setId}
                    className={`shop-alloc-card ${alloc.discountPct > 0 ? 'has-deal' : ''} ${isSoldOut ? 'is-soldout' : ''}`}
                  >
                    <div className="shop-alloc-header">
                      <span className={`alloc-wave-pill ${tagClass}`}>{alloc.allocationTag}</span>
                      {alloc.discountPct > 0 && (
                        <span className="alloc-deal-pill tabular-nums">
                          -{Math.round(alloc.discountPct * 100)}% DEAL
                        </span>
                      )}
                    </div>

                    <div className="shop-alloc-top">
                      <div className="shop-alloc-pack-wrap">
                        <img src={setOpt.officialPackArtUrl} alt={setOpt.name} loading="lazy" />
                        {(() => {
                          const foil = getStaticFactoryFoilUrls(hashStringToSeed(setOpt.id))
                          if (!foil) return null
                          return (
                            <>
                              <img
                                src={foil.bumpUrl}
                                alt=""
                                aria-hidden="true"
                                className="factory-foil-static-bump is-shelf"
                              />
                              <img
                                src={foil.specUrl}
                                alt=""
                                aria-hidden="true"
                                className="factory-foil-static-spec is-shelf"
                              />
                            </>
                          )
                        })()}
                      </div>
                      <div className="shop-alloc-title-col">
                        {setOpt.logoUrl && (
                          <img
                            src={setOpt.logoUrl}
                            alt={setOpt.name}
                            className="shop-alloc-logo"
                            loading="lazy"
                          />
                        )}
                        <strong>{setOpt.name}</strong>
                        <span className="shop-alloc-unit tabular-nums">
                          {formatGbp(unitPriceGbp)}/pack
                          {alloc.discountPct > 0 && (
                            <em className="deal-was"> {formatGbp(baseTodayGbp)}</em>
                          )}
                        </span>
                      </div>
                    </div>

                    <div className="shop-alloc-formats">
                      {/* Single Packs Row */}
                      {alloc.singlePacksLeft > 0 && (
                        <div className="alloc-format-row">
                          <div className="alloc-format-info tabular-nums">
                            <strong>1 Pack · {formatGbp(singleCost)}</strong>
                            <span>{alloc.singlePacksLeft} left today</span>
                          </div>
                          <div className="alloc-format-btns">
                            <button
                              type="button"
                              className="btn-primary shop-sm-btn"
                              disabled={shopState.cashGbp < singleCost}
                              onClick={() => onBuySealed(setOpt, 1, true)}
                            >
                              <ShoppingBag size={12} /> Buy &amp; Rip
                            </button>
                            <button
                              type="button"
                              className="btn-ghost shop-sm-btn"
                              disabled={shopState.cashGbp < singleCost}
                              onClick={() => onBuySealed(setOpt, 1, false)}
                              title="Store sealed in your Vault to resell or send to Stewling Grading"
                            >
                              Keep Sealed
                            </button>
                          </div>
                        </div>
                      )}

                      {/* ETB (9 Packs) Row — only if set has a real official ETB box */}
                      {alloc.etbsLeft > 0 && setOpt.etbArtUrl && (
                        <div className="alloc-format-row is-etb">
                          <div className="alloc-format-info tabular-nums">
                            <strong>ETB (9) · {formatGbp(etbCost)}</strong>
                            <span>
                              {alloc.etbsLeft} {alloc.etbsLeft === 1 ? 'ETB' : 'ETBs'} left · -3%
                            </span>
                          </div>
                          <div className="alloc-format-btns">
                            <button
                              type="button"
                              className="btn-primary shop-sm-btn"
                              disabled={shopState.cashGbp < etbCost}
                              onClick={() => onBuySealed(setOpt, 9, true)}
                              title="Buy ETB and open immediately into 9 individual Booster Packs"
                            >
                              <ShoppingBag size={12} /> Rip (9)
                            </button>
                            <button
                              type="button"
                              className="btn-ghost shop-sm-btn"
                              disabled={shopState.cashGbp < etbCost}
                              onClick={() => onBuySealed(setOpt, 9, false)}
                              title="Keep as a Sealed ETB in your Vault to resell, grade, or open later"
                            >
                              Keep Sealed
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Booster Box (36 Packs) Row — only if set has a real Booster Box */}
                      {alloc.boxesLeft > 0 && setOpt.hasBoosterBox && (
                        <div className="alloc-format-row is-box">
                          <div className="alloc-format-info tabular-nums">
                            <strong>Booster Box (36) · {formatGbp(boxCost)}</strong>
                            <span>
                              LIMITED: {alloc.boxesLeft}{' '}
                              {alloc.boxesLeft === 1 ? 'Box' : 'Boxes'} left · -6%
                            </span>
                          </div>
                          <div className="alloc-format-btns">
                            <button
                              type="button"
                              className="btn-primary shop-sm-btn"
                              disabled={shopState.cashGbp < boxCost}
                              onClick={() => onBuySealed(setOpt, 36, true)}
                              title="Buy Booster Box and break seal into 36 individual Booster Packs"
                            >
                              <ShoppingBag size={12} /> Rip (36)
                            </button>
                            <button
                              type="button"
                              className="btn-ghost shop-sm-btn"
                              disabled={shopState.cashGbp < boxCost}
                              onClick={() => onBuySealed(setOpt, 36, false)}
                              title="Keep as a Sealed Booster Box in your Vault to resell, grade, or open later"
                            >
                              Keep Sealed
                            </button>
                          </div>
                        </div>
                      )}

                      {isSoldOut && (
                        <div className="shop-sold-banner">Allocation Sold Out — Restocks Tomorrow</div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>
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
                      <span className={`shop-tag-pill ${diffPct <= -5 ? 'is-deal' : ''}`}>
                        {normalizeLegacyGradingText(listing.tag)}
                      </span>
                      <span className="shop-cond-pill">
                        {listing.grade ? `STW ${listing.grade.score}` : listing.condition}
                      </span>
                    </div>

                    <div className="shop-counter-visual">
                      {listing.grade ? (
                        <AceSlabView
                          grade={listing.grade}
                          itemType={
                            listing.listingType === 'graded_pack' ? 'graded_pack' : 'graded_card'
                          }
                          title={title}
                          setName={listing.setName}
                          card={listing.card}
                          packArtUrl={listing.packArtUrl}
                          size="sm"
                        />
                      ) : listing.card ? (
                        <div className="clear-toploader">
                          <div className="clear-toploader-slot" aria-hidden="true" />
                          <div className="clear-toploader-inner">
                            <PokemonCardView card={listing.card} size="sm" />
                          </div>
                        </div>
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
