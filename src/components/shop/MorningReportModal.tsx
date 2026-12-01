import { Award, CheckCircle2, Mail, Sun, TrendingDown, TrendingUp, X } from 'lucide-react'
import { formatGbp } from '../../lib/currency'
import type { MorningReport } from '../../types/shop'

interface MorningReportModalProps {
  report: MorningReport
  onClose: () => void
  onJumpToTab: (tab: 'buy' | 'vault' | 'grading' | 'sell') => void
}

export function MorningReportModal({ report, onClose, onJumpToTab }: MorningReportModalProps) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel morning-report-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-row">
            <div className="morning-sun-badge">
              <Sun size={20} />
            </div>
            <div>
              <h2>Good Morning — Day {report.toDay}</h2>
              <p>Overnight sales, Stewling Grading deliveries &amp; fresh UK market trends</p>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close morning report">
            <X size={18} />
          </button>
        </div>

        <div className="morning-report-body">
          <div className="morning-kpi-row tabular-nums">
            <div className="morning-kpi-card">
              <CheckCircle2 size={16} />
              <span>Overnight Sales</span>
              <strong>
                {report.outrightSales.length} ({formatGbp(report.totalOvernightRevenueGbp)})
              </strong>
            </div>
            <div className="morning-kpi-card">
              <Mail size={16} />
              <span>New Buyer Offers</span>
              <strong>{report.newOffersCount}</strong>
            </div>
            <div className="morning-kpi-card">
              <Award size={16} />
              <span>Stewling Grades Ready</span>
              <strong>{report.gradesReadyCount}</strong>
            </div>
          </div>

          {report.outrightSales.length > 0 && (
            <div className="morning-section">
              <h3>Sold Overnight</h3>
              <ul className="morning-sales-list tabular-nums">
                {report.outrightSales.map((s, idx) => (
                  <li key={`${s.itemName}_${idx}`}>
                    <div>
                      <strong>{s.itemName}</strong>
                      <span>Bought by {s.buyerName}</span>
                    </div>
                    <div className="morning-sale-nums">
                      <strong>+{formatGbp(s.soldPriceGbp)}</strong>
                      <span className={s.profitGbp >= 0 ? 'roi-pos-text' : 'roi-neg-text'}>
                        {s.profitGbp >= 0 ? '+' : ''}
                        {formatGbp(s.profitGbp)} net
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {report.marketMovers.length > 0 && (
            <div className="morning-section">
              <h3>Today&apos;s UK Market Movers</h3>
              <div className="morning-movers-list">
                {report.marketMovers.map((m) => (
                  <div
                    key={m.setId}
                    className={`market-mover-pill ${m.deltaPct >= 0 ? 'is-up' : 'is-down'}`}
                  >
                    {m.deltaPct >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                    <span>{m.headline}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="morning-actions">
            {report.gradesReadyCount > 0 && (
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  onJumpToTab('grading')
                  onClose()
                }}
              >
                <Award size={15} /> Open Stewling Grading Returns ({report.gradesReadyCount})
              </button>
            )}
            {report.newOffersCount > 0 && (
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  onJumpToTab('sell')
                  onClose()
                }}
              >
                <Mail size={15} /> Review Offers ({report.newOffersCount})
              </button>
            )}
            <button type="button" className="btn-primary" onClick={onClose}>
              Start Day {report.toDay}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
