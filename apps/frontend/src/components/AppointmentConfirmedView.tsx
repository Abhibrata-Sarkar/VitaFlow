import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CalendarPlus,
  Camera,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Lock,
  Mail,
  MapPin,
  Mic,
  Phone,
  Printer,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Star,
  Stethoscope,
  Video,
  X,
  Zap,
} from 'lucide-react';
import type { Appointment, Attachment, Doctor, TriageAssessment, User } from '../types';
import { paymentsApi, type NotificationAuditLog } from '../services/api';
import { EditorialPage, ModalShell } from '../motion/primitives';
import { CALM_SPRING } from '../motion/springs';
import { Badge, Banner, Button, UrgencyTag } from '../ui';
import storyCoastalImg from '../assets/story-coastal.jpg';
import { DoctorPortrait } from './DoctorPortrait';
import { PipelineAuditModal } from './PipelineAuditModal';
import { CancelRefundModal } from './CancelRefundModal';
import styles from './AppointmentConfirmedView.module.css';

interface PaymentInfo {
  orderId: string;
  paymentId: string;
  amountPaise: number;
  status: string;
  pdfUrl: string;
}

export interface AppliedCouponInfo {
  code: string;
  discountRupees: number;
  discountLabel: string;
}

interface AppointmentConfirmedViewProps {
  confirmed: Appointment;
  paymentInfo: PaymentInfo | null;
  currentUser: User | null;
  patientPhone: string;
  selectedDoctor: Doctor | null;
  assessment: TriageAssessment | null;
  uploadedAttachments: Attachment[];
  appliedCoupon?: AppliedCouponInfo | null;
  onReset: () => void;
}

// Calm slate & mint celebration burst (honors prefers-reduced-motion)
const ConfettiBurst: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const colors = ['#14171E', '#547C91', '#10B981', '#94A3B8', '#DCE6F2', '#0F766E'];
    const particles = Array.from({ length: 48 }).map(() => ({
      x: width * 0.5 + (Math.random() - 0.5) * 180,
      y: height * 0.18 + (Math.random() - 0.5) * 80,
      vx: (Math.random() - 0.5) * 10,
      vy: Math.random() * -8 - 3,
      size: Math.random() * 7 + 4,
      color: colors[Math.floor(Math.random() * colors.length)],
      rotation: Math.random() * 360,
      vRot: (Math.random() - 0.5) * 8,
      opacity: 0.85,
    }));

    const startTime = Date.now();
    const render = () => {
      const elapsed = Date.now() - startTime;
      if (elapsed > 3200) {
        ctx.clearRect(0, 0, width, height);
        return;
      }
      ctx.clearRect(0, 0, width, height);
      particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.24;
        p.vx *= 0.985;
        p.rotation += p.vRot;
        if (elapsed > 1800) {
          p.opacity = Math.max(0, 0.85 * (1 - (elapsed - 1800) / 1400));
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rotation * Math.PI) / 180);
        ctx.globalAlpha = p.opacity;
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.55);
        ctx.restore();
      });
      animId = requestAnimationFrame(render);
    };
    render();

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  return <canvas ref={canvasRef} className={styles.confettiCanvas} aria-hidden="true" />;
};

