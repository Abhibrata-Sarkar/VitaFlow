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
import { Badge, Banner, Button, Spinner, UrgencyTag } from '../ui';
import storyCoastalImg from '../assets/story-coastal.jpg';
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
  const [heroImgFailed, setHeroImgFailed] = useState(false);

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
  const signedPrescriptions = prescriptions.filter((p) => p.status === 'SIGNED');

  return (
    <EditorialPage className={styles.page}>
      {/* Full-Width Atmospheric Visit Banner */}
      <header className={styles.heroBanner}>
        {!heroImgFailed && (
          <img
            src={storyCoastalImg}
            alt=""
            className={styles.heroImg}
            aria-hidden="true"
            onError={() => setHeroImgFailed(true)}
          />
        )}
        <div className={styles.heroScrim} aria-hidden="true" />

        <div className={styles.heroInner}>
          <button type="button" onClick={() => navigate(-1)} className={styles.heroBackBtn}>
            <ArrowLeft size={14} aria-hidden="true" />
            <span>Back</span>
          </button>

          {appt && (
            <div className={styles.heroContent}>
              <div>
                <span className={styles.heroEyebrow}>
                  Visit ref · {appt.id.slice(0, 8).toUpperCase()}
                </span>
                <h1 className={styles.heroTitle}>{appt.doctorName}</h1>
                <p className={styles.heroSub}>
                  {appt.doctorSpecialty}
                  {appt.doctorHospital ? ` · ${appt.doctorHospital}` : ''}
                </p>
              </div>
              <div className={styles.heroBadges}>
                <UrgencyTag level={appt.urgency} />
                <Badge tone={appt.status === 'COMPLETED' ? 'mint' : 'neutral'} mono>
                  {details?.label || appt.status}
                </Badge>
              </div>
            </div>
          )}
        </div>
      </header>

      {loading && (
        <div className={styles.statePad}>
          <Spinner label="Loading appointment details…" />
        </div>
      )}

      {error && (
        <div className={styles.statePad}>
          <Banner tone="danger">{error}</Banner>
        </div>
      )}

      {/* Clean Asymmetric 65 / 35 Split */}
      {appt && (
        <div className={styles.splitGrid}>
          {/* Left (~65%): Timeline, Triage Brief & Actions */}
          <main className={styles.mainCol}>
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

            <section className={styles.sectionBlock}>
              <span className={styles.sectionLabel}>Visit timeline</span>
              <dl className={styles.metaList}>
                <div className={styles.metaRow}>
                  <dt className={styles.metaKey}>
                    <Calendar size={14} aria-hidden="true" />
                    <span>Scheduled</span>
                  </dt>
                  <dd className={`${styles.metaVal} ${styles.mono}`}>{formatSlot(appt.slotAt)}</dd>
                </div>
                <div className={styles.metaRow}>
                  <dt className={styles.metaKey}>
                    {appt.consultationType === 'VIDEO' ? (
                      <Video size={14} aria-hidden="true" />
                    ) : (
                      <MapPin size={14} aria-hidden="true" />
                    )}
                    <span>Mode</span>
                  </dt>
                  <dd className={styles.metaVal}>
                    {appt.consultationType === 'VIDEO'
                      ? 'Encrypted video consult'
                      : 'In-person at hospital'}
                  </dd>
                </div>
                <div className={styles.metaRow}>
                  <dt className={styles.metaKey}>
                    <Clock size={14} aria-hidden="true" />
                    <span>Status</span>
                  </dt>
                  <dd className={styles.metaVal}>{details?.label || appt.status}</dd>
                </div>
              </dl>
            </section>

            {appt.chiefComplaint && (
              <section className={styles.sectionBlock}>
                <span className={styles.sectionLabel}>Reported concern &amp; triage brief</span>
                <p className={styles.complaintText}>{appt.chiefComplaint}</p>
              </section>
            )}

            {signedPrescriptions.length > 0 && (
              <section className={styles.sectionBlock}>
                <span className={styles.sectionLabel}>Signed prescriptions</span>
                <div className={styles.rxActionsList}>
                  {signedPrescriptions.map((rx) => (
                    <div key={rx.id} className={styles.rxRow}>
                      <div>
                        <div className={styles.rxTitle}>
                          {rx.items.length} prescribed item{rx.items.length === 1 ? '' : 's'}
                        </div>
                        <div className={styles.rxMeta}>
                          Signed {new Date(rx.signedAt ?? rx.createdAt).toLocaleDateString()}
                        </div>
                      </div>
                      <div className={styles.rxBtns}>
                        <Button
                          size="sm"
                          variant="obsidian"
                          loading={busyActionId === `rx-${rx.id}`}
                          onClick={() => handleDownloadRx(rx.id)}
                        >
                          <Download size={14} aria-hidden="true" />
                          <span>Download Prescription (PDF)</span>
                        </Button>
                        {rx.items && rx.items.length > 0 && (
                          <Button
                            size="sm"
                            variant="soft"
                            loading={busyActionId === `order-${rx.id}`}
                            onClick={() => handleOrderMedicines(rx)}
                          >
                            <ShoppingBag size={14} aria-hidden="true" />
                            <span>Order Prescribed Medicines</span>
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {appt.rescheduleCount != null && appt.rescheduleCount > 0 && (
              <div className={styles.rescheduleMeta}>
                <CalendarClock size={13} aria-hidden="true" />
                <span>
                  Rescheduled {appt.rescheduleCount}{' '}
                  {appt.rescheduleCount === 1 ? 'time' : 'times'}
                  {appt.lastRescheduledAt &&
                    ` · last change ${new Date(appt.lastRescheduledAt).toLocaleDateString()}`}
                </span>
              </div>
            )}

            <div className={styles.actions}>
              {details?.canJoinCall && appt.consultationType === 'VIDEO' && (
                <Button variant="obsidian" onClick={() => navigate(`/consultation/${appt.id}`)}>
                  <Video size={15} aria-hidden="true" />
                  <span>Enter Video Consultation</span>
                </Button>
              )}

              {appt.consultationType === 'VIDEO' && appt.status === 'COMPLETED' && (
                <Button variant="obsidian" onClick={() => setShowSummaryModal(true)}>
                  <FileText size={15} aria-hidden="true" />
                  <span>View Consultation Summary</span>
                </Button>
              )}

              {(details?.key === 'EXPIRED' || details?.key === 'CANCELLED') && (
                <Button variant="obsidian" onClick={() => navigate('/book')}>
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
          </main>

          {/* Right (~35%): Attending Specialist & Receipt Rail */}
          <aside className={styles.sideRail}>
            <span className={styles.sectionLabel}>Attending physician</span>
            <div className={styles.docCardRow}>
              <DoctorPortrait
                id={appt.doctorId}
                avatarUrl={appt.doctorAvatarUrl}
                name={appt.doctorName}
                size={68}
              />
              <div>
                <h2 className={styles.railDocName}>{appt.doctorName}</h2>
                <p className={styles.railDocSpec}>{appt.doctorSpecialty}</p>
                {appt.doctorHospital && (
                  <p className={styles.railDocHosp}>{appt.doctorHospital}</p>
                )}
              </div>
            </div>

            <div className={styles.railMeta}>
              <div className={styles.railMetaRow}>
                <span>Reference</span>
                <span className={styles.mono}>{appt.id.slice(0, 12).toUpperCase()}</span>
              </div>
              <div className={styles.railMetaRow}>
                <span>Facility</span>
                <span>{appt.doctorHospital || 'VitaFlow Partner Clinic'}</span>
              </div>
            </div>

            <div className={styles.railLinks}>
              <Button variant="secondary" fullWidth onClick={() => navigate('/prescriptions')}>
                View all prescriptions
              </Button>
              <Button variant="ghost" fullWidth onClick={() => navigate('/appointments')}>
                Back to all visits
              </Button>
            </div>
          </aside>
        </div>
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
