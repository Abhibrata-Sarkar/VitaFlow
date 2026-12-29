import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FlaskConical,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  paymentsApi,
  type CancelAndRefundResponse,
  type RefundPreviewResponse,
  type RefundTier,
} from '../services/api';
import { ModalShell } from '../motion/primitives';
import { Badge, Banner, Button, Input, Spinner } from '../ui';
import styles from './CancelRefundModal.module.css';

interface CancelRefundModalProps {
  isOpen: boolean;
  appointmentId: string;
  doctorName?: string;
  slotTimeStr?: string;
  onClose: () => void;
  onSuccess?: (result: CancelAndRefundResponse) => void;
}

const SIMULATION_WINDOWS = [
  { label: 'Real Slot Time', hours: undefined },
  { label: '1 Day Before (>24h → 100%)', hours: 30 },
  { label: '18h Before (12–24h → 50%)', hours: 18 },
  { label: '8h Before (6–12h → 25%)', hours: 8 },
  { label: '2h Before (<6h → 0%)', hours: 2 },
] as const;

const POLICY_TIERS: Array<{
  label: string;
  pct: string;
  sub: string;
  tier: RefundTier;
  activeClass: string;
}> = [
  { label: '>24 Hours', pct: '100%', sub: 'Full Refund', tier: 'FULL_100', activeClass: styles.tierTileActiveLow },
  { label: '12–24 Hrs', pct: '50%', sub: 'Half Refund', tier: 'PARTIAL_50', activeClass: styles.tierTileActiveMod },
  { label: '6–12 Hrs', pct: '25%', sub: 'Quarter Refund', tier: 'PARTIAL_25', activeClass: styles.tierTileActiveMod },
  { label: '<6 Hours', pct: '0%', sub: 'No Refund', tier: 'NO_REFUND_0', activeClass: styles.tierTileActiveHigh },
];

function tierSummary(tier: RefundTier): {
  title: string;
  tone: 'success' | 'warning' | 'danger' | 'info';
} {
  switch (tier) {
    case 'FULL_100':
      return { title: '100% Full Refund Eligible', tone: 'success' };
    case 'PARTIAL_50':
      return { title: '50% Partial Refund Eligible', tone: 'warning' };
    case 'PARTIAL_25':
      return { title: '25% Partial Refund Eligible', tone: 'warning' };
    case 'NO_REFUND_0':
      return { title: 'Non-Refundable (0% Refund)', tone: 'danger' };
    case 'FREE_CONSULTATION':
    default:
      return { title: 'Complimentary Consultation (₹0 Paid)', tone: 'info' };
  }
}

