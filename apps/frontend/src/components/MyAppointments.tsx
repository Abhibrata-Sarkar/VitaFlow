import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  Calendar,
  Clock,
  FileText,
  MapPin,
  Star,
  Video,
  X,
  XCircle,
} from 'lucide-react';
import type { Appointment } from '../types';
import { appointmentsApi, earlyInvitationsApi } from '../services/api';
import { EditorialPage, SlidingTabs } from '../motion/primitives';
import { staggerItemVariants } from '../motion/springs';
import { Badge, Banner, Button, EmptyState, Spinner, UrgencyTag } from '../ui';
import { DoctorPortrait } from './DoctorPortrait';
import { DoctorReviewModal } from './DoctorReviewModal';
import { CancelRefundModal } from './CancelRefundModal';
import { MeetingSummaryModal } from './MeetingSummaryModal';
import {
  formatAppointmentSlot,
  getAppointmentStatusDetails,
  isAppointmentExpired,
} from '../utils/appointmentStatus';
import styles from './MyAppointments.module.css';

type Tab = 'upcoming' | 'past' | 'cancelled';

function tabFor(a: Appointment): Tab {
  if (a.status === 'CANCELLED') return 'cancelled';
  if (a.status === 'COMPLETED' || a.status === 'NO_SHOW' || isAppointmentExpired(a.slotAt, a.status)) {
    return 'past';
  }
  return 'upcoming';
}

function formatSlot(iso?: string): string {
  return formatAppointmentSlot(iso);
}

