import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Package,
  Pill,
  X,
} from 'lucide-react';
import { patientOrdersApi } from '../services/api';
import {
  describePrescriptionItem,
  type PharmacyOrder,
  type PharmacyOrderStatus,
} from '../types';
import { EditorialPage, StaggerItem, StaggerList } from '../motion/primitives';
import { FADE_FAST } from '../motion/springs';
import { Badge, Banner, Button, EmptyState, Spinner, type BadgeTone } from '../ui';
import styles from './PatientOrders.module.css';

function statusMeta(status: PharmacyOrderStatus): { label: string; tone: BadgeTone } {
  switch (status) {
    case 'NEW':
      return { label: 'New', tone: 'accent' };
    case 'DISPENSED':
      return { label: 'Dispensed', tone: 'moderate' };
    case 'PICKED_UP':
      return { label: 'Picked up', tone: 'low' };
    case 'CANCELLED':
      return { label: 'Cancelled', tone: 'high' };
  }
}

export const PatientOrders: React.FC = () => {
  const navigate = useNavigate();
  const [orders, setOrders] = useState<PharmacyOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<string | null>(null);
  const [acting, setActing] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  const reload = () => {
    setLoading(true);
    setError(null);
    patientOrdersApi
      .listMine()
      .then(setOrders)
      .catch((e) => setError(e?.message || 'Failed to load'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    reload();
  }, []);

  const flashBanner = (msg: string) => {
    setBanner(msg);
    setTimeout(() => setBanner(null), 2500);
  };

  const cancel = async (orderId: string) => {
    setActing(true);
    setError(null);
    try {
      await patientOrdersApi.cancel(orderId);
      setCancelling(null);
      flashBanner('Order cancelled');
      reload();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not cancel');
    } finally {
      setActing(false);
    }
  };

  return (
    <EditorialPage className={styles.page}>
      <div className={styles.backRow}>
        <Button variant="ghost" size="sm" onClick={() => navigate(-1)}>
          <ArrowLeft size={15} aria-hidden="true" />
          <span>Back</span>
        </Button>
      </div>

      <header className={styles.header}>
        <span className={styles.eyebrow}>Prescription fulfillment</span>
        <h1 className={styles.title}>Medicine orders</h1>
        <p className={styles.subtitle}>
          Orders sent to the VitaFlow pharmacy. You can also take any signed prescription PDF to an external pharmacy.
        </p>
      </header>

      <AnimatePresence>
        {banner && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={FADE_FAST}
            className={styles.alertSlot}
          >
            <Banner tone="success">{banner}</Banner>
          </motion.div>
        )}
      </AnimatePresence>

      {error && (
        <div className={styles.alertSlot}>
          <Banner tone="danger">{error}</Banner>
        </div>
      )}

      {loading ? (
        <Spinner label="Loading orders…" />
      ) : orders.length === 0 ? (
        <EmptyState
          icon={<Package size={20} aria-hidden="true" />}
          title="No pharmacy orders yet"
          description="When you have a signed prescription, you can send it directly to our pharmacy from the prescriptions page."
          action={<Button onClick={() => navigate('/prescriptions')}>View prescriptions</Button>}
        />
      ) : (
        <StaggerList className={styles.grid}>
          {orders.map((o) => {
            const meta = statusMeta(o.status);
            return (
              <StaggerItem key={o.id} className={styles.card}>
                <div className={styles.cardHead}>
                  <div>
                    <h2 className={styles.orderTitle}>Order from {o.doctorName || 'Doctor'}</h2>
                    <div className={styles.orderMeta}>
                      {o.doctorSpecialty} &middot; placed {new Date(o.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <Badge tone={meta.tone} mono>
                    {meta.label}
                  </Badge>
                </div>

                {(o.dispensedAt || o.pickedUpAt || o.cancelledAt) && (
                  <div className={styles.timeline}>
                    {o.dispensedAt && (
                      <span className={styles.timelineItem}>
                        <Clock size={12} aria-hidden="true" />
                        <span>Dispensed {new Date(o.dispensedAt).toLocaleString()}</span>
                      </span>
                    )}
                    {o.pickedUpAt && (
                      <span className={styles.timelineItem}>
                        <CheckCircle2 size={12} aria-hidden="true" />
                        <span>Picked up {new Date(o.pickedUpAt).toLocaleString()}</span>
                      </span>
                    )}
                    {o.cancelledAt && (
                      <span className={`${styles.timelineItem} ${styles.timelineCancel}`}>
                        <X size={12} aria-hidden="true" />
                        <span>
                          Cancelled {new Date(o.cancelledAt).toLocaleString()}
                          {o.cancelledReason && ` — "${o.cancelledReason}"`}
                        </span>
                      </span>
                    )}
                  </div>
                )}

                <div className={styles.itemsList}>
                  {o.items.map((it, idx) => (
                    <div key={it.id || idx} className={styles.itemRow}>
                      <Pill size={14} className={styles.itemIcon} aria-hidden="true" />
                      <div>
                        <span className={styles.itemName}>{it.drugName}</span>
                        <div className={styles.itemDosage}>{describePrescriptionItem(it)}</div>
                      </div>
                    </div>
                  ))}
                </div>

                {o.status === 'NEW' && (
                  <div className={styles.actions}>
                    {cancelling === o.id ? (
                      <>
                        <Button size="sm" variant="danger" loading={acting} onClick={() => cancel(o.id)}>
                          {acting ? 'Cancelling…' : 'Confirm cancel'}
                        </Button>
                        <Button size="sm" variant="secondary" onClick={() => setCancelling(null)}>
                          Keep order
                        </Button>
                      </>
                    ) : (
                      <Button size="sm" variant="dangerSoft" onClick={() => setCancelling(o.id)}>
                        <AlertTriangle size={13} aria-hidden="true" />
                        <span>Cancel this order</span>
                      </Button>
                    )}
                  </div>
                )}
              </StaggerItem>
            );
          })}
        </StaggerList>
      )}
    </EditorialPage>
  );
};

export default PatientOrders;
