import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  CalendarClock,
  ChevronRight,
  Download,
  MapPin,
  Pill,
  Receipt,
  ShoppingBag,
  Stethoscope,
  Video,
} from 'lucide-react';
import type { Appointment, Prescription } from '../types';
import { appointmentsApi, paymentsApi, prescriptionsApi } from '../services/api';
import { addPrescriptionToCart, downloadPdfBlob } from '../utils/pharmacyCartUtils';
import { EditorialPage, StaggerItem, StaggerList } from '../motion/primitives';
import { Badge, Banner, Button, EmptyState, Spinner, type BadgeTone } from '../ui';
import styles from './PatientHistoryPage.module.css';

function formatSlot(iso?: string): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function statusTone(status: Appointment['status']): BadgeTone {
  switch (status) {
    case 'COMPLETED':
      return 'low';
    case 'BOOKED':
    case 'CONFIRMED':
      return 'accent';
    case 'CANCELLED':
      return 'high';
    case 'NO_SHOW':
    case 'EXPIRED':
      return 'neutral';
  }
}

function statusLabel(status: Appointment['status']): string {
  switch (status) {
    case 'COMPLETED':
      return 'Completed';
    case 'BOOKED':
      return 'Upcoming';
    case 'CONFIRMED':
      return 'Confirmed';
    case 'CANCELLED':
      return 'Cancelled';
    case 'NO_SHOW':
      return 'Missed';
    case 'EXPIRED':
      return 'Expired';
  }
}

