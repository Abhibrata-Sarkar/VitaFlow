import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  CalendarClock,
  Download,
  FileText,
  Package,
  Pill,
  ShoppingBag,
} from 'lucide-react';
import type { PharmacyOrder, PharmacyOrderStatus, Prescription } from '../types';
import { describePrescriptionItem } from '../types';
import { appointmentsApi, patientOrdersApi, prescriptionsApi } from '../services/api';
import { EditorialPage } from '../motion/primitives';
import { staggerItemVariants } from '../motion/springs';
import { Badge, Banner, Button, EmptyState, Spinner } from '../ui';
import { SlotPickerModal } from './SlotPickerModal';
import { addPrescriptionToCart, downloadPdfBlob } from '../utils/pharmacyCartUtils';
import styles from './MyPrescriptions.module.css';

function orderStatusLabel(s: PharmacyOrderStatus): string {
  switch (s) {
    case 'NEW':
      return 'Received';
    case 'DISPENSED':
      return 'Ready to pick up';
    case 'PICKED_UP':
      return 'Picked up';
    case 'CANCELLED':
      return 'Cancelled';
  }
}

function formatDate(iso?: string): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const MyPrescriptions: React.FC = () => {
  const navigate = useNavigate();

  const [rxList, setRxList] = useState<Prescription[]>([]);
  const [orders, setOrders] = useState<PharmacyOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [cartAdding, setCartAdding] = useState<string | null>(null);
  const [ordering, setOrdering] = useState<string | null>(null);
  const [cartWarnings, setCartWarnings] = useState<Record<string, string[]>>({});

  const [followUpFor, setFollowUpFor] = useState<Prescription | null>(null);
  const [followUpBooked, setFollowUpBooked] = useState<Set<string>>(new Set());
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const loadAll = () => {
    setLoading(true);
    setError(null);
    Promise.all([
      prescriptionsApi.mine(),
      patientOrdersApi.listMine().catch(() => [] as PharmacyOrder[]),
    ])
      .then(([rx, o]) => {
        setRxList(rx);
        setOrders(o);
      })
      .catch((e) => setError(e?.message || 'Failed to load prescriptions'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadAll();
  }, []);

  const activeOrderByRx = useMemo(() => {
    const m = new Map<string, PharmacyOrder>();
    for (const o of orders) {
      if (o.status === 'CANCELLED') continue;
      const prev = m.get(o.prescriptionId);
      if (!prev || new Date(o.createdAt).getTime() > new Date(prev.createdAt).getTime()) {
        m.set(o.prescriptionId, o);
      }
    }
    return m;
  }, [orders]);

  const placeOrder = async (prescriptionId: string) => {
    setOrdering(prescriptionId);
    setError(null);
    try {
      await patientOrdersApi.create(prescriptionId);
      await loadAll();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not place order');
    } finally {
      setOrdering(null);
    }
  };

  const handleOrderFromPrescription = async (rx: Prescription) => {
    setCartAdding(rx.id);
    setCartWarnings((prev) => ({ ...prev, [rx.id]: [] }));
    const warnings = await addPrescriptionToCart(rx);
    setCartWarnings((prev) => ({ ...prev, [rx.id]: warnings }));
    setCartAdding(null);
    navigate('/cart');
  };

  const downloadPdf = async (id: string) => {
    try {
      setDownloadingId(id);
      await downloadPdfBlob(prescriptionsApi.pdfUrl(id), `prescription-${id}.pdf`);
    } catch {
      alert('Download failed');
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <EditorialPage className={styles.page}>
      <header className={styles.header}>
        <span className={styles.eyebrow}>Medications</span>
        <h1 className={styles.title}>My prescriptions</h1>
        <p className={styles.subtitle}>
          Prescriptions issued by your physicians. Download a signed PDF for any pharmacy, or order directly through VitaFlow.
        </p>
      </header>

      {loading && <Spinner label="Loading prescriptions…" />}

      {error && (
        <div className={styles.alertSlot}>
          <Banner tone="danger">{error}</Banner>
        </div>
      )}

      {!loading && !error && rxList.length === 0 && (
        <EmptyState
          icon={<Pill size={20} aria-hidden="true" />}
          title="No prescriptions yet"
          description="After your physician completes a consultation and signs a prescription, it will appear here."
          action={<Button onClick={() => navigate('/appointments')}>View my appointments</Button>}
        />
      )}

      {!loading && !error && rxList.length > 0 && (
        <div className={styles.grid}>
          <AnimatePresence>
            {rxList.map((rx) => {
              const voided = rx.status === 'VOIDED';
              const isSupersededSigned =
                !voided && rxList.some((r) => r.status === 'VOIDED' && r.voidOf === rx.id);
              const supersededVoid = !voided
                ? rxList
                    .filter(
                      (r) =>
                        r.appointmentId === rx.appointmentId &&
                        r.status === 'VOIDED' &&
                        new Date(r.createdAt).getTime() < new Date(rx.createdAt).getTime(),
                    )
                    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0]
                : null;
              const canOrderFromPharmacy = !voided && !isSupersededSigned && rx.items.length > 0;
              const warnings = cartWarnings[rx.id] ?? [];
              const activeOrder = activeOrderByRx.get(rx.id);

              return (
                <motion.article
                  key={rx.id}
                  layout
                  variants={staggerItemVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  className={styles.card}
                >
                  <div className={styles.cardHead}>
                    <div>
                      <h2 className={styles.docName}>{rx.doctorName ?? 'Doctor'}</h2>
                      <div className={styles.docMeta}>
                        {rx.doctorSpecialty} &middot; {rx.doctorHospital}
                      </div>
                    </div>
                    <Badge tone={voided || isSupersededSigned ? 'high' : 'low'} mono>
                      {isSupersededSigned ? 'SUPERSEDED' : rx.status}
                    </Badge>
                  </div>

                  <p className={styles.signedMeta}>
                    {voided ? (
                      `Voided on ${formatDate(rx.createdAt)}${rx.voidReason ? ` · ${rx.voidReason}` : ''}`
                    ) : (
                      <>
                        Signed by <strong>{rx.doctorName ?? 'Attending physician'}</strong> ·{' '}
                        {formatDate(rx.signedAt ?? rx.createdAt)}
                      </>
                    )}
                  </p>

                  {supersededVoid && (
                    <Banner tone="warning">
                      Replaces a voided prescription from {formatDate(supersededVoid.createdAt)}
                      {supersededVoid.voidReason ? ` — ${supersededVoid.voidReason}` : ''}.
                    </Banner>
                  )}

                  {isSupersededSigned && (
                    <Banner tone="danger">
                      This prescription was voided and replaced by a newer copy. Do not act on it.
                    </Banner>
                  )}

                  <ul className={styles.medList}>
                    {rx.items.map((it) => (
                      <li key={it.id ?? it.drugName} className={styles.medItem}>
                        <div className={styles.medName}>{it.drugName}</div>
                        <div className={styles.medDosage}>{describePrescriptionItem(it)}</div>
                        {it.instructions && <div className={styles.medNote}>Notes: {it.instructions}</div>}
                      </li>
                    ))}
                  </ul>

                  {rx.notes && (
                    <div className={styles.notesBox}>
                      <strong>Notes:</strong> {rx.notes}
                    </div>
                  )}

                  {warnings.length > 0 && (
                    <Banner tone="danger" title="Some items could not be added to cart">
                      <ul className={styles.warningList}>
                        {warnings.map((w, i) => (
                          <li key={i}>{w}</li>
                        ))}
                      </ul>
                    </Banner>
                  )}

                  {!voided && !isSupersededSigned && rx.followUpAfterDays && (
                    <Banner tone="success">
                      <div className={styles.followUpRow}>
                        <div>
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                            <CalendarClock size={14} aria-hidden="true" />
                            <span>
                              Follow-up recommended in {rx.followUpAfterDays}{' '}
                              {rx.followUpAfterDays === 1 ? 'day' : 'days'}
                            </span>
                          </div>
                          {rx.followUpNotes && <div className={styles.medNote}>{rx.followUpNotes}</div>}
                        </div>
                        {followUpBooked.has(rx.id) ? (
                          <Badge tone="low" mono>
                            Booked
                          </Badge>
                        ) : (
                          <Button size="sm" onClick={() => setFollowUpFor(rx)}>
                            Book follow-up
                          </Button>
                        )}
                      </div>
                    </Banner>
                  )}

                  <div className={styles.cardFoot}>
                    <div className={styles.btnRow}>
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={downloadingId === rx.id}
                        onClick={() => downloadPdf(rx.id)}
                      >
                        <Download size={14} aria-hidden="true" />
                        <span>PDF</span>
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => navigate(`/appointments/${rx.appointmentId}`)}
                      >
                        <FileText size={14} aria-hidden="true" />
                        <span>View appointment</span>
                      </Button>
                    </div>

                    {canOrderFromPharmacy && (
                      activeOrder ? (
                        <div className={styles.btnRow}>
                          <Button size="sm" variant="soft" onClick={() => navigate('/orders')}>
                            <Package size={14} aria-hidden="true" />
                            <span>Order placed · {orderStatusLabel(activeOrder.status)}</span>
                          </Button>
                        </div>
                      ) : (
                        <>
                          <div className={styles.btnRow}>
                            <Button
                              size="sm"
                              loading={cartAdding === rx.id}
                              onClick={() => handleOrderFromPrescription(rx)}
                            >
                              <ShoppingBag size={14} aria-hidden="true" />
                              <span>{cartAdding === rx.id ? 'Adding to cart…' : 'Order Prescribed Medicines'}</span>
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              loading={ordering === rx.id}
                              onClick={() => placeOrder(rx.id)}
                            >
                              <span>{ordering === rx.id ? 'Placing…' : 'Order through VitaFlow pharmacy'}</span>
                            </Button>
                          </div>
                          <span className={styles.hint}>
                            You can also take the signed PDF to any external pharmacy.
                          </span>
                        </>
                      )
                    )}
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {followUpFor && (
        <SlotPickerModal
          isOpen={Boolean(followUpFor)}
          doctorId={followUpFor.doctorId}
          doctorName={followUpFor.doctorName}
          title="Book follow-up"
          confirmLabel="Book follow-up"
          showConsultationTypeToggle
          defaultConsultationType="VIDEO"
          onClose={() => setFollowUpFor(null)}
          onConfirm={async (slotId, consultationType) => {
            await appointmentsApi.bookFollowUp({
              originalAppointmentId: followUpFor.appointmentId,
              slotId,
              consultationType,
            });
            setFollowUpBooked((prev) => {
              const next = new Set(prev);
              next.add(followUpFor.id);
              return next;
            });
          }}
        />
      )}
    </EditorialPage>
  );
};
