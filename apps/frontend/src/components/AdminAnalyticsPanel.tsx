import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Calendar,
  Download,
  FileSpreadsheet,
  PieChart,
  TrendingUp,
} from 'lucide-react';
import { adminApi } from '../services/api';
import type { AdminAnalyticsData } from '../types';
import { SlidingTabs } from '../motion/primitives';
import { Badge, Banner, Button, Spinner, type BadgeTone } from '../ui';
import styles from './AdminAnalyticsPanel.module.css';

export const AdminAnalyticsPanel: React.FC = () => {
  const [months, setMonths] = useState(6);
  const [analytics, setAnalytics] = useState<AdminAnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null);

  const [fromDate, setFromDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().slice(0, 10);
  });
  const [toDate, setToDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [exportStatus, setExportStatus] = useState('ALL');
  const [exportingType, setExportingType] = useState<'appointments' | 'transactions' | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const loadAnalytics = async (windowMonths: number) => {
    setLoading(true);
    setError(null);
    try {
      const data = await adminApi.getAnalytics(windowMonths);
      setAnalytics(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load platform analytics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAnalytics(months);
  }, [months]);

  const handleExport = async (type: 'appointments' | 'transactions') => {
    setExportError(null);
    if (fromDate && toDate && fromDate > toDate) {
      setExportError('Start date cannot be after end date.');
      return;
    }
    setExportingType(type);
    try {
      if (type === 'appointments') {
        await adminApi.exportAppointmentsCsv({
          from: fromDate || undefined,
          to: toDate || undefined,
          status: exportStatus,
        });
      } else {
        await adminApi.exportTransactionsCsv({
          from: fromDate || undefined,
          to: toDate || undefined,
        });
      }
    } catch (err: unknown) {
      setExportError(err instanceof Error ? err.message : 'Could not download CSV report');
    } finally {
      setExportingType(null);
    }
  };

  const monthly = analytics?.monthlyRevenue ?? [];
  const specialties = analytics?.topSpecialties ?? [];
  const cancelMetrics = analytics?.cancellationMetrics;

  const maxMonthlyVal = Math.max(
    10000,
    ...monthly.map((m) => Math.max(m.revenuePaise, m.refundPaise)),
  );
  const maxSpecCount = Math.max(1, ...specialties.map((s) => s.appointmentCount));

  const totalRevInWindow = monthly.reduce((acc, m) => acc + m.revenuePaise, 0);
  const totalRefInWindow = monthly.reduce((acc, m) => acc + m.refundPaise, 0);

  const totalAppts = cancelMetrics?.totalAppointments ?? 0;
  const completedCnt = cancelMetrics?.completedCount ?? 0;
  const cancelledCnt = cancelMetrics?.cancelledCount ?? 0;
  const noShowCnt = cancelMetrics?.noShowCount ?? 0;
  const activeCnt = Math.max(0, totalAppts - completedCnt - cancelledCnt - noShowCnt);

  const donutCircumference = 2 * Math.PI * 46;
  const segments = [
    { label: 'Completed', count: completedCnt, color: '#0F766E' },
    { label: 'Active / Booked', count: activeCnt, color: '#547C91' },
    { label: 'Cancelled', count: cancelledCnt, color: '#DC2626' },
    { label: 'No-Show', count: noShowCnt, color: '#D97706' },
  ];
  let cumulativeOffset = 0;

  return (
    <div className={styles.stack}>
      <section className={styles.exportBand}>
        <div className={styles.exportHead}>
          <div>
            <div className={styles.cardTitleRow}>
              <FileSpreadsheet size={17} className={styles.cardIcon} aria-hidden="true" />
              <h2 className={styles.cardTitle}>
                Hospital Performance &amp; Audit Report Exports (CSV / Excel)
              </h2>
            </div>
            <p className={styles.cardSub}>
              Stream date-filtered clinical appointment logs and Razorpay settlement ledgers to CSV.
            </p>
          </div>

          <div className={styles.exportControls}>
            <span className={styles.dateGroup}>
              <Calendar size={14} aria-hidden="true" />
              <input
                type="date"
                aria-label="Export from date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className={styles.nativeInput}
              />
              <span>to</span>
              <input
                type="date"
                aria-label="Export to date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className={styles.nativeInput}
              />
            </span>

            <select
              aria-label="Appointment export status"
              value={exportStatus}
              onChange={(e) => setExportStatus(e.target.value)}
              className={styles.nativeInput}
            >
              <option value="ALL">All Statuses</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="NO_SHOW">No Show</option>
              <option value="BOOKED">Booked</option>
            </select>

            <Button
              variant="obsidian"
              size="sm"
              loading={exportingType === 'appointments'}
              disabled={exportingType !== null && exportingType !== 'appointments'}
              onClick={() => void handleExport('appointments')}
            >
              <Download size={13} aria-hidden="true" />
              Export Appointments CSV
            </Button>

            <Button
              variant="secondary"
              size="sm"
              loading={exportingType === 'transactions'}
              disabled={exportingType !== null && exportingType !== 'transactions'}
              onClick={() => void handleExport('transactions')}
            >
              <Download size={13} aria-hidden="true" />
              Export Transactions CSV
            </Button>
          </div>
        </div>

        {exportError && <Banner tone="danger">{exportError}</Banner>}
      </section>

      {error && (
        <div className={styles.bannerSlot}>
          <Banner tone="danger">{error}</Banner>
        </div>
      )}

      {loading ? (
        <div className={styles.centerLoad}>
          <Spinner label="Loading clinical & revenue analytics…" />
        </div>
      ) : (
        <>
          <section className={styles.revenueBand}>
            <div className={styles.chartHead}>
              <div>
                <div className={styles.cardTitleRow}>
                  <TrendingUp size={17} className={styles.cardIcon} aria-hidden="true" />
                  <h2 className={styles.cardTitle}>Monthly Revenue &amp; Refunds</h2>
                </div>
                <div className={styles.chartSummary}>
                  Gross:{' '}
                  <strong className={styles.summaryStrong}>
                    ₹ {(totalRevInWindow / 100).toLocaleString('en-IN')}
                  </strong>{' '}
                  · Refunds:{' '}
                  <strong className={styles.summaryDanger}>
                    ₹ {(totalRefInWindow / 100).toLocaleString('en-IN')}
                  </strong>{' '}
                  · Net:{' '}
                  <strong className={styles.summaryAccent}>
                    ₹ {(Math.max(0, totalRevInWindow - totalRefInWindow) / 100).toLocaleString('en-IN')}
                  </strong>
                </div>
              </div>

              <SlidingTabs
                items={[
                  { id: '3' as const, label: '3M' },
                  { id: '6' as const, label: '6M' },
                  { id: '12' as const, label: '12M' },
                ]}
                activeId={String(months) as '3' | '6' | '12'}
                onChange={(v) => setMonths(Number(v))}
                layoutId="admin-analytics-window"
                compact
                ariaLabel="Analytics time window"
              />
            </div>

            <div className={styles.barsStage}>
              {monthly.map((pt) => {
                const revHeightPct = Math.round((pt.revenuePaise / maxMonthlyVal) * 100);
                const refHeightPct = Math.round((pt.refundPaise / maxMonthlyVal) * 100);
                const isHovered = hoveredMonth === pt.monthKey;

                return (
                  <div
                    key={pt.monthKey}
                    className={styles.barCol}
                    onMouseEnter={() => setHoveredMonth(pt.monthKey)}
                    onMouseLeave={() => setHoveredMonth(null)}
                  >
                    {isHovered && (
                      <div className={styles.tooltip}>
                        <div>Rev: ₹ {(pt.revenuePaise / 100).toLocaleString('en-IN')}</div>
                        <div>Ref: ₹ {(pt.refundPaise / 100).toLocaleString('en-IN')}</div>
                        <div>Txns: {pt.transactionCount}</div>
                      </div>
                    )}
                    <div className={styles.barPair}>
                      <div
                        className={`${styles.barRev} ${isHovered ? styles.barRevActive : ''}`.trim()}
                        style={{ height: `${Math.max(pt.revenuePaise > 0 ? 6 : 2, revHeightPct)}%` }}
                      />
                      <div
                        className={`${styles.barRef} ${
                          pt.refundPaise > 0 ? styles.barRefHasValue : ''
                        }`.trim()}
                        style={{ height: `${Math.max(pt.refundPaise > 0 ? 6 : 2, refHeightPct)}%` }}
                      />
                    </div>
                    <span className={styles.barLabel}>{pt.label}</span>
                  </div>
                );
              })}
            </div>

            <div className={styles.legendRow}>
              <span className={styles.legendItem}>
                <span className={styles.legendSwatch} style={{ background: '#14171E' }} />
                Gross Revenue
              </span>
              <span className={styles.legendItem}>
                <span className={styles.legendSwatch} style={{ background: '#E5A4A4' }} />
                Refunds Issued
              </span>
            </div>
          </section>

          <div className={styles.lowerGrid}>
            <section className={styles.lowerCol}>
              <div className={styles.cardTitleRow}>
                <BarChart3 size={17} className={styles.cardIcon} aria-hidden="true" />
                <h2 className={styles.cardTitle}>Top Specialties by Volume &amp; Revenue</h2>
              </div>

              {specialties.length === 0 ? (
                <div className={styles.emptyInline}>No appointment specialty data recorded yet.</div>
              ) : (
                <div className={styles.specList}>
                  {specialties.map((spec) => {
                    const widthPct = Math.round((spec.appointmentCount / maxSpecCount) * 100);
                    return (
                      <div key={spec.specialty}>
                        <div className={styles.specTop}>
                          <span className={styles.specName}>{spec.specialty}</span>
                          <span className={styles.specVal}>
                            {spec.appointmentCount} visits · ₹{' '}
                            {(spec.revenuePaise / 100).toLocaleString('en-IN')}
                          </span>
                        </div>
                        <div className={styles.specTrack}>
                          <div
                            className={styles.specFill}
                            style={{ width: `${Math.max(4, widthPct)}%` }}
                          />
                        </div>
                        <div className={styles.specSub}>
                          {spec.completedCount} completed · {spec.cancelledCount} cancelled ·{' '}
                          {spec.noShowCount} no-show
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className={styles.lowerCol}>
              <div className={styles.cardTitleRow}>
                <PieChart size={17} className={styles.cardIcon} aria-hidden="true" />
                <h2 className={styles.cardTitle}>Cancellation &amp; No-Show Audit Metrics</h2>
              </div>

              <div className={styles.donutRow}>
                <svg
                  width="124"
                  height="124"
                  viewBox="0 0 124 124"
                  aria-label="Appointment outcome donut chart"
                >
                  <circle cx="62" cy="62" r="46" fill="none" stroke="#E6ECF2" strokeWidth="14" />
                  {totalAppts > 0 &&
                    segments.map((seg) => {
                      if (seg.count <= 0) return null;
                      const dashLen = (seg.count / totalAppts) * donutCircumference;
                      const offset = -cumulativeOffset;
                      cumulativeOffset += dashLen;
                      return (
                        <circle
                          key={seg.label}
                          cx="62"
                          cy="62"
                          r="46"
                          fill="none"
                          stroke={seg.color}
                          strokeWidth="14"
                          strokeDasharray={`${dashLen} ${donutCircumference}`}
                          strokeDashoffset={offset}
                          transform="rotate(-90 62 62)"
                        />
                      );
                    })}
                  <text x="62" y="59" textAnchor="middle" className={styles.donutNum}>
                    {totalAppts}
                  </text>
                  <text x="62" y="75" textAnchor="middle" className={styles.donutCap}>
                    Total Visits
                  </text>
                </svg>

                <div className={styles.metricStack}>
                  <MetricRateRow
                    label="Completion Rate"
                    rate={`${cancelMetrics?.completionRatePct ?? 0}%`}
                    count={completedCnt}
                    dot="#0F766E"
                    tone="mint"
                  />
                  <MetricRateRow
                    label="Cancellation Rate"
                    rate={`${cancelMetrics?.cancellationRatePct ?? 0}%`}
                    count={cancelledCnt}
                    dot="#DC2626"
                    tone="high"
                  />
                  <MetricRateRow
                    label="No-Show Rate"
                    rate={`${cancelMetrics?.noShowRatePct ?? 0}%`}
                    count={noShowCnt}
                    dot="#D97706"
                    tone="moderate"
                  />
                  <MetricRateRow
                    label="Booked / Active"
                    rate={`${totalAppts > 0 ? Math.round((activeCnt / totalAppts) * 1000) / 10 : 0}%`}
                    count={activeCnt}
                    dot="#547C91"
                    tone="accent"
                  />
                </div>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
};

const MetricRateRow: React.FC<{
  label: string;
  rate: string;
  count: number;
  dot: string;
  tone: BadgeTone;
}> = ({ label, rate, count, dot, tone }) => (
  <div className={styles.metricRow}>
    <span className={styles.metricLabelWrap}>
      <span className={styles.metricDot} style={{ background: dot }} aria-hidden="true" />
      <span>{label}</span>
    </span>
    <span className={styles.metricRight}>
      <span className={styles.metricCount}>({count})</span>
      <Badge tone={tone} mono>
        {rate}
      </Badge>
    </span>
  </div>
);
