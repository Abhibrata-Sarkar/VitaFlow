import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Package,
  Pill,
  Stethoscope,
  X,
} from 'lucide-react';
import { DrawerShell, EditorialPage, SlidingTabs, type SlidingTabOption } from '../motion/primitives';
import { CALM_SPRING } from '../motion/springs';
import { Badge, Banner, Button, EmptyState, Spinner, Textarea, type BadgeTone } from '../ui';
import { pharmacyApi } from '../services/api';
import { getMedicineImage, handleMedicineImageError } from '../utils/medicineMedia';
import { describePrescriptionItem, type PharmacyOrder, type PharmacyOrderStatus } from '../types';
import styles from './PharmacyDashboard.module.css';

const TABS: { value: PharmacyOrderStatus; label: string; icon: React.ReactNode }[] = [
  { value: 'NEW', label: 'New', icon: <Package size={14} aria-hidden="true" /> },
  { value: 'DISPENSED', label: 'Dispensed', icon: <Check size={14} aria-hidden="true" /> },
  { value: 'PICKED_UP', label: 'Picked up', icon: <CheckCircle2 size={14} aria-hidden="true" /> },
  { value: 'CANCELLED', label: 'Cancelled', icon: <X size={14} aria-hidden="true" /> },
];

export const PharmacyDashboard: React.FC = () => {
  const [tab, setTab] = useState<PharmacyOrderStatus>('NEW');
  const [rows, setRows] = useState<PharmacyOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<PharmacyOrder | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [acting, setActing] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  const reload = (status: PharmacyOrderStatus) => {
    setLoading(true);
    setError(null);
    pharmacyApi
      .listByStatus(status)
      .then(setRows)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Failed to load'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    reload(tab);
  }, [tab]);

  const flashBanner = (msg: string) => {
    setBanner(msg);
    setTimeout(() => setBanner(null), 2500);
  };

  const closeDrawer = () => {
    setSelected(null);
    setCancelling(false);
    setCancelReason('');
  };

  const dispense = async (id: string) => {
    setActing(true);
    setError(null);
    try {
      await pharmacyApi.dispense(id);
      closeDrawer();
      flashBanner('Marked dispensed');
      reload(tab);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not dispense');
    } finally {
      setActing(false);
    }
  };

  const pickup = async (id: string) => {
    setActing(true);
    setError(null);
    try {
      await pharmacyApi.pickup(id);
      closeDrawer();
      flashBanner('Marked picked up');
      reload(tab);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not mark picked up');
    } finally {
      setActing(false);
    }
  };

  const confirmCancel = async () => {
    if (!selected) return;
    setActing(true);
    setError(null);
    try {
      await pharmacyApi.cancel(selected.id, cancelReason.trim() || undefined);
      closeDrawer();
      flashBanner('Order cancelled');
      reload(tab);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not cancel');
    } finally {
      setActing(false);
    }
  };

  const tabOptions: SlidingTabOption<PharmacyOrderStatus>[] = TABS.map((t) => ({
    id: t.value,
    label: (
      <span className={styles.tabLabel}>
        {t.icon}
        <span>{t.label}</span>
      </span>
    ),
    count: tab === t.value ? rows.length : undefined,
  }));

  return (
    <EditorialPage className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>Pharmacy desk</h1>
        <p className={styles.subtitle}>
          Orders patients have sent to VitaFlow pharmacy. Dispense the medicines, then mark them
          picked up when the patient collects.
        </p>
      </header>

      <div className={styles.tabsRow}>
        <SlidingTabs
          items={tabOptions}
          activeId={tab}
          onChange={setTab}
          layoutId="pharmacy-desk-tabs"
          tone="solid"
          ariaLabel="Pharmacy order statuses"
        />
      </div>

      {banner && (
        <Banner tone="success" className={styles.bannerSpacing}>
          {banner}
        </Banner>
      )}

      {error && (
        <Banner tone="danger" className={styles.bannerSpacing}>
          {error}
        </Banner>
      )}

      {loading ? (
        <div className={styles.loadingWrap}>
          <Spinner size={20} label="Loading pharmacy orders…" />
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<Package size={26} aria-hidden="true" />}
          title={`No ${tab.replace('_', ' ').toLowerCase()} orders`}
          description="New prescription fulfillment requests will appear here as patients submit them."
        />
      ) : (
        <div className={styles.grid}>
          {rows.map((o, idx) => (
            <motion.button
              key={o.id}
              type="button"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...CALM_SPRING, delay: Math.min(idx * 0.03, 0.24) }}
              onClick={() => setSelected(o)}
              className={styles.orderCard}
            >
              <div className={styles.orderCardTop}>
                <span className={styles.patientName}>{o.patientName || 'Patient'}</span>
                <StatusPill status={o.status} />
              </div>

              <div className={styles.doctorLine}>
                <Stethoscope size={13} className={styles.doctorIcon} aria-hidden="true" />
                <span>
                  {o.doctorName || 'Doctor'}
                  {o.doctorSpecialty ? ` · ${o.doctorSpecialty}` : ''}
                </span>
              </div>

              <div className={styles.cardMeta}>
                {o.items.length} medicine{o.items.length === 1 ? '' : 's'} · placed{' '}
                {new Date(o.createdAt).toLocaleString()}
              </div>
            </motion.button>
          ))}
        </div>
      )}

      <DrawerShell
        open={Boolean(selected)}
        onClose={closeDrawer}
        side="right"
        width={520}
        ariaLabel="Pharmacy order details"
      >
        {selected && (
          <div className={styles.drawerInner}>
            <div className={styles.drawerHeader}>
              <div>
                <h2 className={styles.drawerTitle}>{selected.patientName || 'Patient'}</h2>
                <div className={styles.drawerSub}>
                  From {selected.doctorName || 'Doctor'}
                  {selected.doctorSpecialty ? ` · ${selected.doctorSpecialty}` : ''}
                </div>
              </div>
              <button
                type="button"
                aria-label="Close"
                className={styles.drawerClose}
                onClick={closeDrawer}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <div className={styles.drawerStatus}>
              <StatusPill status={selected.status} />
            </div>

            <h3 className={styles.sectionHeading}>
              <Pill size={13} aria-hidden="true" />
              <span>Medicines</span>
            </h3>
            <div className={styles.medList}>
              {selected.items.map((it, idx) => (
                <div
                  key={it.id || idx}
                  className={styles.itemCard}
                  style={{ display: 'flex', alignItems: 'center', gap: 12 }}
                >
                  <img
                    src={getMedicineImage({ name: it.drugName })}
                    alt={it.drugName}
                    onError={handleMedicineImageError}
                    loading="lazy"
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 10,
                      objectFit: 'cover',
                      backgroundColor: '#F2F5F9',
                      flexShrink: 0,
                    }}
                  />
                  <div style={{ minWidth: 0 }}>
                    <div className={styles.drugName}>{it.drugName}</div>
                    <div className={styles.drugMeta}>{describePrescriptionItem(it)}</div>
                    {it.instructions && <div className={styles.drugNote}>{it.instructions}</div>}
                  </div>
                </div>
              ))}
            </div>

            {selected.prescriptionNotes && (
              <>
                <h3 className={styles.sectionHeading}>Doctor&apos;s notes</h3>
                <div className={styles.notesBox}>{selected.prescriptionNotes}</div>
              </>
            )}

            <h3 className={styles.sectionHeading}>Timeline</h3>
            <div className={styles.timeline}>
              <Timeline label="Order placed" at={selected.createdAt} />
              {selected.dispensedAt && <Timeline label="Dispensed" at={selected.dispensedAt} />}
              {selected.pickedUpAt && <Timeline label="Picked up" at={selected.pickedUpAt} />}
              {selected.cancelledAt && (
                <>
                  <Timeline label="Cancelled" at={selected.cancelledAt} tone="danger" />
                  {selected.cancelledReason && (
                    <div className={styles.cancelReasonNote}>
                      &ldquo;{selected.cancelledReason}&rdquo;
                    </div>
                  )}
                </>
              )}
            </div>

            {!cancelling ? (
              <div className={styles.actionRow}>
                {selected.status === 'NEW' && (
                  <Button
                    variant="primary"
                    loading={acting}
                    onClick={() => dispense(selected.id)}
                    className={styles.actionPrimary}
                  >
                    {!acting && <Check size={14} aria-hidden="true" />}
                    <span>Mark dispensed</span>
                  </Button>
                )}
                {selected.status === 'DISPENSED' && (
                  <Button
                    variant="primary"
                    loading={acting}
                    onClick={() => pickup(selected.id)}
                    className={styles.actionPrimary}
                  >
                    {!acting && <CheckCircle2 size={14} aria-hidden="true" />}
                    <span>Mark picked up</span>
                  </Button>
                )}
                {(selected.status === 'NEW' || selected.status === 'DISPENSED') && (
                  <Button
                    variant="dangerSoft"
                    disabled={acting}
                    onClick={() => setCancelling(true)}
                  >
                    <AlertTriangle size={14} aria-hidden="true" />
                    <span>Cancel order</span>
                  </Button>
                )}
              </div>
            ) : (
              <div className={styles.cancelPanel}>
                <Textarea
                  label="Reason (optional, shown to the patient)"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  rows={3}
                  placeholder="e.g. Medicine unavailable — please visit another pharmacy"
                />
                <div className={styles.cancelBtnRow}>
                  <Button
                    variant="danger"
                    fullWidth
                    loading={acting}
                    onClick={confirmCancel}
                  >
                    Confirm cancel
                  </Button>
                  <Button variant="secondary" fullWidth onClick={() => { setCancelling(false); setCancelReason(''); }}>
                    Keep order
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </DrawerShell>
    </EditorialPage>
  );
};