export const CancelRefundModal: React.FC<CancelRefundModalProps> = ({
  isOpen,
  appointmentId,
  doctorName,
  slotTimeStr,
  onClose,
  onSuccess,
}) => {
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [preview, setPreview] = useState<RefundPreviewResponse | null>(null);
  const [result, setResult] = useState<CancelAndRefundResponse | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const [simulatedHours, setSimulatedHours] = useState<number | undefined>(undefined);

  const fetchPreview = async (hours?: number) => {
    try {
      setLoading(true);
      setError(null);
      const res = await paymentsApi.getRefundPreview(appointmentId, hours);
      setPreview(res);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not fetch refund preview.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && appointmentId) {
      setResult(null);
      setReason('');
      setSimulatedHours(undefined);
      void fetchPreview();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, appointmentId]);

  const handleSimulateChange = (hours: number | undefined) => {
    setSimulatedHours(hours);
    void fetchPreview(hours);
  };

  const handleConfirmCancel = async () => {
    try {
      setCancelling(true);
      setError(null);
      const res = await paymentsApi.cancelAndRefund(appointmentId, {
        reason: reason.trim() || undefined,
        simulatedHoursRemaining: simulatedHours,
      });
      setResult(res);
      onSuccess?.(res);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to process cancellation and refund.',
      );
    } finally {
      setCancelling(false);
    }
  };

  const copyRefundId = (id: string) => {
    navigator.clipboard.writeText(id);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  const originalPaise = preview?.originalAmountPaise ?? 0;
  const refundPaise = preview?.refundAmountPaise ?? 0;
  const retentionPaise = preview?.retentionAmountPaise ?? 0;
  const currentTier: RefundTier = preview?.tier ?? 'FULL_100';
  const summary = tierSummary(currentTier);

  return (
    <ModalShell
      open={isOpen}
      onClose={() => {
        if (!cancelling) onClose();
      }}
      maxWidth={640}
      ariaLabel={result ? 'Cancellation & Refund Summary' : 'Cancel Appointment & Refund'}
    >
      <div className={styles.header}>
        <div className={styles.headerLead}>
          <span
            className={`${styles.headerIcon} ${result ? styles.headerIconSuccess : ''}`.trim()}
          >
            {result ? (
              <CheckCircle2 size={19} aria-hidden="true" />
            ) : (
              <RotateCcw size={19} aria-hidden="true" />
            )}
          </span>
          <div>
            <h3 className={styles.title}>
              {result ? 'Cancellation & Refund Summary' : 'Cancel Appointment & Refund'}
            </h3>
            <p className={styles.subtitle}>
              Tiered cancellation policy with automatic Razorpay refund processing
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={cancelling}
          aria-label="Close"
          className={styles.closeBtn}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      <div className={styles.body}>
        {error && (
          <Banner tone="danger" className={styles.errorBanner}>
            {error}
          </Banner>
        )}

        {result ? (
          <div>
            <div className={styles.successCard}>
              <span className={styles.successIconWrap}>
                <CheckCircle2 size={26} aria-hidden="true" />
              </span>
              <h4 className={styles.successTitle}>Appointment Cancelled</h4>
              <p className={styles.successSub}>
                Doctor slot has been freed and your refund transaction is confirmed.
              </p>
            </div>

            <div className={styles.breakdown}>
              <div className={styles.breakdownRow}>
                <span>Refund Status</span>
                <Badge tone="low" mono>
                  {result.refundStatus}
                </Badge>
              </div>
              {result.refundId && (
                <div className={styles.breakdownRow}>
                  <span>Razorpay Refund ID</span>
                  <button
                    type="button"
                    onClick={() => copyRefundId(result.refundId!)}
                    className={styles.copyIdBtn}
                  >
                    <span>{result.refundId}</span>
                    {copiedId ? (
                      <Check size={12} aria-hidden="true" />
                    ) : (
                      <Copy size={12} aria-hidden="true" />
                    )}
                  </button>
                </div>
              )}
              <div className={styles.breakdownRow}>
                <span>Policy Applied</span>
                <span className={styles.breakdownValue}>
                  {result.refundPercentage}% Refund ({result.tier})
                </span>
              </div>
              <div className={`${styles.breakdownRow} ${styles.breakdownTotal}`}>
                <span>Amount Refunded</span>
                <span className={styles.breakdownTotalAmount}>
                  ₹{(result.refundAmountPaise / 100).toFixed(2)}
                </span>
              </div>
            </div>

            <div className={styles.policyNote}>
              <strong>Note:</strong> {result.policyMessage}
              <div className={styles.policyNoteSub}>
                In Razorpay Test Mode, this refund is registered on your merchant test ledger with
                instant simulation.
              </div>
            </div>

            <Button variant="obsidian" fullWidth onClick={onClose}>
              Close &amp; Return
            </Button>
          </div>
        ) : loading ? (
          <div className={styles.centerLoad}>
            <Spinner label="Calculating refund policy tier…" />
          </div>
        ) : (
          <div>
            <div className={styles.infoBar}>
              <div>
                <div className={styles.infoTitle}>
                  {doctorName || preview?.doctorName || 'Doctor Appointment'}
                </div>
                <div className={styles.infoSub}>
                  {slotTimeStr ||
                    (preview?.slotAt
                      ? new Date(preview.slotAt).toLocaleString()
                      : 'Scheduled Visit')}
                </div>
              </div>
              <Badge tone="accent" mono icon={<Clock size={12} aria-hidden="true" />}>
                {preview?.hoursRemaining !== undefined
                  ? `${preview.hoursRemaining.toFixed(1)} hrs left`
                  : 'Upcoming'}
              </Badge>
            </div>

            <div className={styles.simBox}>
              <div className={styles.simTitle}>
                <FlaskConical size={13} aria-hidden="true" />
                <span>Test Mode: Simulate Cancellation Windows</span>
              </div>
              <div className={styles.simPills}>
                {SIMULATION_WINDOWS.map((item) => {
                  const active = simulatedHours === item.hours;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => handleSimulateChange(item.hours)}
                      className={`${styles.simPill} ${active ? styles.simPillActive : ''}`.trim()}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className={styles.meterSection}>
              <div className={styles.sectionLabel}>Clinic Cancellation Refund Policy</div>
              <div className={styles.tierGrid}>
                {POLICY_TIERS.map((t) => {
                  const isCurrent = currentTier === t.tier;
                  return (
                    <div
                      key={t.tier}
                      className={`${styles.tierTile} ${isCurrent ? t.activeClass : ''}`.trim()}
                    >
                      {isCurrent && <span className={styles.tierTag}>Your Tier</span>}
                      <div className={styles.tierWindow}>{t.label}</div>
                      <div className={styles.tierPct}>{t.pct}</div>
                      <div className={styles.tierSub}>{t.sub}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            <Banner tone={summary.tone} title={summary.title} className={styles.tierBanner}>
              {preview?.policyMessage}
            </Banner>

            <div className={styles.breakdown}>
              <div className={styles.breakdownRow}>
                <span>Original Paid Fee</span>
                <span className={styles.breakdownValue}>
                  ₹{(originalPaise / 100).toFixed(2)}
                </span>
              </div>
              <div className={styles.breakdownRow}>
                <span>Clinic Retention / Fee</span>
                <span
                  className={`${styles.breakdownValue} ${
                    retentionPaise > 0 ? styles.breakdownDanger : ''
                  }`.trim()}
                >
                  -₹{(retentionPaise / 100).toFixed(2)}
                </span>
              </div>
              <div className={`${styles.breakdownRow} ${styles.breakdownTotal}`}>
                <span>Total Credit Back</span>
                <span className={styles.breakdownTotalAmount}>
                  ₹{(refundPaise / 100).toFixed(2)}
                </span>
              </div>
            </div>

            <div className={styles.reasonWrap}>
              <Input
                type="text"
                label="Cancellation Reason (Optional)"
                placeholder="e.g. Personal schedule change, resolved symptoms"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </div>

            <div className={styles.actions}>
              <Button variant="secondary" onClick={onClose} disabled={cancelling}>
                Keep Appointment
              </Button>
              <Button
                variant="danger"
                loading={cancelling}
                disabled={!preview?.canCancel}
                onClick={handleConfirmCancel}
              >
                {cancelling ? 'Processing Refund…' : 'Confirm & Process Refund'}
              </Button>
            </div>
          </div>
        )}
      </div>
    </ModalShell>
  );
};
