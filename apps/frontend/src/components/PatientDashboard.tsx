import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  Video,
  X,
} from 'lucide-react';
import type {
  Appointment,
  PatientProfile,
  Prescription,
  User,
} from '../types';
import {
  appointmentsApi,
  prescriptionsApi,
  profileApi,
} from '../services/api';
import { EditorialPage } from '../motion/primitives';
import { GENTLE_EASE } from '../motion/springs';
import { Badge, Button, Skeleton, UrgencyTag } from '../ui';
import storyCoastalImg from '../assets/story-coastal.jpg';
import { DoctorPortrait } from './DoctorPortrait';
import { MeetingSummaryModal } from './MeetingSummaryModal';
import {
  formatAppointmentSlot,
  formatTimeRelative,
  isAppointmentExpired,
  isAppointmentLive,
  isAppointmentUpcoming,
} from '../utils/appointmentStatus';
import styles from './PatientDashboard.module.css';

interface PatientDashboardProps {
  currentUser: User;
}

function timeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatStatusLabel(status?: string): string {
  if (!status) return 'Past';
  const cleaned = status.replace(/_/g, ' ').toLowerCase();
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

export const PatientDashboard: React.FC<PatientDashboardProps> = ({ currentUser }) => {
  const navigate = useNavigate();
  const reducedMotion = useReducedMotion();

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [profile, setProfile] = useState<PatientProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedSummaryAppt, setSelectedSummaryAppt] = useState<Appointment | null>(null);

  const [symptomPrompt, setSymptomPrompt] = useState('');
  const [profileBannerDismissed, setProfileBannerDismissed] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  useEffect(() => {
    setLoading(true);
    Promise.all([appointmentsApi.mine(), prescriptionsApi.mine()])
      .then(([appts, rx]) => {
        setAppointments(appts);
        setPrescriptions(rx);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
    profileApi
      .get()
      .then(setProfile)
      .catch(() => setProfile(null));
  }, [currentUser]);

  const signedPrescriptions = useMemo(
    () => prescriptions.filter((r) => r.status === 'SIGNED'),
    [prescriptions],
  );

  const upcoming = useMemo(
    () =>
      appointments
        .filter((a) => isAppointmentLive(a.slotAt, a.status) || isAppointmentUpcoming(a.slotAt, a.status))
        .sort((a, b) => (a.slotAt && b.slotAt ? a.slotAt.localeCompare(b.slotAt) : 0)),
    [appointments],
  );

  const missedVisits = useMemo(
    () =>
      appointments
        .filter((a) => isAppointmentExpired(a.slotAt, a.status))
        .sort((a, b) => (b.slotAt && a.slotAt ? b.slotAt.localeCompare(a.slotAt) : 0)),
    [appointments],
  );

  const completedVisits = useMemo(
    () =>
      appointments
        .filter((a) => a.status === 'COMPLETED')
        .sort((a, b) => (b.slotAt && a.slotAt ? b.slotAt.localeCompare(a.slotAt) : 0)),
    [appointments],
  );

  const recentVisits = useMemo(
    () =>
      appointments
        .filter((a) => !isAppointmentLive(a.slotAt, a.status) && !isAppointmentUpcoming(a.slotAt, a.status))
        .sort((a, b) => (b.slotAt && a.slotAt ? b.slotAt.localeCompare(a.slotAt) : 0))
        .slice(0, 4),
    [appointments],
  );

  const next = upcoming[0] ?? null;
  const liveCall =
    next && next.consultationType === 'VIDEO' && isAppointmentLive(next.slotAt, next.status)
      ? next
      : null;
  const latestMissed = missedVisits[0] ?? null;

  const firstName = useMemo(() => {
    const raw = (currentUser?.fullName || '').trim();
    return raw ? raw.split(/\s+/)[0] : 'there';
  }, [currentUser?.fullName]);

  const populatedHealthItems = useMemo(() => {
    const items: Array<{ label: string; value: string }> = [];
    if (profile?.bloodGroup?.trim()) {
      items.push({ label: 'Blood group', value: profile.bloodGroup.trim() });
    }
    if (profile?.conditions?.trim()) {
      items.push({ label: 'Conditions', value: profile.conditions.trim() });
    }
    if (profile?.allergies?.trim()) {
      items.push({ label: 'Allergies', value: profile.allergies.trim() });
    }
    const emergName = profile?.emergencyContactName?.trim();
    const emergPhone = profile?.emergencyContactPhone?.trim() || currentUser?.phone?.trim();
    if (emergName || emergPhone) {
      items.push({ label: 'Emergency', value: [emergName, emergPhone].filter(Boolean).join(' · ') });
    }
    return items;
  }, [profile, currentUser?.phone]);

  const incompleteCount = useMemo(() => {
    let missing = 0;
    if (!profile?.bloodGroup && !profile?.allergies && !profile?.conditions) missing += 1;
    if (!profile?.emergencyContactPhone && !currentUser?.phone) missing += 1;
    return missing;
  }, [profile, currentUser?.phone]);

  const handleSymptomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = symptomPrompt.trim();
    if (text) navigate(`/book?complaint=${encodeURIComponent(text)}`);
    else navigate('/book');
  };

  return (
    <EditorialPage className={styles.page}>
      {/* ================= 1. FULL-BLEED ATMOSPHERIC WELCOME STAGE ================= */}
      <section className={styles.heroStage}>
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
          <div className={styles.heroTopRow}>
            <div>
              <h1 className={styles.greeting}>
                {timeGreeting()}, {firstName}
              </h1>
              <p className={styles.carePulse}>
                {loading
                  ? 'Loading care pulse…'
                  : `${appointments.length} visit${appointments.length === 1 ? '' : 's'} · ${signedPrescriptions.length} active prescription${signedPrescriptions.length === 1 ? '' : 's'}`}
              </p>
            </div>

            {liveCall && (
              <button
                type="button"
                onClick={() => navigate(`/consultation/${liveCall.id}`)}
                className={styles.liveCallPill}
              >
                <span className={styles.liveDot} aria-hidden="true" />
                <Video size={15} aria-hidden="true" />
                <span>Join Video Call</span>
                <ArrowRight size={14} aria-hidden="true" />
              </button>
            )}
          </div>

          <form onSubmit={handleSymptomSubmit} className={styles.promptBar}>
            <input
              type="text"
              value={symptomPrompt}
              onChange={(e) => setSymptomPrompt(e.target.value)}
              placeholder="How are you feeling today? Describe a symptom to start AI Triage..."
              aria-label="Describe a symptom to start AI Triage"
              className={styles.promptInput}
            />
            <button type="submit" className={styles.promptSubmitBtn}>
              <span>Start AI Triage</span>
              <ArrowUpRight size={14} strokeWidth={2.4} aria-hidden="true" />
            </button>
          </form>
        </div>
      </section>

      {/* ================= 2. BAND 1: YOUR ACTIVE CARE (60 / 40 SPLIT) ================= */}
      <motion.section
        initial={reducedMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: GENTLE_EASE }}
        className={styles.activeBand}
      >
        <div className={styles.activeSplit}>
          {/* Left (~60%): Next Upcoming Visit */}
          <div className={styles.upcomingCol}>
            <span className={styles.eyebrow}>Next upcoming visit</span>

            {loading ? (
              <div className={styles.loadingStack}>
                <Skeleton width={160} height={14} />
                <Skeleton width="58%" height={30} />
                <Skeleton width="42%" height={16} />
              </div>
            ) : next ? (
              <div className={styles.upcomingContent}>
                <div className={styles.statusRow}>
                  <span className={styles.countdownMono}>
                    {isAppointmentLive(next.slotAt, next.status)
                      ? 'Live now'
                      : formatTimeRelative(next.slotAt) || 'Scheduled'}
                  </span>
                  {isAppointmentLive(next.slotAt, next.status) ? (
                    <Badge tone="online" dot>
                      Ready to join
                    </Badge>
                  ) : (
                    <UrgencyTag level={next.urgency} compact />
                  )}
                </div>

                <div className={styles.doctorRow}>
                  <DoctorPortrait
                    id={next.doctorId}
                    avatarUrl={next.doctorAvatarUrl}
                    name={next.doctorName}
                    size={56}
                  />
                  <div className={styles.doctorText}>
                    <h2 className={styles.doctorName}>{next.doctorName}</h2>
                    <p className={styles.doctorMeta}>
                      {next.doctorSpecialty}
                      {next.doctorHospital ? ` · ${next.doctorHospital}` : ''}
                    </p>
                  </div>
                </div>

                <div className={styles.slotLine}>
                  {formatAppointmentSlot(next.slotAt)} · {next.consultationType === 'VIDEO' ? 'HD Video' : 'In-person'}
                </div>

                <div className={styles.actionRow}>
                  {next.consultationType === 'VIDEO' && isAppointmentLive(next.slotAt, next.status) ? (
                    <Button variant="primary" onClick={() => navigate(`/consultation/${next.id}`)}>
                      <Video size={14} aria-hidden="true" />
                      <span>Join Call</span>
                    </Button>
                  ) : (
                    <Button variant="obsidian" onClick={() => navigate(`/appointments/${next.id}`)}>
                      View Detail
                    </Button>
                  )}
                  <Button variant="secondary" onClick={() => navigate(`/appointments/${next.id}`)}>
                    Reschedule
                  </Button>
                </div>
              </div>
            ) : latestMissed ? (
              <div className={styles.upcomingContent}>
                <div className={styles.statusRow}>
                  <Badge tone="high">Missed visit</Badge>
                </div>
                <h2 className={styles.doctorName}>{latestMissed.doctorName}</h2>
                <p className={styles.doctorMeta}>
                  {latestMissed.doctorSpecialty} · {formatAppointmentSlot(latestMissed.slotAt)}
                </p>
                <p className={styles.emptyCopy}>
                  Your previous window passed without attendance. View details or start a fresh AI triage check from above.
                </p>
                <div className={styles.actionRow}>
                  <Button variant="obsidian" onClick={() => navigate('/book')}>
                    Start AI Triage
                  </Button>
                  <Button variant="ghost" onClick={() => navigate(`/appointments/${latestMissed.id}`)}>
                    View Detail
                  </Button>
                </div>
              </div>
            ) : (
              <div className={styles.emptyUpcoming}>
                <h2 className={styles.emptyTitle}>No visits scheduled</h2>
                <p className={styles.emptyCopy}>
                  Describe a symptom in the bar above whenever you need care, or browse specialists directly.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/doctors')}
                  className={styles.inlineLink}
                >
                  <span>Find a Doctor</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
              </div>
            )}
          </div>

          {/* Right (~40%): Clinical Snapshot & Records */}
          <aside className={styles.snapshotCol}>
            <span className={styles.eyebrow}>Clinical snapshot</span>

            {!loading && incompleteCount > 0 && !profileBannerDismissed && (
              <div className={styles.profilePrompt}>
                <button
                  type="button"
                  onClick={() => navigate('/profile')}
                  className={styles.profilePromptBtn}
                >
                  <span>Finish your health profile</span>
                  <ArrowRight size={13} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Dismiss profile reminder"
                  onClick={() => setProfileBannerDismissed(true)}
                  className={styles.profilePromptDismiss}
                >
                  <X size={13} aria-hidden="true" />
                </button>
              </div>
            )}

            {populatedHealthItems.length > 0 ? (
              <dl className={styles.healthList}>
                {populatedHealthItems.map((item) => (
                  <div key={item.label} className={styles.healthRow}>
                    <dt className={styles.healthLabel}>{item.label}</dt>
                    <dd className={styles.healthValue}>{item.value}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <div className={styles.countsRow}>
                <div className={styles.countItem}>
                  <span className={styles.countNum}>
                    {loading ? '—' : completedVisits.length}
                  </span>
                  <span className={styles.countLabel}>Completed Visits</span>
                </div>
                <div className={styles.countItem}>
                  <span className={styles.countNum}>
                    {loading ? '—' : signedPrescriptions.length}
                  </span>
                  <span className={styles.countLabel}>Active Prescriptions</span>
                </div>
              </div>
            )}

            <div className={styles.clinicalLinks}>
              <button
                type="button"
                onClick={() => navigate('/patient/records')}
                className={styles.clinicalLink}
              >
                <span>Medical Records Vault</span>
                <ArrowUpRight size={15} strokeWidth={2.1} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/prescriptions')}
                className={styles.clinicalLink}
              >
                <span>Signed Prescriptions</span>
                <ArrowUpRight size={15} strokeWidth={2.1} aria-hidden="true" />
              </button>
            </div>
          </aside>
        </div>
      </motion.section>

      {/* ================= 3. BAND 2: RECENT VISITS & CLINICAL SUMMARIES ================= */}
      <motion.section
        initial={reducedMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, delay: 0.05, ease: GENTLE_EASE }}
        className={styles.recentBand}
      >
        <div className={styles.recentHeader}>
          <h2 className={styles.recentTitle}>Recent Visits</h2>
          <div className={styles.headerLinks}>
            <button
              type="button"
              onClick={() => navigate('/appointments')}
              className={styles.inlineLink}
            >
              <span>Full History</span>
              <ArrowRight size={13} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/book')}
              className={styles.inlineLinkStrong}
            >
              <span>Start AI Triage</span>
              <ArrowRight size={13} aria-hidden="true" />
            </button>
          </div>
        </div>

        {loading ? (
          <div className={styles.visitList}>
            <div className={styles.visitRow}>
              <Skeleton width="45%" height={18} />
              <Skeleton width={120} height={14} />
            </div>
            <div className={styles.visitRow}>
              <Skeleton width="38%" height={18} />
              <Skeleton width={120} height={14} />
            </div>
          </div>
        ) : recentVisits.length === 0 ? (
          <div className={styles.recentEmpty}>
            <p className={styles.emptyCopy}>
              Completed visits, clinical summaries, and follow-up notes will appear here after your first consultation.
            </p>
          </div>
        ) : (
          <ul className={styles.visitList}>
            {recentVisits.map((visit) => {
              const isCompleted = visit.status === 'COMPLETED';
              const isExpired = isAppointmentExpired(visit.slotAt, visit.status);
              return (
                <li key={visit.id} className={styles.visitRow}>
                  <div className={styles.visitIdentity}>
                    <DoctorPortrait
                      id={visit.doctorId}
                      avatarUrl={visit.doctorAvatarUrl}
                      name={visit.doctorName}
                      size={42}
                    />
                    <div className={styles.visitInfo}>
                      <div className={styles.visitDocName}>{visit.doctorName}</div>
                      <div className={styles.visitDocMeta}>
                        {visit.doctorSpecialty}
                        {visit.doctorHospital ? ` · ${visit.doctorHospital}` : ''}
                      </div>
                    </div>
                  </div>

                  <span className={styles.visitSlotMono}>
                    {formatAppointmentSlot(visit.slotAt)}
                  </span>

                  <span className={styles.visitStatus}>
                    <Badge tone={isCompleted ? 'mint' : isExpired ? 'high' : 'neutral'}>
                      {isCompleted
                        ? 'Completed'
                        : isExpired
                        ? 'Missed'
                        : formatStatusLabel(visit.status)}
                    </Badge>
                  </span>

                  <div className={styles.visitActionWrap}>
                    {isCompleted ? (
                      <button
                        type="button"
                        onClick={() => setSelectedSummaryAppt(visit)}
                        className={styles.rowActionLink}
                      >
                        <span>Read summary</span>
                        <ArrowRight size={13} aria-hidden="true" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => navigate(`/appointments/${visit.id}`)}
                        className={styles.rowActionLink}
                      >
                        <span>View details</span>
                        <ArrowRight size={13} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </motion.section>

      {selectedSummaryAppt && (
        <MeetingSummaryModal
          appointment={selectedSummaryAppt}
          onClose={() => setSelectedSummaryAppt(null)}
        />
      )}
    </EditorialPage>
  );
};