export const StatusPill: React.FC<{ status: PharmacyOrderStatus }> = ({ status }) => {
  const config: Record<
    PharmacyOrderStatus,
    { tone: BadgeTone; label: string; icon: React.ReactNode }
  > = {
    NEW: { tone: 'accent', label: 'New', icon: <Package size={11} aria-hidden="true" /> },
    DISPENSED: { tone: 'moderate', label: 'Dispensed', icon: <Check size={11} aria-hidden="true" /> },
    PICKED_UP: {
      tone: 'low',
      label: 'Picked up',
      icon: <CheckCircle2 size={11} aria-hidden="true" />,
    },
    CANCELLED: { tone: 'high', label: 'Cancelled', icon: <X size={11} aria-hidden="true" /> },
  };
  const p = config[status];
  return (
    <Badge tone={p.tone} mono icon={p.icon}>
      {p.label}
    </Badge>
  );
};

const Timeline: React.FC<{ label: string; at: string; tone?: 'danger' }> = ({
  label,
  at,
  tone,
}) => (
  <div className={styles.timelineRow}>
    <Clock
      size={12}
      className={tone === 'danger' ? styles.timelineIconDanger : styles.timelineIcon}
      aria-hidden="true"
    />
    <span className={tone === 'danger' ? styles.timelineDanger : undefined}>{label}</span>
    <span className={styles.timelineAt}>· {new Date(at).toLocaleString()}</span>
  </div>
);

export default PharmacyDashboard;