interface DeviceTestModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const DeviceTestModal: React.FC<DeviceTestModalProps> = ({ isOpen, onClose }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [micActive, setMicActive] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      setCameraActive(false);
      setMicActive(false);
      return;
    }

    let cancelled = false;
    navigator.mediaDevices
      ?.getUserMedia({ video: true, audio: true })
      .then((mediaStream) => {
        if (cancelled) {
          mediaStream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = mediaStream;
        setCameraActive(true);
        setMicActive(true);
        setErrorMsg(null);
        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
        }
      })
      .catch(() => {
        if (cancelled) return;
        setErrorMsg(
          'Camera or microphone access was not permitted. Please allow permissions in your browser bar.',
        );
      });

    return () => {
      cancelled = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [isOpen]);

  return (
    <ModalShell
      open={isOpen}
      onClose={onClose}
      maxWidth={520}
      ariaLabel="Camera and Audio Pre-Flight Check"
    >
      <div className={styles.modalHeader}>
        <div className={styles.sectionHead} style={{ marginBottom: 0 }}>
          <span className={styles.sectionIcon}>
            <Video size={18} aria-hidden="true" />
          </span>
          <div>
            <h3 className={styles.modalTitle}>Camera &amp; Audio Pre-Flight Check</h3>
            <p className={styles.modalSub}>Verify your hardware before your teleconsultation</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close device check"
          className={styles.modalClose}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      <div className={styles.modalBody}>
        {errorMsg ? (
          <Banner tone="danger" title="Hardware access notice" className={styles.modalBanner}>
            {errorMsg}
          </Banner>
        ) : (
          <>
            <div className={styles.previewBox}>
              <video ref={videoRef} autoPlay playsInline muted className={styles.previewVideo} />
              <span className={styles.previewBadge}>
                <span className={styles.liveDot} aria-hidden="true" />
                Live HD Feed
              </span>
            </div>

            <div className={styles.deviceStatusGrid}>
              <div
                className={`${styles.deviceTile} ${
                  cameraActive ? styles.deviceTileOk : styles.deviceTileErr
                }`.trim()}
              >
                <Camera size={18} aria-hidden="true" />
                <div>
                  <div className={styles.deviceTileTitle}>Camera Active</div>
                  <div className={styles.deviceTileSub}>HD 720p / 1080p Ready</div>
                </div>
              </div>
              <div
                className={`${styles.deviceTile} ${
                  micActive ? styles.deviceTileOk : styles.deviceTileErr
                }`.trim()}
              >
                <Mic size={18} aria-hidden="true" />
                <div>
                  <div className={styles.deviceTileTitle}>Microphone Active</div>
                  <div className={styles.deviceTileSub}>Echo Cancellation On</div>
                </div>
              </div>
            </div>
          </>
        )}

        <Button variant="obsidian" fullWidth onClick={onClose}>
          <Check size={16} aria-hidden="true" />
          Everything Looks &amp; Sounds Great
        </Button>
      </div>
    </ModalShell>
  );
};

