import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  CalendarClock,
  Clock,
  Download,
  FileText,
  MapPin,
  Receipt,
  ShoppingBag,
  Video,
  XCircle,
} from 'lucide-react';
import type { Appointment, Prescription } from '../types';
import { appointmentsApi, paymentsApi, prescriptionsApi } from '../services/api';
import { EditorialPage } from '../motion/primitives';
import { Banner, Button, Spinner, UrgencyTag } from '../ui';
import { DoctorPortrait } from './DoctorPortrait';
import { CancelRefundModal } from './CancelRefundModal';
import { MeetingSummaryModal } from './MeetingSummaryModal';
import { SlotPickerModal } from './SlotPickerModal';
import { formatAppointmentSlot, getAppointmentStatusDetails } from '../utils/appointmentStatus';
import { addPrescriptionToCart, downloadPdfBlob } from '../utils/pharmacyCartUtils';
import styles from './AppointmentDetail.module.css';

function formatSlot(iso?: string): string {
  return formatAppointmentSlot(iso);
}

export const AppointmentDetail: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [appt, setAppt] = useState<Appointment | null>(null);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [isRescheduleModalOpen, setIsRescheduleModalOpen] = useState(false);
  const [showSummaryModal, setShowSummaryModal] = useState(false);
  const [refundSummary, setRefundSummary] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setError(null);
    Promise.all([
      appointmentsApi.get(id),
      prescriptionsApi.listForAppointment(id).catch(() => [] as Prescription[]),
    ])
      .then(([a, p]) => {
        setAppt(a);
        setPrescriptions(p);
      })
      .catch((err) => setError(err.message || 'Could not load appointment'))
      .finally(() => setLoading(false));
  }, [id]);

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

  const handleOrderMedicines = async (rx: Prescription) => {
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

  const details = appt ? getAppointmentStatusDetails(appt) : null;
  const canCancel = details ? details.canCancel : false;

  return (
    <EditorialPage className={styles.page}>
      <div className={styles.backRow}>
        <Button variant="ghost" size="sm" onClick={() => navigate(-1)}>
          <ArrowLeft size={15} aria-hidden="true" />
          <span>Back</span>
        </Button>
      </div>

      {loading && <Spinner label="Loading appointment details…" />}
      {error && <Banner tone="danger">{error}</Banner>}

      {appt && (
        <article className={styles.card}>
          <div className={styles.header}>
            <DoctorPortrait
              id={appt.doctorId}
              avatarUrl={appt.doctorAvatarUrl}
              name={appt.doctorName}
              size={60}
            />
            <div className={styles.identity}>
              <h1 className={styles.title}>{appt.doctorName}</h1>
              <div className={styles.sub}>
                {appt.doctorSpecialty} &middot; {appt.doctorHospital}
              </div>
            </div>
            <UrgencyTag level={appt.urgency} />
          </div>

          <div className={styles.metaGrid}>
            <div className={styles.metaItem}>
              <Calendar size={15} className={styles.metaIcon} aria-hidden="true" />
              <span>
                <strong>Date:</strong> <span className={styles.mono}>{formatSlot(appt.slotAt)}</span>
              </span>
            </div>
            <div className={styles.metaItem}>
              {appt.consultationType === 'VIDEO' ? (
                <Video size={15} className={styles.metaIcon} aria-hidden="true" />
              ) : (
                <MapPin size={15} className={styles.metaIcon} aria-hidden="true" />
              )}
              <span>
                <strong>Mode:</strong>{' '}
                {appt.consultationType === 'VIDEO'
                  ? 'Encrypted video consult'
                  : 'In-person at hospital'}
              </span>
            </div>
            <div className={styles.metaItem}>
              <Clock size={15} className={styles.metaIcon} aria-hidden="true" />
              <span>
                <strong>Status:</strong> {details?.label || appt.status}
              </span>
            </div>
          </div>

          {details?.key === 'EXPIRED' && (
            <Banner tone="danger" title="Appointment Expired">
              Scheduled slot ({formatSlot(appt.slotAt)}) passed without attendance. The consultation room is closed.
            </Banner>
          )}

          {(appt.status === 'CANCELLED' || refundSummary) && (
            <Banner tone="danger" title="Appointment Cancelled">
              {refundSummary || 'Your reserved slot has been released.'}
            </Banner>
          )}

          {appt.chiefComplaint && (
            <div>
              <div className={styles.sectionLabel}>Reported concern</div>
              <p className={styles.complaintText}>{appt.chiefComplaint}</p>
            </div>
          )}

          <div className={styles.actions}>
            {details?.canJoinCall && appt.consultationType === 'VIDEO' && (
              <Button onClick={() => navigate(`/consultation/${appt.id}`)}>
                <Video size={15} aria-hidden="true" />
                <span>Enter Video Consultation</span>
              </Button>
            )}

            {appt.consultationType === 'VIDEO' && appt.status === 'COMPLETED' && (
              <Button onClick={() => setShowSummaryModal(true)}>
                <FileText size={15} aria-hidden="true" />
                <span>View Consultation Summary</span>
              </Button>
            )}

            {(details?.key === 'EXPIRED' || details?.key === 'CANCELLED') && (
              <Button onClick={() => navigate('/book')}>
                <Calendar size={15} aria-hidden="true" />
                <span>Book New Consultation</span>
              </Button>
            )}

            {appt.status === 'COMPLETED' && (
              <Button
                variant="secondary"
                loading={busyActionId === `inv-${appt.id}`}
                onClick={() => handleDownloadInvoice(appt.id)}
              >
                <Receipt size={15} aria-hidden="true" />
                <span>Download Invoice (PDF)</span>
              </Button>
            )}

            {prescriptions
              .filter((p) => p.status === 'SIGNED')
              .map((rx) => (
                <React.Fragment key={rx.id}>
                  <Button
                    loading={busyActionId === `rx-${rx.id}`}
                    onClick={() => handleDownloadRx(rx.id)}
                  >
                    <Download size={15} aria-hidden="true" />
                    <span>Download Prescription (PDF)</span>
                  </Button>
                  {rx.items && rx.items.length > 0 && (
                    <Button
                      variant="soft"
                      loading={busyActionId === `order-${rx.id}`}
                      onClick={() => handleOrderMedicines(rx)}
                    >
                      <ShoppingBag size={15} aria-hidden="true" />
                      <span>Order Prescribed Medicines</span>
                    </Button>
                  )}
                </React.Fragment>
              ))}

            <Button variant="secondary" onClick={() => navigate('/prescriptions')}>
              View all prescriptions
            </Button>

            {canCancel && (
              <>
                <Button variant="secondary" onClick={() => setIsRescheduleModalOpen(true)}>
                  <CalendarClock size={14} aria-hidden="true" />
                  <span>Reschedule</span>
                </Button>
                <Button variant="dangerSoft" onClick={() => setIsCancelModalOpen(true)}>
                  <XCircle size={14} aria-hidden="true" />
                  <span>Cancel &amp; Refund Policy</span>
                </Button>
              </>
            )}
          </div>

          {appt.rescheduleCount != null && appt.rescheduleCount > 0 && (
            <div className={styles.rescheduleMeta}>
              <CalendarClock size={12} aria-hidden="true" />
              <span>
                Rescheduled {appt.rescheduleCount}{' '}
                {appt.rescheduleCount === 1 ? 'time' : 'times'}
                {appt.lastRescheduledAt &&
                  ` · last change ${new Date(appt.lastRescheduledAt).toLocaleDateString()}`}
              </span>
            </div>
          )}
        </article>
      )}

      {appt && (
        <CancelRefundModal
          isOpen={isCancelModalOpen}
          appointmentId={appt.id}
          doctorName={appt.doctorName}
          slotTimeStr={formatSlot(appt.slotAt)}
          onClose={() => setIsCancelModalOpen(false)}
          onSuccess={(res) => {
            setAppt((prev) => (prev ? { ...prev, status: 'CANCELLED' } : null));
            setRefundSummary(
              `Refund processed: ₹${(res.refundAmountPaise / 100).toFixed(2)} (${res.refundPercentage}% refund under tier ${res.tier}).`,
            );
          }}
        />
      )}

      {appt && isRescheduleModalOpen && (
        <SlotPickerModal
          isOpen={isRescheduleModalOpen}
          doctorId={appt.doctorId}
          doctorName={appt.doctorName}
          title="Reschedule appointment"
          confirmLabel="Confirm new time"
          excludeSlotId={appt.slotId}
          onClose={() => setIsRescheduleModalOpen(false)}
          onConfirm={async (newSlotId) => {
            const updated = await appointmentsApi.reschedule(appt.id, newSlotId);
            setAppt(updated);
          }}
        />
      )}

      {appt && showSummaryModal && (
        <MeetingSummaryModal appointment={appt} onClose={() => setShowSummaryModal(false)} />
      )}
    </EditorialPage>
  );
};