function formatTimeOnly(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function getCheckInOpenTimeIso(appt: Appointment): string | undefined {
  if (appt.checkInOpenAt) return appt.checkInOpenAt;
  const anchor = appt.windowStart || appt.slotAt;
  if (!anchor) return undefined;
  const t = new Date(anchor).getTime();
  if (isNaN(t)) return undefined;
  return new Date(t - 15 * 60 * 1000).toISOString();
}

function queueBadgeLabel(queueStatus?: Appointment['queueStatus']): string | null {
  switch (queueStatus) {
    case 'SCHEDULED':
      return 'Queue: Scheduled';
    case 'CHECK_IN_OPEN':
      return 'Check-in Open';
    case 'WAITING':
      return 'In Queue';
    case 'CLAIMED':
    case 'DOCTOR_READY':
      return 'Doctor Ready';
    case 'IN_PROGRESS':
      return 'In Session';
    default:
      return null;
  }
}

export const MyAppointments: React.FC = () => {
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('upcoming');
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reviewingAppt, setReviewingAppt] = useState<Appointment | null>(null);
  const [cancelModalAppt, setCancelModalAppt] = useState<Appointment | null>(null);
  const [summaryAppt, setSummaryAppt] = useState<Appointment | null>(null);
  const [pendingInvitesByAppt, setPendingInvitesByAppt] = useState<Record<string, string>>({});
  const [busyActionId, setBusyActionId] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState<string | null>(null);

  const reload = useCallback(() => {
    setLoading(true);
    setError(null);
    Promise.all([appointmentsApi.mine(), earlyInvitationsApi.mine().catch(() => [])])
      .then(([appts, invites]) => {
        setAppointments(appts);
        const map: Record<string, string> = {};
        for (const inv of invites || []) {
          if (inv.status === 'PENDING' && inv.appointmentId) {
            map[inv.appointmentId] = inv.id;
          }
        }
        setPendingInvitesByAppt(map);
      })
      .catch((err) => setError(err.message || 'Failed to load appointments'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    reload();
    const interval = window.setInterval(reload, 15000);
    return () => window.clearInterval(interval);
  }, [reload]);

  const showBanner = (msg: string) => {
    setActionBanner(msg);
    window.setTimeout(() => setActionBanner((prev) => (prev === msg ? null : prev)), 4000);
  };

  const handleCheckIn = async (appointmentId: string) => {
    setBusyActionId(appointmentId);
    try {
      const res = await appointmentsApi.checkIn(appointmentId);
      showBanner(res.message || 'Checked in! You are now in the waiting queue.');
      reload();
    } catch (err: unknown) {
      showBanner(err instanceof Error ? err.message : 'Could not check in right now.');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleJoinConsultation = async (appt: Appointment) => {
    const isDoctorReady =
      appt.queueStatus === 'DOCTOR_READY' ||
      appt.queueStatus === 'CLAIMED' ||
      appt.queueStatus === 'IN_PROGRESS';
    const isWaiting = appt.queueStatus === 'WAITING';
    const isCheckInOpen = Boolean(appt.eligibleForWaitingRoom || appt.queueStatus === 'CHECK_IN_OPEN');

    if (isDoctorReady) {
      if (appt.consultationType === 'VIDEO') {
        navigate(`/consultation/${appt.id}`);
      } else {
        showBanner('Your doctor is ready for your in-person consultation!');
      }
      return;
    }

    if (isWaiting) {
      showBanner('You are in the waiting queue. Please wait for your doctor to call you.');
      return;
    }

    if (isCheckInOpen) {
      await handleCheckIn(appt.id);
      return;
    }

    const openIso = getCheckInOpenTimeIso(appt);
    showBanner(
      openIso
        ? `Queue check-in opens 15 minutes before your window (at ${formatSlot(openIso)}).`
        : 'Queue check-in is not open yet. It opens 15 minutes before your appointment window.',
    );
  };

  const handleRespondEarlyInvite = async (inviteId: string, accept: boolean) => {
    setBusyActionId(inviteId);
    try {
      await (accept ? earlyInvitationsApi.accept(inviteId) : earlyInvitationsApi.decline(inviteId));
      showBanner(
        accept
          ? 'Earlier consultation accepted! You are now in the waiting queue.'
          : 'Original appointment window preserved.',
      );
      reload();
    } catch (err: unknown) {
      showBanner(err instanceof Error ? err.message : 'Could not respond to invitation.');
    } finally {
      setBusyActionId(null);
    }
  };

  const filtered = appointments.filter((a) => tabFor(a) === tab);
  const counts = {
    upcoming: appointments.filter((a) => tabFor(a) === 'upcoming').length,
    past: appointments.filter((a) => tabFor(a) === 'past').length,
    cancelled: appointments.filter((a) => tabFor(a) === 'cancelled').length,
  };

  return (
    <EditorialPage className={styles.page}>
      <header className={styles.header}>
        <div>
          <span className={styles.eyebrow}>Visits &amp; billing</span>
          <h1 className={styles.title}>My Consultations</h1>
          <p className={styles.subtitle}>Track your upcoming, completed, and cancelled visits.</p>
        </div>
        <Button variant="obsidian" onClick={() => navigate('/book')}>
          <Calendar size={15} aria-hidden="true" />
          <span>Book New Consultation</span>
        </Button>
      </header>

      {actionBanner && (
        <div className={styles.bannerSlot}>
          <Banner
            tone="info"
            action={
              <button
                type="button"
                aria-label="Dismiss message"
                className={styles.dismissBtn}
                onClick={() => setActionBanner(null)}
              >
                <X size={15} aria-hidden="true" />
              </button>
            }
          >
            {actionBanner}
          </Banner>
        </div>
      )}

      <div className={styles.tabsRow}>
        <SlidingTabs
          layoutId="my-appointments-tabs"
          activeId={tab}
          onChange={setTab}
          ariaLabel="Appointment filter"
          items={[
            { id: 'upcoming', label: 'Upcoming', count: counts.upcoming },
            { id: 'past', label: 'Past', count: counts.past },
            { id: 'cancelled', label: 'Cancelled', count: counts.cancelled },
          ]}
        />
      </div>

      {loading && <Spinner label="Loading consultations…" />}

      {error && (
        <div className={styles.bannerSlot}>
          <Banner tone="danger">{error}</Banner>
        </div>
      )}

      {!loading && !error && filtered.length === 0 && (
        <EmptyState
          icon={<Calendar size={20} aria-hidden="true" />}
          title={`Nothing in ${tab}`}
          description={
            tab === 'upcoming'
              ? 'Book a consultation to populate your upcoming visit timeline.'
              : 'Your visit history will appear here as you use VitaFlow.'
          }
          action={
            tab === 'upcoming' ? (
              <Button onClick={() => navigate('/book')}>Start Triage &amp; Booking</Button>
            ) : undefined
          }
        />
      )}

      {!loading && !error && filtered.length > 0 && (
        <div className={styles.list}>
          <AnimatePresence>
            {filtered.map((appt) => {
              const details = getAppointmentStatusDetails(appt);
              const qLabel = queueBadgeLabel(appt.queueStatus);
              const isQueueActive =
                appt.queueStatus === 'WAITING' ||
                appt.queueStatus === 'DOCTOR_READY' ||
                appt.queueStatus === 'CLAIMED';
              const inviteId = appt.pendingInvitationId || pendingInvitesByAppt[appt.id];

              return (
                <motion.article
                  key={appt.id}
                  layout
                  variants={staggerItemVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  className={styles.row}
                >
                  <div className={styles.rowHead}>
                    <div className={styles.docIdentity}>
                      <DoctorPortrait
                        id={appt.doctorId}
                        avatarUrl={appt.doctorAvatarUrl}
                        name={appt.doctorName}
                        size={48}
                      />
                      <div>
                        <h2 className={styles.docName}>{appt.doctorName ?? 'Attending physician'}</h2>
                        <div className={styles.docMeta}>
                          {appt.doctorSpecialty}
                          {appt.doctorHospital ? ` · ${appt.doctorHospital}` : ''}
                        </div>
                      </div>
                    </div>
                    <div className={styles.badgesRow}>
                      {!details.isPast && details.key !== 'CANCELLED' && qLabel ? (
                        <Badge tone={isQueueActive ? 'accent' : 'neutral'} mono>
                          {qLabel}
                        </Badge>
                      ) : (
                        <UrgencyTag level={appt.urgency} compact />
                      )}
                      <Badge
                        tone={
                          details.key === 'COMPLETED' || details.key === 'LIVE_NOW'
                            ? 'mint'
                            : details.key === 'EXPIRED'
                            ? 'high'
                            : 'neutral'
                        }
                        mono
                      >
                        {details.label}
                      </Badge>
                    </div>
                  </div>

                  <div className={styles.infoStrip}>
                    <span className={styles.infoItem}>
                      <Clock size={14} className={styles.infoIcon} aria-hidden="true" />
                      <span className={styles.mono}>
                        {appt.windowStart
                          ? `${formatSlot(appt.windowStart)}${appt.windowEnd ? `–${formatTimeOnly(appt.windowEnd)}` : ''}`
                          : formatSlot(appt.slotAt)}
                      </span>
                    </span>
                    <span className={styles.infoItem}>
                      {appt.consultationType === 'VIDEO' ? (
                        <Video size={14} className={styles.infoIcon} aria-hidden="true" />
                      ) : (
                        <MapPin size={14} className={styles.infoIcon} aria-hidden="true" />
                      )}
                      <span>{appt.consultationType === 'VIDEO' ? 'Telehealth' : 'In-Person'}</span>
                    </span>
                    <span className={styles.infoItem}>
                      <FileText size={14} className={styles.infoIcon} aria-hidden="true" />
                      <span className={styles.mono}>{appt.id.slice(0, 8)}</span>
                    </span>
                  </div>

                  {!details.isPast &&
                    details.key !== 'CANCELLED' &&
                    (!appt.queueStatus || appt.queueStatus === 'SCHEDULED') &&
                    !appt.eligibleForWaitingRoom &&
                    !appt.checkedInAt && (
                      <Banner tone="info">
                        Check-in opens 15 min before your window
                        {getCheckInOpenTimeIso(appt) ? ` (${formatSlot(getCheckInOpenTimeIso(appt))})` : ''}.
                      </Banner>
                    )}

                  {!details.isPast &&
                    details.key !== 'CANCELLED' &&
                    (appt.eligibleForWaitingRoom || appt.queueStatus === 'CHECK_IN_OPEN') &&
                    !appt.checkedInAt && (
                      <Banner tone="success">
                        Check-in is open. Join the waiting queue so your doctor can call you in.
                      </Banner>
                    )}

                  {appt.queueStatus === 'WAITING' && (
                    <Banner tone="info">You are checked in and waiting in the doctor’s queue.</Banner>
                  )}

                  {(appt.queueStatus === 'DOCTOR_READY' || appt.queueStatus === 'CLAIMED') && (
                    <Banner tone="success">Your doctor is ready — join the consultation now.</Banner>
                  )}

                  {!details.isPast &&
                    details.key !== 'CANCELLED' &&
                    appt.earlyInvitationStatus === 'PENDING' &&
                    inviteId && (
                      <Banner tone="warning" title="Earlier Consultation Offer">
                        <p>
                          Your doctor offered an earlier slot. Accept to join the queue now, or keep your original window.
                        </p>
                        <div className={styles.inviteActions}>
                          <Button
                            size="sm"
                            loading={busyActionId === inviteId}
                            onClick={() => handleRespondEarlyInvite(inviteId, true)}
                          >
                            Accept &amp; Join Queue
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={busyActionId === inviteId}
                            onClick={() => handleRespondEarlyInvite(inviteId, false)}
                          >
                            Keep Original Window
                          </Button>
                        </div>
                      </Banner>
                    )}

                  {details.key === 'EXPIRED' && (
                    <Banner tone="danger" title="Consultation Expired">
                      The scheduled slot elapsed without attendance. The room is now closed.
                    </Banner>
                  )}

                  {appt.chiefComplaint && (
                    <p className={styles.complaint}>
                      <strong>Reported concern:</strong> {appt.chiefComplaint}
                    </p>
                  )}

                  <div className={styles.rowActions}>
                    {!details.isPast && details.key !== 'CANCELLED' && (
                      <Button
                        size="sm"
                        loading={busyActionId === appt.id}
                        variant={
                          appt.queueStatus === 'DOCTOR_READY' ||
                          appt.queueStatus === 'CLAIMED' ||
                          appt.eligibleForWaitingRoom ||
                          appt.queueStatus === 'CHECK_IN_OPEN'
                            ? 'primary'
                            : 'secondary'
                        }
                        onClick={() => handleJoinConsultation(appt)}
                      >
                        {appt.consultationType === 'VIDEO' ? (
                          <Video size={14} aria-hidden="true" />
                        ) : (
                          <Clock size={14} aria-hidden="true" />
                        )}
                        <span>
                          {busyActionId === appt.id
                            ? 'Joining Queue…'
                            : appt.queueStatus === 'DOCTOR_READY' || appt.queueStatus === 'CLAIMED'
                            ? 'Join Consultation'
                            : appt.queueStatus === 'WAITING'
                            ? 'In Queue (Waiting)'
                            : appt.eligibleForWaitingRoom || appt.queueStatus === 'CHECK_IN_OPEN'
                            ? 'Join Queue'
                            : 'Join Consultation'}
                        </span>
                      </Button>
                    )}

                    {details.key === 'COMPLETED' && appt.consultationType === 'VIDEO' && (
                      <Button size="sm" variant="secondary" onClick={() => setSummaryAppt(appt)}>
                        <FileText size={14} aria-hidden="true" />
                        <span>Meeting Summary</span>
                      </Button>
                    )}

                    {(details.key === 'EXPIRED' || details.key === 'CANCELLED') && (
                      <Button size="sm" onClick={() => navigate('/book')}>
                        <Calendar size={14} aria-hidden="true" />
                        <span>Book Again</span>
                      </Button>
                    )}

                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => navigate(`/appointments/${appt.id}`)}
                    >
                      View details
                    </Button>

                    {appt.status === 'COMPLETED' && (
                      <Button size="sm" variant="soft" onClick={() => setReviewingAppt(appt)}>
                        <Star size={14} aria-hidden="true" />
                        <span>Rate Doctor</span>
                      </Button>
                    )}

                    {details.canCancel && (
                      <Button size="sm" variant="dangerSoft" onClick={() => setCancelModalAppt(appt)}>
                        <XCircle size={14} aria-hidden="true" />
                        <span>Cancel &amp; Refund</span>
                      </Button>
                    )}
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {cancelModalAppt && (
        <CancelRefundModal
          isOpen={Boolean(cancelModalAppt)}
          appointmentId={cancelModalAppt.id}
          doctorName={cancelModalAppt.doctorName}
          slotTimeStr={formatSlot(cancelModalAppt.slotAt)}
          onClose={() => setCancelModalAppt(null)}
          onSuccess={() => reload()}
        />
      )}

      {reviewingAppt && (
        <DoctorReviewModal
          isOpen={Boolean(reviewingAppt)}
          onClose={() => setReviewingAppt(null)}
          appointmentId={reviewingAppt.id}
          doctorId={reviewingAppt.doctorId}
          doctorName={reviewingAppt.doctorName}
          doctorSpecialty={reviewingAppt.doctorSpecialty}
          doctorAvatarUrl={reviewingAppt.doctorAvatarUrl}
          onSuccess={() => reload()}
        />
      )}

      {summaryAppt && (
        <MeetingSummaryModal appointment={summaryAppt} onClose={() => setSummaryAppt(null)} />
      )}
    </EditorialPage>
  );
};