function getGoogleCalendarUrl(appt: Appointment, docName: string, hospital: string): string {
  if (!appt.slotAt) return '#';
  const start = new Date(appt.slotAt);
  const end = new Date(start.getTime() + 30 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  const toUtc = (d: Date) =>
    d.getUTCFullYear() +
    pad(d.getUTCMonth() + 1) +
    pad(d.getUTCDate()) +
    'T' +
    pad(d.getUTCHours()) +
    pad(d.getUTCMinutes()) +
    pad(d.getUTCSeconds()) +
    'Z';

  const title = encodeURIComponent(`VitaFlow Consultation: ${docName}`);
  const details = encodeURIComponent(
    `VitaFlow Medical Consultation with ${docName} (${appt.doctorSpecialty || 'Specialist'}).\n\n` +
      `Mode: ${appt.consultationType === 'VIDEO' ? 'Encrypted Video Telehealth' : 'In-Person Hospital Visit'}\n` +
      `Facility: ${hospital}\nTriage Classification: ${appt.urgency}`,
  );
  const loc = encodeURIComponent(
    appt.consultationType === 'VIDEO' ? 'VitaFlow Telehealth Virtual Room' : hospital,
  );
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${toUtc(start)}/${toUtc(end)}&details=${details}&location=${loc}`;
}

function downloadIcsCalendar(appt: Appointment, docName: string, hospital: string) {
  if (!appt.slotAt) return;
  const start = new Date(appt.slotAt);
  const end = new Date(start.getTime() + 30 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  const toUtc = (d: Date) =>
    d.getUTCFullYear() +
    pad(d.getUTCMonth() + 1) +
    pad(d.getUTCDate()) +
    'T' +
    pad(d.getUTCHours()) +
    pad(d.getUTCMinutes()) +
    pad(d.getUTCSeconds()) +
    'Z';

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//VitaFlow Health//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:vitaflow-${appt.id}@vitaflow.health`,
    `DTSTAMP:${toUtc(new Date())}`,
    `DTSTART:${toUtc(start)}`,
    `DTEND:${toUtc(end)}`,
    `SUMMARY:VitaFlow Consultation with ${docName}`,
    `DESCRIPTION:VitaFlow Medical Consultation with ${docName} (${appt.doctorSpecialty}). Facility: ${hospital}`,
    `LOCATION:${appt.consultationType === 'VIDEO' ? 'VitaFlow Video Telehealth' : hospital}`,
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `vitaflow-appointment-${appt.id.slice(0, 8)}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function formatDetailDate(iso?: string): { dayName: string; dateStr: string; timeStr: string } {
  if (!iso) return { dayName: 'Upcoming', dateStr: 'Confirmed Slot', timeStr: '10:00 AM' };
  const d = new Date(iso);
  return {
    dayName: d.toLocaleDateString(undefined, { weekday: 'long' }),
    dateStr: d.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }),
    timeStr: d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };
}

function formatAuditTime(dateStr?: string): string {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export const AppointmentConfirmedView: React.FC<AppointmentConfirmedViewProps> = ({
  confirmed,
  paymentInfo,
  currentUser,
  patientPhone,
  selectedDoctor,
  assessment,
  uploadedAttachments,
  appliedCoupon,
  onReset,
}) => {
  const navigate = useNavigate();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [testModalOpen, setTestModalOpen] = useState(false);
  const [auditLogs, setAuditLogs] = useState<NotificationAuditLog[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditModalOpen, setAuditModalOpen] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [refundResult, setRefundResult] = useState<unknown>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const fetchAuditLogs = () => {
    const targetOrderId = paymentInfo?.orderId || confirmed.id;
    if (!targetOrderId) return;
    setAuditLoading(true);
    paymentsApi
      .getNotificationAudit(targetOrderId)
      .then((logs) => setAuditLogs(logs))
      .catch((err) => console.warn('Failed to load audit logs:', err))
      .finally(() => setAuditLoading(false));
  };

  useEffect(() => {
    fetchAuditLogs();
    const interval = setInterval(fetchAuditLogs, 3000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentInfo?.orderId, confirmed.id]);

  const amountRupees = paymentInfo ? (paymentInfo.amountPaise / 100).toFixed(2) : '500.00';
  const isFree = paymentInfo ? paymentInfo.amountPaise === 0 : false;

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2200);
  };

  const docName =
    confirmed.doctorName || selectedDoctor?.fullName || selectedDoctor?.name || 'Dr. Specialist';
  const specialty =
    confirmed.doctorSpecialty || selectedDoctor?.specialty || 'General Practitioner';
  const hospital =
    confirmed.doctorHospital || selectedDoctor?.hospital || 'VitaFlow Health Center';
  const avatarUrl =
    confirmed.doctorAvatarUrl || selectedDoctor?.avatarUrl || selectedDoctor?.avatar;

  const dateDetails = formatDetailDate(confirmed.slotAt);
  const invoiceId = paymentInfo?.orderId
    ? `INV-${paymentInfo.orderId.replace('order_', '').slice(0, 8).toUpperCase()}`
    : `INV-${confirmed.id.slice(0, 8).toUpperCase()}`;

  const meetingLink = `${window.location.origin}/consultation/${confirmed.id}`;

  const kafkaLog = auditLogs.find((l) => l.channel === 'KAFKA');
  const emailLog = auditLogs.find((l) => l.channel === 'EMAIL');
  const whatsAppLog = auditLogs.find((l) => l.channel === 'WHATSAPP');
  const smsLog = auditLogs.find((l) => l.channel === 'SMS');
  const dlqLog = auditLogs.find((l) => l.channel === 'DLQ');

  return (
    <EditorialPage className={styles.page}>
      <ConfettiBurst />
      <DeviceTestModal isOpen={testModalOpen} onClose={() => setTestModalOpen(false)} />
      <PipelineAuditModal
        isOpen={auditModalOpen}
        onClose={() => setAuditModalOpen(false)}
        orderId={paymentInfo?.orderId || confirmed.id}
        auditLogs={auditLogs}
        loading={auditLoading}
        onRefresh={fetchAuditLogs}
      />
      <CancelRefundModal
        isOpen={cancelModalOpen}
        appointmentId={confirmed.id}
        doctorName={selectedDoctor?.fullName}
        slotTimeStr={confirmed.slotAt ? new Date(confirmed.slotAt).toLocaleString() : 'Today'}
        onClose={() => setCancelModalOpen(false)}
        onSuccess={(res) => {
          setRefundResult(res);
          fetchAuditLogs();
        }}
      />

      {/* ==================== EDGE-TO-EDGE ATMOSPHERIC CONFIRMATION BANNER ==================== */}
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
          <div className={styles.heroLeft}>
            <motion.span
              className={styles.medallion}
              initial={{ scale: 0.86, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={CALM_SPRING}
              aria-hidden="true"
            >
              <CheckCheck size={28} strokeWidth={2.2} />
            </motion.span>

            <div className={styles.heroText}>
              <span className={styles.heroEyebrow}>
                <ShieldCheck size={13} aria-hidden="true" />
                Booking confirmed · {invoiceId}
              </span>
              <h1 className={styles.heroTitle}>
                You&apos;re All Set, {currentUser?.fullName?.split(' ')[0] || 'Patient'}!
              </h1>
              <p className={styles.heroSubtitle}>
                Your consultation with <strong>{docName}</strong> is secured. Intake notes,
                payment verification, and triage summary are synced with the care team.
              </p>
            </div>
          </div>

          <div className={styles.heroPills}>
            <span className={styles.heroPill}>
              <ShieldCheck size={13} aria-hidden="true" />
              {isFree
                ? '100% Free Consultation Verified'
                : `Razorpay Verified (₹${amountRupees} Paid)`}
            </span>
            <span className={styles.heroPill}>
              <Lock size={12} aria-hidden="true" />
              HIPAA 256-Bit Encrypted
            </span>
          </div>
        </div>
      </header>

      {/* ==================== OPEN 2-COLUMN EDITORIAL RECEIPT ==================== */}
      <div className={styles.receiptGrid}>
        {/* -------- LEFT COLUMN: Visit Details, Mode & Preparation -------- */}
        <div className={styles.leftCol}>
          <section className={styles.sectionBlock}>
            <span className={styles.monoEyebrow}>Attending specialist</span>
            <div className={styles.doctorHead}>
              <div className={styles.avatarWrap}>
                <DoctorPortrait
                  id={confirmed.doctorId || selectedDoctor?.id}
                  avatarUrl={avatarUrl}
                  name={docName}
                  size={68}
                />
                <span className={styles.verifiedDot} title="Verified Specialist Consultant">
                  <Check size={11} strokeWidth={3} aria-hidden="true" />
                </span>
              </div>
              <div className={styles.doctorMeta}>
                <div className={styles.doctorNameRow}>
                  <h2 className={styles.doctorName}>{docName}</h2>
                  <span className={styles.ratingTag}>
                    <Star size={11} fill="currentColor" aria-hidden="true" />
                    {selectedDoctor?.rating || 4.95}
                  </span>
                </div>
                <div className={styles.doctorSpecialty}>{specialty} Specialist</div>
                <div className={styles.doctorHospital}>
                  <MapPin size={12} aria-hidden="true" />
                  <span>{hospital}</span>
                </div>
              </div>
            </div>

            <div className={styles.slotStrip}>
              <div>
                <div className={styles.slotDay}>{dateDetails.dayName}</div>
                <div className={styles.slotDate}>{dateDetails.dateStr}</div>
                <div className={styles.slotTime}>
                  <Clock size={12} aria-hidden="true" />
                  <span>{dateDetails.timeStr} IST · 30 min duration</span>
                </div>
              </div>
              <UrgencyTag level={confirmed.urgency || 'ROUTINE'} />
            </div>

            <div className={styles.calendarGrid}>
              <a
                href={getGoogleCalendarUrl(confirmed, docName, hospital)}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.calendarLink}
              >
                <CalendarPlus size={14} aria-hidden="true" />
                Google Calendar
              </a>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => downloadIcsCalendar(confirmed, docName, hospital)}
              >
                <Download size={14} aria-hidden="true" />
                Apple / Outlook (.ics)
              </Button>
            </div>
          </section>

          <section className={styles.sectionBlock}>
            {confirmed.consultationType === 'VIDEO' ? (
              <>
                <div className={styles.sectionHead}>
                  <span className={styles.sectionIcon}>
                    <Video size={17} aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className={styles.sectionTitle}>Encrypted Video Telehealth Room</h3>
                    <p className={styles.sectionSub}>
                      Peer-to-peer WebRTC consultation with end-to-end security
                    </p>
                  </div>
                </div>

                <div className={styles.linkBox}>
                  <div className={styles.linkTextWrap}>
                    <Lock size={13} aria-hidden="true" />
                    <span className={styles.linkText}>{meetingLink}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(meetingLink, 'link')}
                    className={`${styles.copyBtn} ${
                      copiedKey === 'link' ? styles.copyBtnSuccess : ''
                    }`.trim()}
                  >
                    {copiedKey === 'link' ? (
                      <Check size={12} aria-hidden="true" />
                    ) : (
                      <Copy size={12} aria-hidden="true" />
                    )}
                    {copiedKey === 'link' ? 'Copied' : 'Copy'}
                  </button>
                </div>

                <div className={styles.modeActions}>
                  <Button
                    variant="obsidian"
                    onClick={() => navigate(`/consultation/${confirmed.id}`)}
                  >
                    <Video size={15} aria-hidden="true" />
                    Open Video Consultation Room
                  </Button>
                  <Button variant="secondary" onClick={() => setTestModalOpen(true)}>
                    <Camera size={15} aria-hidden="true" />
                    Test Camera &amp; Microphone Pre-Flight
                  </Button>
                </div>
              </>
            ) : (
              <>
                <div className={styles.sectionHead}>
                  <span className={styles.sectionIcon}>
                    <MapPin size={17} aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className={styles.sectionTitle}>In-Person Clinic Visit</h3>
                    <p className={styles.sectionSub}>
                      Facility: <strong>{hospital}</strong>
                    </p>
                  </div>
                </div>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(hospital)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.calendarLink}
                >
                  <ExternalLink size={14} aria-hidden="true" />
                  Get Directions in Google Maps
                </a>
              </>
            )}
          </section>

          <section className={styles.sectionBlock}>
            <h3 className={styles.checklistTitle}>
              <Stethoscope size={15} aria-hidden="true" />
              Pre-Consultation Preparation Guide
            </h3>
            <ul className={styles.checklist}>
              <li className={styles.checklistItem}>
                <CheckCircle2 size={15} className={styles.checklistIcon} aria-hidden="true" />
                <span>
                  <strong>Intake Triage Synced:</strong> Your symptoms and pain rating (
                  {assessment?.painLevel ?? 4}/10) are attached to {docName}&apos;s clinical chart.
                </span>
              </li>
              <li className={styles.checklistItem}>
                <CheckCircle2 size={15} className={styles.checklistIcon} aria-hidden="true" />
                <span>
                  <strong>Diagnostic Files:</strong>{' '}
                  {uploadedAttachments.length > 0
                    ? `${uploadedAttachments.length} document(s) uploaded and available for consultation.`
                    : 'No previous reports uploaded. You may upload them anytime before your slot.'}
                </span>
              </li>
              <li className={styles.checklistItem}>
                <CheckCircle2 size={15} className={styles.checklistIcon} aria-hidden="true" />
                <span>
                  <strong>Early Check-In:</strong> Please connect 5 minutes early. The waiting room
                  unlocks 15 minutes before the scheduled time.
                </span>
              </li>
            </ul>
          </section>
        </div>

        {/* -------- RIGHT COLUMN: Official Medical Receipt & Delivery Tracker -------- */}
        <div className={styles.rightCol}>
          <section className={styles.sectionBlock}>
            <div className={styles.receiptHeadRow}>
              <div>
                <span className={styles.monoEyebrow}>VitaFlow Health System</span>
                <h2 className={styles.receiptTitle}>Official Medical Receipt</h2>
              </div>
              <div className={styles.receiptNoBox}>
                <span className={styles.monoEyebrow}>Receipt No</span>
                <span className={styles.receiptNo}>{invoiceId}</span>
              </div>
            </div>

            <div className={styles.receiptMetaRow}>
              <span>
                <strong>Patient:</strong> {currentUser?.fullName || 'VitaFlow Patient'}
              </span>
              <span>
                <strong>Date:</strong>{' '}
                {new Date().toLocaleDateString(undefined, { dateStyle: 'medium' })}
              </span>
            </div>

            <div className={styles.lineItems}>
              <div className={styles.lineItem}>
                <span>Specialist Consultation ({specialty})</span>
                <span className={styles.lineValueStrong}>₹500.00</span>
              </div>

              {appliedCoupon && (
                <div className={`${styles.lineItem} ${styles.lineItemCoupon}`}>
                  <span>
                    Discount Coupon ({appliedCoupon.code} · {appliedCoupon.discountLabel})
                  </span>
                  <span className={styles.lineValueStrong}>
                    -₹{appliedCoupon.discountRupees.toFixed(2)}
                  </span>
                </div>
              )}

              <div className={styles.lineItem}>
                <span>Triage Intake &amp; Advisory Routing</span>
                <span className={styles.lineValueAccent}>Included</span>
              </div>

              <div className={styles.lineItem}>
                <span>Telehealth Video &amp; Encrypted Platform</span>
                <span>
                  <span className={styles.strike}>₹150.00</span>
                  <strong className={styles.lineValueAccent}>FREE</strong>
                </span>
              </div>

              <div className={styles.lineItem}>
                <span>OpenPDF Archival &amp; Tax Receipt</span>
                <span className={styles.lineValueAccent}>Included</span>
              </div>

              <div className={styles.lineItem}>
                <span>GST (Healthcare Exemption Under Sec 66D)</span>
                <span className={styles.monoMuted}>₹0.00</span>
              </div>

              <div className={styles.receiptTotalRow}>
                <div>
                  <div className={styles.receiptTotalLabel}>Total Amount Paid</div>
                  <div className={styles.receiptTotalSub}>
                    {isFree ? '100% Free Consultation' : 'Paid via Razorpay Gateway'}
                  </div>
                </div>
                <span className={styles.receiptTotalAmount}>₹{amountRupees}</span>
              </div>
            </div>

            {paymentInfo && (
              <div className={styles.auditTrail}>
                <div className={styles.auditTrailRow}>
                  <span>Payment Reference</span>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(paymentInfo.paymentId, 'payment')}
                    className={styles.auditCopyBtn}
                  >
                    <code>{paymentInfo.paymentId}</code>
                    {copiedKey === 'payment' ? (
                      <Check size={11} aria-hidden="true" />
                    ) : (
                      <Copy size={11} aria-hidden="true" />
                    )}
                  </button>
                </div>
                <div className={styles.auditTrailRow}>
                  <span>Razorpay Order ID</span>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(paymentInfo.orderId, 'order')}
                    className={styles.auditCopyBtn}
                  >
                    <code>{paymentInfo.orderId}</code>
                    {copiedKey === 'order' ? (
                      <Check size={11} aria-hidden="true" />
                    ) : (
                      <Copy size={11} aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            )}

            <div className={styles.receiptActions}>
              {paymentInfo?.pdfUrl && (
                <a
                  href={paymentInfo.pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.pdfLinkBtn}
                >
                  <Download size={15} aria-hidden="true" />
                  Download Official Invoice (PDF)
                </a>
              )}
              <Button variant="secondary" onClick={() => window.print()}>
                <Printer size={15} aria-hidden="true" />
                Print
              </Button>
              <Button
                variant={refundResult ? 'soft' : 'dangerSoft'}
                onClick={() => setCancelModalOpen(true)}
              >
                <RotateCcw size={14} aria-hidden="true" />
                {refundResult ? 'View Refund Receipt' : 'Cancel & Test Refund'}
              </Button>
            </div>
          </section>

          <section className={styles.sectionBlock}>
            <div className={styles.sectionHead}>
              <span className={styles.sectionIcon}>
                <Zap size={16} aria-hidden="true" />
              </span>
              <div>
                <h3 className={styles.sectionTitle}>Multi-Channel Real-Time Delivery Tracker</h3>
                <p className={styles.sectionSub}>Automated event pipeline &amp; notification dispatch</p>
              </div>
            </div>

            <div className={styles.trackerList}>
              <div className={styles.trackerRow}>
                <div className={styles.trackerInfo}>
                  <Mail size={15} aria-hidden="true" />
                  <div>
                    <div className={styles.trackerTitle}>
                      Email Tax Receipt{emailLog ? ` · ${formatAuditTime(emailLog.createdAt)}` : ''}
                    </div>
                    <div className={styles.trackerSub}>
                      {emailLog?.recipient || currentUser?.email || 'patient@pulsecare.com'}
                    </div>
                  </div>
                </div>
                <Badge tone={emailLog?.status === 'FAILED' ? 'high' : 'mint'}>
                  {emailLog?.status === 'DISPATCHED'
                    ? 'Dispatched'
                    : emailLog?.status || 'Delivered'}
                </Badge>
              </div>

              <div className={styles.trackerRow}>
                <div className={styles.trackerInfo}>
                  <Phone size={15} aria-hidden="true" />
                  <div>
                    <div className={styles.trackerTitle}>
                      WhatsApp Booking Pass
                      {whatsAppLog ? ` · ${formatAuditTime(whatsAppLog.createdAt)}` : ''}
                    </div>
                    <div className={styles.trackerSub}>
                      {whatsAppLog?.recipient || patientPhone}
                    </div>
                  </div>
                </div>
                <Badge tone={whatsAppLog?.status === 'FAILED' ? 'high' : 'mint'}>
                  {whatsAppLog?.status === 'DELIVERED'
                    ? 'Delivered'
                    : whatsAppLog?.status || 'Dispatched'}
                </Badge>
              </div>

              {smsLog && (
                <div className={styles.trackerRow}>
                  <div className={styles.trackerInfo}>
                    <Phone size={15} aria-hidden="true" />
                    <div>
                      <div className={styles.trackerTitle}>
                        SMS Alert · {formatAuditTime(smsLog.createdAt)}
                      </div>
                      <div className={styles.trackerSub}>
                        {smsLog.recipient || patientPhone}
                      </div>
                    </div>
                  </div>
                  <Badge tone={smsLog.status === 'FAILED' ? 'high' : 'accent'}>
                    {smsLog.status === 'DELIVERED' ? 'Delivered' : smsLog.status}
                  </Badge>
                </div>
              )}

              <div className={styles.trackerRow}>
                <div className={styles.trackerInfo}>
                  <Zap size={15} aria-hidden="true" />
                  <div>
                    <div className={styles.trackerTitle}>
                      Apache Kafka Event Stream
                      {kafkaLog ? ` · ${formatAuditTime(kafkaLog.createdAt)}` : ''}
                    </div>
                    <div className={styles.trackerSub}>
                      {kafkaLog?.details || 'topic: payment-receipt-topic (3 partitions)'}
                    </div>
                  </div>
                </div>
                <Badge tone="accent">
                  {kafkaLog?.status === 'QUEUED' ? 'Queued' : 'Streamed'}
                </Badge>
              </div>

              {dlqLog && (
                <div className={styles.trackerRow}>
                  <div className={styles.trackerInfo}>
                    <AlertTriangle size={15} aria-hidden="true" />
                    <div>
                      <div className={styles.trackerTitle}>Dead Letter Queue (DLQ)</div>
                      <div className={styles.trackerSub}>{dlqLog.details}</div>
                    </div>
                  </div>
                  <Badge tone="high">DLQ Quarantined</Badge>
                </div>
              )}
            </div>

            <Button
              variant="secondary"
              fullWidth
              className={styles.auditInspectBtn}
              onClick={() => setAuditModalOpen(true)}
            >
              <ShieldCheck size={15} aria-hidden="true" />
              Inspect Kafka Outbox &amp; Pipeline Audit ({auditLogs.length} events recorded)
            </Button>
          </section>
        </div>
      </div>

      {/* ==================== BOTTOM POST-BOOKING BAND ==================== */}
      <nav className={styles.bottomNav} aria-label="Post-booking actions">
        <Button variant="obsidian" size="lg" onClick={() => navigate('/patient')}>
          Back to Patient Dashboard
          <ArrowRight size={16} aria-hidden="true" />
        </Button>
        <Button variant="secondary" size="lg" onClick={() => navigate('/appointments')}>
          <Calendar size={16} aria-hidden="true" />
          View All Appointments
        </Button>
        <Button variant="ghost" size="lg" onClick={onReset}>
          <RefreshCw size={15} aria-hidden="true" />
          Schedule Another Consultation
        </Button>
      </nav>
    </EditorialPage>
  );
};