export const PatientHistoryPage: React.FC = () => {
  const navigate = useNavigate();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);

  const handleDownloadRx = async (rxId: string) => {
    try {
      setBusyActionId(`rx-${rxId}`);
      await downloadPdfBlob(prescriptionsApi.pdfUrl(rxId), `prescription-${rxId}.pdf`);
    } catch {
      alert('Prescription download failed. Please try again.');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleDownloadInvoice = async (apptId: string) => {
    try {
      setBusyActionId(`inv-${apptId}`);
      await downloadPdfBlob(
        paymentsApi.appointmentReceiptPdfUrl(apptId),
        `VitaFlow_Invoice_${apptId}.pdf`,
      );
    } catch {
      alert('Invoice download failed. Please try again.');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleOrderFromRx = async (rx: Prescription) => {
    try {
      setBusyActionId(`order-${rx.id}`);
      await addPrescriptionToCart(rx);
      navigate('/cart');
    } catch {
      alert('Could not add medicines to cart.');
    } finally {
      setBusyActionId(null);
    }
  };

  useEffect(() => {
    setLoading(true);
    setError(null);
    Promise.all([
      appointmentsApi.mine(),
      prescriptionsApi.mine().catch(() => [] as Prescription[]),
    ])
      .then(([a, p]) => {
        setAppointments(a);
        setPrescriptions(p);
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load history'))
      .finally(() => setLoading(false));
  }, []);

  const rxByAppointment = useMemo(() => {
    const m = new Map<string, Prescription[]>();
    for (const rx of prescriptions) {
      (m.get(rx.appointmentId) ?? m.set(rx.appointmentId, []).get(rx.appointmentId)!).push(rx);
    }
    return m;
  }, [prescriptions]);

  const timeline = useMemo(() => {
    return [...appointments].sort((a, b) => {
      const ta = new Date(a.slotAt ?? a.createdAt).getTime();
      const tb = new Date(b.slotAt ?? b.createdAt).getTime();
      return tb - ta;
    });
  }, [appointments]);

  const stats = useMemo(() => {
    const total = appointments.length;
    const completed = appointments.filter((a) => a.status === 'COMPLETED').length;
    const upcoming = appointments.filter((a) => a.status === 'BOOKED' || a.status === 'CONFIRMED').length;
    const uniqueDoctors = new Set(appointments.map((a) => a.doctorId)).size;
    return { total, completed, upcoming, uniqueDoctors };
  }, [appointments]);

  return (
    <EditorialPage className={styles.page}>
      <header className={styles.header}>
        <span className={styles.eyebrow}>Timeline</span>
        <h1 className={styles.title}>Your care history</h1>
        <p className={styles.subtitle}>
          Every consultation, prescription, and triage note together in one chronological record.
        </p>
      </header>

      {loading && <Spinner label="Loading care history…" />}
      {error && <Banner tone="danger">{error}</Banner>}

      {!loading && !error && (
        <>
          <div className={styles.statsGrid}>
            {[
              { label: 'Total visits', value: stats.total, icon: Calendar },
              { label: 'Completed', value: stats.completed, icon: Stethoscope },
              { label: 'Upcoming', value: stats.upcoming, icon: CalendarClock },
              { label: 'Unique doctors', value: stats.uniqueDoctors, icon: Stethoscope },
            ].map((tile) => (
              <div key={tile.label} className={styles.statCard}>
                <div className={styles.statLabel}>
                  <tile.icon size={13} aria-hidden="true" />
                  <span>{tile.label}</span>
                </div>
                <div className={styles.statValue}>{tile.value}</div>
              </div>
            ))}
          </div>

          {timeline.length === 0 ? (
            <EmptyState
              icon={<Calendar size={20} aria-hidden="true" />}
              title="No visits recorded yet"
              description="Your care history will populate once you complete your first consultation."
              action={<Button onClick={() => navigate('/book')}>Start AI Triage</Button>}
            />
          ) : (
            <StaggerList className={styles.timeline}>
              {timeline.map((appt) => {
                const rxList = rxByAppointment.get(appt.id) ?? [];
                const signedRx = rxList.filter((r) => r.status === 'SIGNED' || r.status === 'VOIDED');

                return (
                  <StaggerItem key={appt.id} className={styles.visitCard}>
                    <div className={styles.visitTop}>
                      <div>
                        <div className={styles.visitWhen}>{formatSlot(appt.slotAt)}</div>
                        <div className={styles.visitDocRow}>
                          <span className={styles.visitDoc}>{appt.doctorName ?? 'Doctor'}</span>
                          <span className={styles.visitSpec}>
                            &middot; {appt.doctorSpecialty ?? 'General'}
                          </span>
                          {appt.parentAppointmentId && (
                            <Badge tone="low" mono>
                              Follow-up
                            </Badge>
                          )}
                        </div>
                        {appt.chiefComplaint && (
                          <p className={styles.complaint}>{appt.chiefComplaint}</p>
                        )}
                      </div>
                      <Badge tone={statusTone(appt.status)} mono>
                        {statusLabel(appt.status)}
                      </Badge>
                    </div>

                    <div className={styles.metaRow}>
                      <span className={styles.metaItem}>
                        {appt.consultationType === 'VIDEO' ? (
                          <>
                            <Video size={13} aria-hidden="true" />
                            <span>Video consult</span>
                          </>
                        ) : (
                          <>
                            <MapPin size={13} aria-hidden="true" />
                            <span>In-person</span>
                          </>
                        )}
                      </span>
                      {signedRx.length > 0 && (
                        <span className={styles.metaItem}>
                          <Pill size={13} aria-hidden="true" />
                          <span>
                            {signedRx.length} {signedRx.length === 1 ? 'prescription' : 'prescriptions'}
                          </span>
                        </span>
                      )}
                      {appt.rescheduleCount != null && appt.rescheduleCount > 0 && (
                        <span className={styles.metaItem}>
                          <CalendarClock size={13} aria-hidden="true" />
                          <span>Rescheduled {appt.rescheduleCount}×</span>
                        </span>
                      )}
                    </div>

                    {signedRx.length > 0 && (
                      <div className={styles.rxBox}>
                        {signedRx.map((rx) => (
                          <div key={rx.id}>
                            <strong>
                              {rx.items.length} {rx.items.length === 1 ? 'medication' : 'medications'}
                            </strong>
                            {rx.items.slice(0, 2).map((it) => (
                              <span key={it.drugName}>
                                {' · '}
                                {it.drugName} {it.dose}
                              </span>
                            ))}
                            {rx.items.length > 2 && <span> and {rx.items.length - 2} more</span>}
                            {rx.followUpAfterDays && (
                              <span className={styles.rxHighlight}>
                                {' · follow-up in '}
                                {rx.followUpAfterDays}d
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    <div className={styles.actions}>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => navigate(`/appointments/${appt.id}`)}
                      >
                        <span>Open visit</span>
                        <ChevronRight size={13} aria-hidden="true" />
                      </Button>

                      {appt.status === 'COMPLETED' && (
                        <Button
                          size="sm"
                          variant="secondary"
                          loading={busyActionId === `inv-${appt.id}`}
                          onClick={() => handleDownloadInvoice(appt.id)}
                        >
                          <Receipt size={13} aria-hidden="true" />
                          <span>Invoice (PDF)</span>
                        </Button>
                      )}

                      {signedRx.length > 0 && (
                        <>
                          <Button
                            size="sm"
                            loading={busyActionId === `rx-${signedRx[0].id}`}
                            onClick={() => handleDownloadRx(signedRx[0].id)}
                          >
                            <Download size={13} aria-hidden="true" />
                            <span>Download Rx (PDF)</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="soft"
                            loading={busyActionId === `order-${signedRx[0].id}`}
                            onClick={() => handleOrderFromRx(signedRx[0])}
                          >
                            <ShoppingBag size={13} aria-hidden="true" />
                            <span>Order Medicines</span>
                          </Button>
                        </>
                      )}
                    </div>
                  </StaggerItem>
                );
              })}
            </StaggerList>
          )}
        </>
      )}
    </EditorialPage>
  );
};

export default PatientHistoryPage;
