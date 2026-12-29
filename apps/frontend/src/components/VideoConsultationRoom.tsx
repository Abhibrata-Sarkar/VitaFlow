import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Bell,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Copy,
  FileText,
  MessageSquare,
  Mic,
  MicOff,
  Move,
  PanelRightClose,
  PanelRightOpen,
  PhoneOff,
  Radio,
  ScreenShare,
  Send,
  ShieldCheck,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
  Wifi,
} from 'lucide-react';
import { consultationsApi } from '../services/api';
import { playNotificationChime } from '../hooks/useNotificationChime';
import { useConsultationSession } from '../hooks/consultation/useConsultationSession';
import { useWebRTCPeer } from '../hooks/consultation/useWebRTCPeer';
import {
  SPEECH_LANG_OPTIONS,
  useLiveTranscription,
} from '../hooks/consultation/useLiveTranscription';
import { useMicLevel } from '../hooks/consultation/useMicLevel';
import {
  generateConnectionId,
  type ConsultationChatMessage,
} from '../hooks/consultation/rtcConfig';
import { EditorialPage, ModalShell } from '../motion/primitives';
import { CALM_SPRING } from '../motion/springs';
import { Badge, Banner, Button, Checkbox, Spinner, UrgencyTag } from '../ui';
import { DoctorPortrait } from './DoctorPortrait';
import type { ConsultationSession, ConsultationSignalMessage, User } from '../types';
import styles from './VideoConsultationRoom.module.css';

interface VideoConsultationRoomProps {
  currentUser: User | null;
}

type DrawerTab = 'triage' | 'chat' | 'transcript' | 'notes';
type PipCorner = 'br' | 'bl' | 'tr' | 'tl';

const PIP_CORNER_CYCLE: PipCorner[] = ['br', 'bl', 'tl', 'tr'];

const PIP_CORNER_CLASS: Record<PipCorner, string> = {
  br: styles.pipCornerBR,
  bl: styles.pipCornerBL,
  tr: styles.pipCornerTR,
  tl: styles.pipCornerTL,
};

function formatTimer(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatCountdown(remaining: number): string {
  const hrs = Math.floor(remaining / 3600);
  const mins = Math.floor((remaining % 3600) / 60);
  const secs = remaining % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const VideoConsultationRoom: React.FC<VideoConsultationRoomProps> = ({ currentUser }) => {
  const { appointmentId } = useParams<{ appointmentId: string }>();
  const navigate = useNavigate();

  // Persistent DOM refs (never remounted across drawer toggles, tab switches, or PiP drags)
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const transcriptScrollRef = useRef<HTMLDivElement | null>(null);

  // Theater UI state
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [activeTab, setActiveTab] = useState<DrawerTab>('chat');
  const [pipCorner, setPipCorner] = useState<PipCorner>('br');

  // Chat messages state
  const [messages, setMessages] = useState<ConsultationChatMessage[]>([]);
  const [messageInput, setMessageInput] = useState('');

  // Doctor clinical notes (strictly empty initially — never fabricate vitals/actions)
  const [doctorNotes, setDoctorNotes] = useState('');
  const [vitalBP, setVitalBP] = useState('');
  const [vitalPulse, setVitalPulse] = useState('');
  const [vitalTemp, setVitalTemp] = useState('');
  const [prescribedActions, setPrescribedActions] = useState('');
  const [followUpAdvice, setFollowUpAdvice] = useState('');

  // End consultation modal state
  const [showEndModal, setShowEndModal] = useState(false);
  const [isEnding, setIsEnding] = useState(false);
  const [endError, setEndError] = useState<string | null>(null);

  const mediaNoticeSetterRef = useRef<((msg: string | null) => void) | null>(null);
  const handleStartError = useCallback((msg: string) => {
    mediaNoticeSetterRef.current?.(msg);
  }, []);

  const sessionState = useConsultationSession({
    appointmentId,
    currentUser,
    navigate,
    onStartError: handleStartError,
  });

  const {
    session,
    setSession,
    appointment,
    loading,
    error,
    callActive,
    setCallActive,
    secondsElapsed,
    countdownRemaining,
    hasConsented,
    consentChecked,
    setConsentChecked,
    confirmConsent,
    declineConsent,
    isDoctor,
    peerDisplayName,
    handleStartConsultation,
  } = sessionState;

  const canAcquireMedia = Boolean(
    hasConsented && session?.canJoin && session?.status !== 'COMPLETED',
  );

  // Chat signal ingestion
  const handleChatSignal = useCallback(
    (sig: ConsultationSignalMessage) => {
      const sigTs =
        typeof sig.timestamp === 'number' && sig.timestamp > 0 ? sig.timestamp : Date.now();
      const ownUserId = currentUser?.id;

      try {
        const parsed = JSON.parse(sig.payload) as {
          id?: string;
          sender?: string;
          text?: string;
          timestampMs?: number;
        };
        const tsMs = typeof parsed.timestampMs === 'number' ? parsed.timestampMs : sigTs;
        const msgId = parsed.id || `chat_${sig.senderId}_${sig.timestamp}`;
        const isSelf = Boolean(
          (sig.senderId && ownUserId && sig.senderId === ownUserId) ||
            (!sig.senderId && sig.senderRole === (isDoctor ? 'DOCTOR' : 'PATIENT')),
        );
        const nextMsg: ConsultationChatMessage = {
          id: msgId,
          sender: parsed.sender || 'Peer',
          senderId: sig.senderId,
          senderRole: sig.senderRole || 'USER',
          text: parsed.text || '',
          time: new Date(tsMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          timestampMs: tsMs,
          isSelf,
        };
        setMessages((prev) =>
          prev.some((m) => m.id === msgId)
            ? prev
            : [...prev, nextMsg].sort((a, b) => a.timestampMs - b.timestampMs),
        );
      } catch {
        const fallbackId = `chat_${sig.senderId}_${sig.timestamp}`;
        const isSelf = Boolean(sig.senderId && ownUserId && sig.senderId === ownUserId);
        setMessages((prev) =>
          prev.some((m) => m.id === fallbackId)
            ? prev
            : [
                ...prev,
                {
                  id: fallbackId,
                  sender: sig.senderRole || 'Peer',
                  senderId: sig.senderId,
                  senderRole: sig.senderRole || 'USER',
                  text: sig.payload,
                  time: new Date(sigTs).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  }),
                  timestampMs: sigTs,
                  isSelf,
                },
              ].sort((a, b) => a.timestampMs - b.timestampMs),
        );
      }
    },
    [currentUser?.id, isDoctor],
  );

  // Use a ref so WebRTC peer hook can call live transcription ingestion without circular init
  const ingestTranscriptRef = useRef<
    ((sig: ConsultationSignalMessage, showCaption: boolean) => void) | null
  >(null);

  const handleTranscriptSignal = useCallback(
    (sig: ConsultationSignalMessage, showCaption: boolean) => {
      ingestTranscriptRef.current?.(sig, showCaption);
    },
    [],
  );

  const handleSessionEndedByPeer = useCallback(
    (endedSession: ConsultationSession) => {
      setSession(endedSession);
      setCallActive(false);
    },
    [setSession, setCallActive],
  );

  const rtc = useWebRTCPeer({
    appointmentId,
    callActive,
    canAcquireMedia,
    isDoctor,
    currentUser,
    localVideoRef,
    remoteVideoRef,
    onChatSignal: handleChatSignal,
    onTranscriptSignal: handleTranscriptSignal,
    onSessionEndedByPeer: handleSessionEndedByPeer,
  });

  mediaNoticeSetterRef.current = rtc.setMediaNotice;

  const transcription = useLiveTranscription({
    appointmentId,
    callActive,
    isMuted: rtc.isMuted,
    isDoctor,
    currentUser,
  });

  ingestTranscriptRef.current = transcription.ingestTranscriptSignal;

  const micLevels = useMicLevel({
    callActive,
    localStream: rtc.localStream,
    isMuted: rtc.isMuted,
  });

  // Scroll chat & transcript feeds cleanly
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages]);

  useEffect(() => {
    if (transcriptScrollRef.current) {
      transcriptScrollRef.current.scrollTop = transcriptScrollRef.current.scrollHeight;
    }
  }, [transcription.transcriptEntries, transcription.interimSpeech]);

  const handleSendMessage = async (textToSend?: string) => {
    const text = textToSend ?? messageInput;
    if (!text.trim() || !appointmentId) return;

    const nowMs = Date.now();
    const newMsg: ConsultationChatMessage = {
      id: `msg_${generateConnectionId()}`,
      sender: currentUser?.fullName || (isDoctor ? 'Doctor' : 'Patient'),
      senderId: currentUser?.id,
      senderRole: currentUser?.role || (isDoctor ? 'DOCTOR' : 'PATIENT'),
      text: text.trim(),
      time: new Date(nowMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      timestampMs: nowMs,
      isSelf: true,
    };

    setMessages((prev) => [...prev, newMsg]);
    if (!textToSend) setMessageInput('');

    try {
      await consultationsApi.sendSignal(appointmentId, {
        type: 'CHAT',
        payload: JSON.stringify({
          id: newMsg.id,
          sender: newMsg.sender,
          text: newMsg.text,
          timestampMs: newMsg.timestampMs,
        }),
      });
    } catch (e) {
      console.warn('Signal send drop:', e);
    }
  };

  // Patient leaves without ending the clinical session or submitting doctor notes
  const handleLeaveCall = () => {
    rtc.cleanupMediaAndPeer();
    setCallActive(false);
    navigate(appointmentId ? `/appointments/${appointmentId}` : '/appointments');
  };

  // Doctor ends consultation and triggers LangGraph summary pipeline
  const handleEndConsultation = async () => {
    if (!appointmentId || !isDoctor) return;
    setIsEnding(true);
    setEndError(null);

    const allDialogue: Array<{
      timestampMs: number;
      time: string;
      speaker: string;
      role: string;
      text: string;
    }> = [];

    transcription.transcriptEntries.forEach((item) => {
      allDialogue.push({
        timestampMs: item.timestampMs ?? 0,
        time: item.time,
        speaker: item.speaker,
        role: item.senderRole,
        text: item.text,
      });
    });

    const pendingSpoken = transcription.interimSpeech.trim();
    if (pendingSpoken) {
      const nowMs = Date.now();
      allDialogue.push({
        timestampMs: nowMs,
        time: new Date(nowMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        speaker: currentUser?.fullName || (isDoctor ? 'Doctor' : 'Patient'),
        role: isDoctor ? 'DOCTOR' : 'PATIENT',
        text: pendingSpoken,
      });
      transcription.setInterimSpeech('');
    }

    messages.forEach((msg) => {
      const msgTs = msg.timestampMs ?? 0;
      const duplicateNearSpeech = allDialogue.some(
        (d) =>
          d.role === msg.senderRole &&
          d.text.trim().toLowerCase() === msg.text.trim().toLowerCase() &&
          Math.abs(d.timestampMs - msgTs) <= 2000,
      );
      if (!duplicateNearSpeech) {
        allDialogue.push({
          timestampMs: msgTs,
          time: msg.time,
          speaker: msg.sender,
          role: msg.senderRole,
          text: msg.text,
        });
      }
    });

    allDialogue.sort((a, b) => a.timestampMs - b.timestampMs);
    const transcriptText = allDialogue
      .map((d) => `[${d.time}] ${d.speaker} (${d.role}): ${d.text}`)
      .join('\n');

    // Only submit vitals actually entered by the clinician; never fabricate defaults
    const recordedVitals = [
      vitalBP.trim() ? `Blood Pressure: ${vitalBP.trim()}` : '',
      vitalPulse.trim() ? `Pulse: ${vitalPulse.trim()}` : '',
      vitalTemp.trim() ? `Temp: ${vitalTemp.trim()}` : '',
    ].filter(Boolean);
    const observationsText =
      recordedVitals.length > 0 ? `Vitals recorded: ${recordedVitals.join(', ')}.` : '';

    try {
      const updatedSession = await consultationsApi.end(appointmentId, {
        transcript: transcriptText,
        doctorNotes: doctorNotes.trim(),
        observations: observationsText,
        prescribedActions: prescribedActions.trim(),
        followUp: followUpAdvice.trim(),
      });

      rtc.cleanupMediaAndPeer();
      setSession(updatedSession);
      setCallActive(false);
      setShowEndModal(false);
      setIsEnding(false);
      navigate('/doctor');
    } catch (err: unknown) {
      setEndError(
        err instanceof Error
          ? err.message
          : 'Failed to conclude consultation and save summary. Please try again.',
      );
      setIsEnding(false);
    }
  };

  const quickPrompts = isDoctor
    ? [
        'How long have you experienced these symptoms?',
        'Any shortness of breath or chest discomfort?',
        'Have you taken over-the-counter fever medicine?',
        'I am signing and issuing your digital prescription now.',
      ]
    : [
        'Symptoms started 2 days ago and worsen at night.',
        'Pain is around 6 out of 10.',
        'No chest tightness, just mild fever and cough.',
        'Thank you Doctor, I will pick up the prescription.',
      ];

  const spokenPrompts = isDoctor
    ? [
        'What symptoms have you noticed over the last few days?',
        'Any shortness of breath or persistent chest discomfort?',
        'I am issuing a digital prescription with medication guidelines.',
      ]
    : [
        'I have had a high fever and sore throat for two days.',
        'Symptoms feel worse in the evening with chills.',
        'Thank you Doctor, I will take the prescribed medicine as directed.',
      ];

  const cyclePipCorner = () => {
    setPipCorner((prev) => {
      const idx = PIP_CORNER_CYCLE.indexOf(prev);
      return PIP_CORNER_CYCLE[(idx + 1) % PIP_CORNER_CYCLE.length];
    });
  };

  /* ==================== PRE-JOIN LIGHT STATES ==================== */

  if (loading) {
    return (
      <div className={styles.loadingCenter}>
        <Spinner size={28} />
        <div className={styles.loadingText}>Connecting to VitaFlow Telehealth room…</div>
      </div>
    );
  }

  if (error || !session) {
    return (
      <EditorialPage className={styles.lightSplit}>
        <aside className={styles.lightRail}>
          <span className={styles.railEyebrow}>VitaFlow · Telehealth</span>
          <span className={`${styles.stateIconCircle} ${styles.stateIconDanger}`}>
            <AlertCircle size={26} aria-hidden="true" />
          </span>
          <h1 className={styles.stateTitle}>Cannot Join Room</h1>
        </aside>
        <div className={styles.lightStage}>
          <p className={styles.stateSubtitle}>{error || 'Unable to open video session.'}</p>
          <div className={styles.stateActionsStart}>
            <Button
              variant="obsidian"
              onClick={() => {
                if (window.history.length > 1) navigate(-1);
                else navigate(isDoctor ? '/doctor' : '/appointments');
              }}
            >
              Go Back
            </Button>
          </div>
        </div>
      </EditorialPage>
    );
  }

  // -15 min Waiting Room
  if (!session.canJoin && session.status !== 'COMPLETED') {
    return (
      <EditorialPage className={styles.lightSplit}>
        <aside className={styles.lightRail}>
          <span className={styles.railEyebrow}>VitaFlow · Waiting Room</span>
          <DoctorPortrait
            id={appointment?.doctorId}
            avatarUrl={appointment?.doctorAvatarUrl}
            name={session.doctorName}
            size={72}
          />
          <div>
            <h2 className={styles.railPeerName}>{session.doctorName}</h2>
            <p className={styles.railPeerSub}>
              {appointment?.doctorSpecialty || 'Specialist Consultation'}
            </p>
          </div>

          <div className={styles.railMetaList}>
            <div className={styles.metaRow}>
              <span className={styles.metaKey}>Patient</span>
              <span className={styles.metaVal}>{session.patientName}</span>
            </div>
            <div className={styles.metaRow}>
              <span className={styles.metaKey}>Scheduled</span>
              <span className={styles.metaVal}>
                {session.slotAt ? new Date(session.slotAt).toLocaleString() : 'TBA'}
              </span>
            </div>
            <div className={styles.metaRow}>
              <span className={styles.metaKey}>Room ID</span>
              <span className={`${styles.metaVal} ${styles.metaMono}`}>{session.roomId}</span>
            </div>
          </div>
        </aside>

        <main className={styles.lightStage}>
          <div className={styles.stageInner}>
            <Badge tone="accent" mono>
              {appointment?.status === 'BOOKED'
                ? 'AWAITING CLINICIAN CONFIRMATION'
                : 'SCHEDULED CONSULTATION'}
            </Badge>

            <h1 className={styles.stateTitle}>
              {appointment?.status === 'BOOKED'
                ? 'Waiting for Doctor Approval'
                : 'Consultation Room Opens Soon'}
            </h1>
            <p className={styles.stateSubtitle}>{session.joinMessage}</p>

            {countdownRemaining !== null && countdownRemaining > 0 && (
              <div className={styles.countdownBox}>
                <div className={styles.countdownLabel}>
                  <Clock size={14} aria-hidden="true" />
                  <span>Room unlocks in</span>
                </div>
                <div className={styles.countdownDigits}>{formatCountdown(countdownRemaining)}</div>
                <div className={styles.countdownHint}>
                  <Radio size={13} aria-hidden="true" />
                  <span>
                    {appointment?.status === 'BOOKED'
                      ? 'Waiting for clinician confirmation · Chime alert ready'
                      : 'Auto-opens 15 min before scheduled slot · Chime alert enabled'}
                  </span>
                </div>
              </div>
            )}

            <div className={styles.stateActionsStart}>
              <Button variant="secondary" onClick={() => navigate(-1)}>
                Back to Appointments
              </Button>
              {isDoctor && (
                <Button variant="obsidian" onClick={handleStartConsultation}>
                  <Video size={15} aria-hidden="true" />
                  {appointment?.status === 'BOOKED'
                    ? 'Confirm & Start Consultation'
                    : 'Start Consultation Early'}
                </Button>
              )}
              <Button
                variant="ghost"
                onClick={() => playNotificationChime()}
                title="Test audio chime"
              >
                <Bell size={14} aria-hidden="true" />
                Test Chime
              </Button>
            </div>
          </div>
        </main>
      </EditorialPage>
    );
  }

  // COMPLETED Post-Visit Clinical Summary
  if (session.status === 'COMPLETED') {
    const legacySep = '\n\nClinical Observations & Telemetry: ';
    const rawObs = session.summaryObservations || '';
    const hasLegacy = rawObs.includes(legacySep);
    const commSummary =
      session.summaryCommunication || (hasLegacy ? rawObs.split(legacySep)[0] : '');
    const obsText = hasLegacy ? rawObs.split(legacySep)[1] : rawObs;

    return (
      <EditorialPage className={styles.lightSplit}>
        <aside className={styles.lightRail}>
          <div className={styles.backBtnRow}>
            <Button variant="ghost" size="sm" onClick={() => navigate(-1)}>
              <ArrowLeft size={15} aria-hidden="true" />
              Back
            </Button>
          </div>

          <DoctorPortrait
            id={appointment?.doctorId}
            avatarUrl={appointment?.doctorAvatarUrl}
            name={session.doctorName}
            size={68}
          />
          <div>
            <span className={styles.completedKicker}>Consultation concluded</span>
            <h2 className={styles.railPeerName}>{session.doctorName}</h2>
            <p className={styles.railPeerSub}>
              {appointment?.doctorSpecialty || 'General Medicine'}
            </p>
          </div>

          <div className={styles.railMetaList}>
            <div className={styles.metaRow}>
              <span className={styles.metaKey}>Patient</span>
              <span className={styles.metaVal}>{session.patientName}</span>
            </div>
            <div className={styles.metaRow}>
              <span className={styles.metaKey}>Room Ref</span>
              <span className={`${styles.metaVal} ${styles.metaMono}`}>{session.roomId}</span>
            </div>
          </div>

          <div className={styles.railActions}>
            <Button variant="obsidian" onClick={() => navigate('/prescriptions')}>
              View Prescriptions
            </Button>
            <Button variant="secondary" onClick={() => navigate('/appointments')}>
              My Appointments
            </Button>
          </div>
        </aside>

        <main className={styles.lightStage}>
          <div className={styles.stageInner}>
            <div className={styles.completedHead}>
              <span className={styles.completedIcon}>
                <CheckCircle2 size={22} aria-hidden="true" />
              </span>
              <div>
                <div className={styles.completedKicker}>Post-visit clinical record</div>
                <h1 className={styles.completedTitle}>
                  Clinical visit summary &amp; instructions
                </h1>
              </div>
            </div>

            <div className={styles.summaryStack}>
              {commSummary && (
                <section className={styles.summaryHighlight}>
                  <div className={`${styles.summaryLabel} ${styles.summaryLabelAccent}`}>
                    Consultation summary
                  </div>
                  <div className={styles.summaryText}>{commSummary}</div>
                </section>
              )}

              <section className={styles.summaryOpenRow}>
                <div className={styles.summaryLabel}>1. Chief complaint &amp; reported concerns</div>
                <div className={styles.summaryText}>
                  {session.summaryChiefComplaint ||
                    appointment?.chiefComplaint ||
                    'Reported medical concern.'}
                </div>
              </section>

              <section className={styles.summaryOpenRow}>
                <div className={styles.summaryLabel}>2. Clinical observations &amp; recorded vitals</div>
                <div className={styles.summaryText}>
                  {obsText || 'No additional clinical observations recorded.'}
                </div>
              </section>

              <section className={styles.summaryOpenRow}>
                <div className={styles.summaryLabel}>3. Doctor&apos;s medical advice &amp; treatment plan</div>
                <div className={styles.summaryText}>
                  {session.summaryDoctorAdvice || 'Follow medical guidance provided.'}
                </div>
              </section>

              <section className={styles.summaryOpenRow}>
                <div className={styles.summaryLabel}>4. Prescribed medications &amp; actions</div>
                <div className={styles.summaryText}>
                  {session.summaryPrescribedActions ||
                    'Digital prescription provided in patient portal.'}
                </div>
              </section>

              <section className={`${styles.summaryOpenRow} ${styles.summarySectionAmber}`}>
                <div className={`${styles.summaryLabel} ${styles.summaryLabelAmber}`}>
                  5. Follow-up instructions &amp; warning signs
                </div>
                <div className={styles.summaryText}>
                  {session.summaryFollowUp || 'Follow up with clinician if symptoms do not improve.'}
                </div>
              </section>
            </div>
          </div>
        </main>
      </EditorialPage>
    );
  }

  // Blocking Pre-Join DR-09 Consent Gate
  if (!hasConsented) {
    return (
      <EditorialPage className={styles.lightSplit}>
        <aside className={styles.lightRail}>
          <span className={styles.railEyebrow}>VitaFlow · DR-09 Consent</span>
          <DoctorPortrait
            id={appointment?.doctorId}
            avatarUrl={appointment?.doctorAvatarUrl}
            name={isDoctor ? peerDisplayName : session.doctorName}
            size={72}
          />
          <div>
            <h2 className={styles.railPeerName}>{peerDisplayName}</h2>
            <p className={styles.railPeerSub}>
              {appointment?.doctorSpecialty || 'Encrypted WebRTC Consultation'}
            </p>
          </div>
          <div className={styles.railMetaList}>
            <div className={styles.metaRow}>
              <span className={styles.metaKey}>Room Ref</span>
              <span className={`${styles.metaVal} ${styles.metaMono}`}>{session.roomId}</span>
            </div>
            <div className={styles.metaRow}>
              <span className={styles.metaKey}>Encryption</span>
              <span className={styles.metaVal}>End-to-End WebRTC</span>
            </div>
          </div>
        </aside>

        <main className={styles.lightStage}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="telehealth-consent-title"
            className={styles.stageInner}
          >
            <div className={styles.consentHead}>
              <span className={styles.consentIcon}>
                <ShieldCheck size={22} aria-hidden="true" />
              </span>
              <div>
                <span className={styles.consentKicker}>Telehealth Privacy &amp; Consent</span>
                <h1 id="telehealth-consent-title" className={styles.consentTitle}>
                  Before Joining Your Video Consultation
                </h1>
              </div>
            </div>

            <p className={styles.consentIntro}>
              You are about to join a live telehealth consultation with{' '}
              <strong>{peerDisplayName}</strong> (Room{' '}
              <strong className={styles.metaMono}>{session.roomId}</strong>). Please review and
              confirm the following before camera and microphone capture begins:
            </p>

            <div className={styles.consentList}>
              <div className={styles.consentItem}>
                <Video size={16} className={styles.consentItemIcon} aria-hidden="true" />
                <span>
                  <strong>Camera &amp; Microphone Access:</strong> Your browser will request audio
                  and video access for encrypted peer-to-peer WebRTC communication.
                </span>
              </div>
              <div className={styles.consentItem}>
                <FileText size={16} className={styles.consentItemIcon} aria-hidden="true" />
                <span>
                  <strong>Live Transcription &amp; Chat Archive:</strong> Spoken dialogue captions
                  and in-call chat messages may be transcribed and stored securely as part of your
                  visit record.
                </span>
              </div>
              <div className={styles.consentItem}>
                <ClipboardList size={16} className={styles.consentItemIcon} aria-hidden="true" />
                <span>
                  <strong>Advisory AI Summary Only:</strong> Post-visit AI summaries assist clinical
                  documentation only and are always reviewed/confirmed by the attending physician.
                </span>
              </div>
            </div>

            <div
              className={`${styles.consentCheckWrap} ${
                consentChecked ? styles.consentCheckWrapActive : ''
              }`.trim()}
            >
              <Checkbox
                checked={consentChecked}
                onChange={setConsentChecked}
                label="I understand and explicitly consent to audio/video capture, live transcription, and secure clinical documentation for this telehealth consultation."
              />
            </div>

            <div className={styles.consentActions}>
              <Button variant="secondary" onClick={declineConsent}>
                Decline &amp; Go Back
              </Button>
              <Button variant="obsidian" disabled={!consentChecked} onClick={confirmConsent}>
                <CheckCircle2 size={16} aria-hidden="true" />
                I Agree &amp; Join Consultation
              </Button>
            </div>
          </div>
        </main>
      </EditorialPage>
    );
  }

  /* ==================== ACTIVE STUDIO THEATER MODE (#0C0E0E) ==================== */
  const peerStatusClass =
    rtc.peerConnectionStatus === 'connected'
      ? styles.statusConnected
      : rtc.peerConnectionStatus === 'connecting'
        ? styles.statusConnecting
        : rtc.peerConnectionStatus === 'disconnected' || rtc.peerConnectionStatus === 'failed'
          ? styles.statusFailed
          : '';

  const statusDotClass =
    rtc.peerConnectionStatus === 'connected'
      ? styles.statusDotOk
      : rtc.peerConnectionStatus === 'connecting'
        ? styles.statusDotWarn
        : rtc.peerConnectionStatus === 'disconnected' || rtc.peerConnectionStatus === 'failed'
          ? styles.statusDotErr
          : '';

  const activeCaptionText =
    transcription.latestPeerCaption?.text ||
    transcription.interimSpeech ||
    transcription.latestSelfCaption;

  const totalCapturedLines =
    transcription.transcriptEntries.length + (transcription.interimSpeech.trim() ? 1 : 0);

  return (
    <div className={styles.theaterRoom}>
      {/* ---- Top Bar ---- */}
      <header className={styles.topBar}>
        <div className={styles.topBarLeft}>
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Go back"
            className={styles.topBackBtn}
          >
            <ArrowLeft size={16} aria-hidden="true" />
          </button>
          <div className={styles.topTitles}>
            <div className={styles.topTitleRow}>
              <h1 className={styles.topTitle}>
                {isDoctor
                  ? `Consultation with ${session.patientName}`
                  : `Consultation with ${session.doctorName}`}
              </h1>
              <span className={styles.encryptedPill}>
                <ShieldCheck size={11} aria-hidden="true" />
                Encrypted WebRTC
              </span>
            </div>
            <div className={styles.topMeta}>
              Room: {session.roomId} · {appointment?.doctorSpecialty || 'General Medicine'}
            </div>
          </div>
        </div>

        <div className={styles.topBarRight}>
          <span className={`${styles.statusPill} ${peerStatusClass}`.trim()}>
            {rtc.peerConnectionStatus === 'connected' ? (
              <>
                <Radio size={12} aria-hidden="true" />
                P2P Live HD
              </>
            ) : rtc.peerConnectionStatus === 'connecting' ? (
              <>
                <Spinner size={12} />
                Connecting…
              </>
            ) : rtc.peerConnectionStatus === 'disconnected' ? (
              <>
                <AlertCircle size={12} aria-hidden="true" />
                Reconnecting…
              </>
            ) : rtc.peerConnectionStatus === 'failed' ? (
              <>
                <AlertCircle size={12} aria-hidden="true" />
                Connection Failed
              </>
            ) : (
              <>
                <Wifi size={12} aria-hidden="true" />
                Waiting for {isDoctor ? 'Patient' : 'Doctor'}
              </>
            )}
          </span>

          {(rtc.peerConnectionStatus === 'disconnected' ||
            rtc.peerConnectionStatus === 'failed') && (
            <button
              type="button"
              onClick={rtc.handleManualReconnect}
              className={styles.reconnectBtn}
            >
              Reconnect
            </button>
          )}

          <span className={styles.timerPill}>
            <span className={styles.liveDot} aria-hidden="true" />
            {formatTimer(secondsElapsed)}
          </span>

          {isDoctor ? (
            <button
              type="button"
              onClick={() => {
                setEndError(null);
                setShowEndModal(true);
              }}
              className={styles.endCallBtn}
            >
              <PhoneOff size={15} aria-hidden="true" />
              End Consultation
            </button>
          ) : (
            <button type="button" onClick={handleLeaveCall} className={styles.endCallBtn}>
              <PhoneOff size={15} aria-hidden="true" />
              Leave Call
            </button>
          )}
        </div>
      </header>

      {/* ---- Main Stage + Collapsible Clinical Drawer ---- */}
      <div className={styles.theaterBody}>
        <div ref={stageRef} className={styles.stageColumn}>
          {rtc.mediaNotice && (
            <div className={styles.mediaNoticeBar} role="status">
              <span>{rtc.mediaNotice}</span>
              <button
                type="button"
                onClick={() => rtc.setMediaNotice(null)}
                className={styles.mediaNoticeDismiss}
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Full-Bleed Rounded Remote Video Canvas */}
          <div className={styles.remoteCanvas}>
            {/* PERMANENTLY MOUNTED remote <video> node — never inside AnimatePresence */}
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className={[
                styles.remoteVideo,
                rtc.peerIsScreenSharing || rtc.peerIsFallbackVideo
                  ? styles.remoteVideoContain
                  : '',
                !rtc.hasRemoteStream || (rtc.peerIsVideoOff && !rtc.peerIsScreenSharing)
                  ? styles.videoHiddenVisual
                  : '',
              ]
                .filter(Boolean)
                .join(' ')}
            />

            {/* Overlay avatar when waiting / disconnected / peer camera off */}
            {(!rtc.hasRemoteStream || (rtc.peerIsVideoOff && !rtc.peerIsScreenSharing)) && (
              <div className={styles.remoteOverlayAvatar}>
                {!isDoctor ? (
                  <DoctorPortrait
                    id={appointment?.doctorId}
                    avatarUrl={appointment?.doctorAvatarUrl}
                    name={peerDisplayName}
                    size={88}
                  />
                ) : (
                  <div className={styles.avatarCircle}>{peerDisplayName.charAt(0)}</div>
                )}
                <div className={styles.avatarName}>{peerDisplayName}</div>
                <div className={styles.avatarStatus}>
                  <span className={`${styles.statusDot} ${statusDotClass}`.trim()} aria-hidden="true" />
                  <span>
                    {rtc.peerConnectionStatus === 'connected'
                      ? rtc.peerIsVideoOff
                        ? 'Camera Off · Live Audio Connected'
                        : 'WebRTC P2P Live'
                      : rtc.peerConnectionStatus === 'connecting'
                        ? 'Establishing encrypted stream…'
                        : rtc.peerConnectionStatus === 'disconnected'
                          ? 'Connection interrupted — attempting recovery…'
                          : rtc.peerConnectionStatus === 'failed'
                            ? 'Connection lost — click Reconnect'
                            : `Waiting for ${isDoctor ? 'patient' : 'doctor'} to enter room`}
                  </span>
                </div>
                {(rtc.peerConnectionStatus === 'disconnected' ||
                  rtc.peerConnectionStatus === 'failed') && (
                  <Button variant="primary" size="sm" onClick={rtc.handleManualReconnect}>
                    Reconnect Stream
                  </Button>
                )}
              </div>
            )}

            {/* Peer Label Chip */}
            <div className={styles.peerNameTag}>
              <span>{peerDisplayName}</span>
              {rtc.peerIsMuted && <MicOff size={13} color="#f87171" aria-label="Peer muted" />}
              {rtc.peerIsScreenSharing && <span className={styles.screenTag}>Screen</span>}
            </div>

            {/* Remote Audio Mute Toggle */}
            <div className={styles.remoteTopControls}>
              <button
                type="button"
                onClick={rtc.toggleRemoteAudio}
                title={
                  rtc.isRemoteAudioMuted
                    ? 'Unmute remote audio'
                    : 'Mute remote audio (prevents local echo)'
                }
                className={`${styles.canvasChipBtn} ${
                  rtc.isRemoteAudioMuted ? styles.canvasChipBtnMuted : ''
                }`.trim()}
              >
                {rtc.isRemoteAudioMuted ? (
                  <VolumeX size={13} aria-hidden="true" />
                ) : (
                  <Volume2 size={13} aria-hidden="true" />
                )}
                <span>{rtc.isRemoteAudioMuted ? 'Audio Muted' : 'Mute Peer Audio'}</span>
              </button>
            </div>

            {/* Floating Live Speech Caption */}
            {activeCaptionText && (
              <div className={styles.captionPill} role="status" aria-live="polite">
                <span className={styles.captionSpeaker}>
                  <Radio size={10} aria-hidden="true" />
                  {transcription.latestPeerCaption
                    ? transcription.latestPeerCaption.speaker
                    : `${currentUser?.fullName || (isDoctor ? 'Doctor' : 'Patient')}${
                        transcription.interimSpeech ? '' : ' · Captured'
                      }`}
                </span>
                <span className={styles.captionText}>&ldquo;{activeCaptionText}&rdquo;</span>
              </div>
            )}

            {/* Draggable / Dockable PiP Self-View (PERMANENTLY MOUNTED local <video>) */}
            <motion.div
              drag
              dragConstraints={stageRef}
              dragMomentum={false}
              dragElastic={0.08}
              transition={CALM_SPRING}
              className={`${styles.pipWrap} ${PIP_CORNER_CLASS[pipCorner]}`.trim()}
              aria-label="Self view picture-in-picture"
            >
              <video
                ref={localVideoRef}
                autoPlay
                playsInline
                muted
                className={[
                  styles.pipVideo,
                  rtc.isScreenSharing || rtc.isUsingFallbackVideo
                    ? styles.pipVideoUnmirrored
                    : '',
                  rtc.isVideoOff && !rtc.isScreenSharing ? styles.videoHiddenVisual : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              />

              {rtc.isVideoOff && !rtc.isScreenSharing && (
                <div className={styles.pipFallbackOverlay}>
                  <span className={styles.pipAvatarMini}>
                    {currentUser?.fullName?.charAt(0) || 'U'}
                  </span>
                  <span>Camera Off</span>
                </div>
              )}

              {rtc.isUsingFallbackVideo && !rtc.isScreenSharing && rtc.fallbackReason && (
                <div className={styles.pipReasonBar}>
                  <span>{rtc.fallbackReason}</span>
                  <button
                    type="button"
                    disabled={rtc.retryingCamera}
                    onClick={rtc.handleRetryCamera}
                    className={styles.pipRetryBtn}
                  >
                    {rtc.retryingCamera ? '…' : 'Retry'}
                  </button>
                </div>
              )}

              <div className={styles.pipFooter}>
                <span className={styles.pipLabel}>
                  <span>You ({isDoctor ? 'Doctor' : 'Patient'})</span>
                  {rtc.isMuted && <MicOff size={10} color="#f87171" aria-hidden="true" />}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    cyclePipCorner();
                  }}
                  title="Dock self-view to next corner"
                  aria-label="Move self-view corner"
                  className={styles.pipDockBtn}
                >
                  <Move size={11} aria-hidden="true" />
                </button>
              </div>
            </motion.div>

            {/* Floating Translucent Bottom Control Dock */}
            <div className={styles.controlDockWrap}>
              <div className={styles.controlDock} role="toolbar" aria-label="Call controls">
                <button
                  type="button"
                  onClick={rtc.toggleMute}
                  aria-label={rtc.isMuted ? 'Unmute microphone' : 'Mute microphone'}
                  title={rtc.isMuted ? 'Unmute microphone' : 'Mute microphone'}
                  className={`${styles.ctrlBtn} ${rtc.isMuted ? styles.ctrlBtnDanger : ''}`.trim()}
                >
                  {rtc.isMuted ? (
                    <MicOff size={18} aria-hidden="true" />
                  ) : (
                    <Mic size={18} aria-hidden="true" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={rtc.toggleVideo}
                  aria-label={rtc.isVideoOff ? 'Enable camera' : 'Disable camera'}
                  title={rtc.isVideoOff ? 'Enable camera' : 'Disable camera'}
                  className={`${styles.ctrlBtn} ${rtc.isVideoOff ? styles.ctrlBtnDanger : ''}`.trim()}
                >
                  {rtc.isVideoOff ? (
                    <VideoOff size={18} aria-hidden="true" />
                  ) : (
                    <Video size={18} aria-hidden="true" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={rtc.toggleScreenShare}
                  aria-label={
                    rtc.isScreenSharing ? 'Stop sharing screen' : 'Share your screen'
                  }
                  title={rtc.isScreenSharing ? 'Stop sharing screen' : 'Share your screen'}
                  className={`${styles.ctrlBtn} ${
                    rtc.isScreenSharing ? styles.ctrlBtnAccent : ''
                  }`.trim()}
                >
                  <ScreenShare size={18} aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={transcription.toggleTranscribing}
                  aria-label={
                    transcription.isTranscribing
                      ? 'Pause live captions'
                      : 'Resume live captions'
                  }
                  title={
                    transcription.isTranscribing
                      ? 'Speech transcription active (Click to pause)'
                      : 'Speech transcription paused (Click to resume)'
                  }
                  className={`${styles.ctrlBtn} ${
                    transcription.isTranscribing ? styles.ctrlBtnAccent : ''
                  }`.trim()}
                >
                  <Radio size={18} aria-hidden="true" />
                  <span
                    className={`${styles.ctrlBadge} ${
                      transcription.isTranscribing ? '' : styles.ctrlBadgeOff
                    }`.trim()}
                  >
                    {transcription.isTranscribing ? 'CC' : 'OFF'}
                  </span>
                </button>

                <div
                  className={styles.micMeter}
                  aria-hidden="true"
                  title={rtc.isMuted ? 'Microphone muted' : 'Live microphone input level'}
                >
                  {micLevels.map((lvl, idx) => (
                    <span
                      key={idx}
                      className={`${styles.micBar} ${rtc.isMuted ? styles.micBarMuted : ''}`.trim()}
                      style={{ height: `${Math.round(lvl * 18)}px` }}
                    />
                  ))}
                </div>

                <span className={styles.dockDivider} aria-hidden="true" />

                <button
                  type="button"
                  onClick={() => setDrawerOpen((prev) => !prev)}
                  aria-label={drawerOpen ? 'Collapse clinical drawer' : 'Open clinical drawer'}
                  aria-expanded={drawerOpen}
                  title={drawerOpen ? 'Collapse clinical drawer' : 'Open clinical drawer'}
                  className={`${styles.ctrlBtn} ${drawerOpen ? styles.ctrlBtnAccent : ''}`.trim()}
                >
                  {drawerOpen ? (
                    <PanelRightClose size={18} aria-hidden="true" />
                  ) : (
                    <PanelRightOpen size={18} aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* ---- Collapsible Right-Hand Clinical Drawer ---- */}
        <aside
          aria-label="Clinical sidebar"
          className={`${styles.clinicalDrawer} ${
            drawerOpen ? '' : styles.clinicalDrawerClosed
          }`.trim()}
        >
          <div className={styles.drawerTabs} role="tablist" aria-label="Clinical drawer tabs">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'triage'}
              onClick={() => setActiveTab('triage')}
              className={`${styles.drawerTab} ${
                activeTab === 'triage' ? styles.drawerTabActive : ''
              }`.trim()}
            >
              <ClipboardList size={13} aria-hidden="true" />
              <span>Triage</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'chat'}
              onClick={() => setActiveTab('chat')}
              className={`${styles.drawerTab} ${
                activeTab === 'chat' ? styles.drawerTabActive : ''
              }`.trim()}
            >
              <MessageSquare size={13} aria-hidden="true" />
              <span>Chat</span>
              {messages.length > 0 && <span className={styles.tabCount}>{messages.length}</span>}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'transcript'}
              onClick={() => setActiveTab('transcript')}
              className={`${styles.drawerTab} ${
                activeTab === 'transcript' ? styles.drawerTabActive : ''
              }`.trim()}
            >
              <Radio size={13} aria-hidden="true" />
              <span>Transcript</span>
              {transcription.transcriptEntries.length > 0 && (
                <span className={styles.tabCount}>{transcription.transcriptEntries.length}</span>
              )}
            </button>

            {isDoctor && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'notes'}
                onClick={() => setActiveTab('notes')}
                className={`${styles.drawerTab} ${
                  activeTab === 'notes' ? styles.drawerTabActive : ''
                }`.trim()}
              >
                <FileText size={13} aria-hidden="true" />
                <span>Notes</span>
              </button>
            )}
          </div>

          {/* Triage Summary Tab */}
          {activeTab === 'triage' && (
            <div className={styles.drawerScroll}>
              <div className={styles.triageCard}>
                <div className={styles.triageLabel}>Urgency Classification</div>
                <UrgencyTag level={appointment?.urgency || 'ROUTINE'} />
              </div>

              <div className={styles.triageCard}>
                <div className={styles.triageLabel}>Chief Complaint</div>
                <p className={styles.triageText}>
                  {appointment?.chiefComplaint ||
                    session.summaryChiefComplaint ||
                    'No chief complaint recorded for this consultation.'}
                </p>
              </div>

              <div className={styles.triageCard}>
                <div className={styles.triageLabel}>Consultation Details</div>
                <div className={styles.triageKV}>
                  <span className={styles.triageKey}>Doctor</span>
                  <span className={styles.triageVal}>{session.doctorName}</span>
                </div>
                <div className={styles.triageKV}>
                  <span className={styles.triageKey}>Patient</span>
                  <span className={styles.triageVal}>{session.patientName}</span>
                </div>
                <div className={styles.triageKV}>
                  <span className={styles.triageKey}>Specialty</span>
                  <span className={styles.triageVal}>
                    {appointment?.doctorSpecialty || 'General Medicine'}
                  </span>
                </div>
                <div className={styles.triageKV}>
                  <span className={styles.triageKey}>Scheduled</span>
                  <span className={styles.triageVal}>
                    {session.slotAt ? new Date(session.slotAt).toLocaleString() : 'Live'}
                  </span>
                </div>
                <div className={styles.triageKV}>
                  <span className={styles.triageKey}>Room ID</span>
                  <span className={styles.triageVal} style={{ fontFamily: 'var(--font-mono)' }}>
                    {session.roomId}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Chat Tab */}
          {activeTab === 'chat' && (
            <div className={styles.drawerPanel}>
              <div className={styles.promptStrip}>
                <div className={styles.promptTitle}>Quick clinical prompts</div>
                <div className={styles.promptScroll}>
                  {quickPrompts.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => handleSendMessage(q)}
                      className={styles.promptPill}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              <div ref={chatScrollRef} className={styles.drawerScroll}>
                {messages.length === 0 ? (
                  <div className={styles.emptyDrawerState}>
                    <MessageSquare size={28} className={styles.emptyDrawerIcon} aria-hidden="true" />
                    <div>
                      Live consultation messages appear here and are archived into the post-visit
                      clinical summary.
                    </div>
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isSelf =
                      msg.isSelf ??
                      Boolean(
                        msg.senderId && currentUser?.id
                          ? msg.senderId === currentUser.id
                          : msg.senderRole === (isDoctor ? 'DOCTOR' : 'PATIENT'),
                      );
                    return (
                      <div
                        key={msg.id}
                        className={`${styles.chatBubble} ${
                          isSelf ? styles.chatBubbleSelf : styles.chatBubblePeer
                        }`.trim()}
                      >
                        <div className={styles.chatMeta}>
                          <span>{msg.sender}</span>
                          <span>{msg.time}</span>
                        </div>
                        <div>{msg.text}</div>
                      </div>
                    );
                  })
                )}
              </div>

              <form
                className={styles.drawerForm}
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSendMessage();
                }}
              >
                <input
                  type="text"
                  placeholder="Type message or symptoms…"
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  aria-label="In-call chat message"
                  className={styles.drawerInput}
                />
                <button
                  type="submit"
                  disabled={!messageInput.trim()}
                  aria-label="Send chat message"
                  className={styles.drawerSendBtn}
                >
                  <Send size={14} aria-hidden="true" />
                </button>
              </form>
            </div>
          )}

          {/* Live Transcript Tab */}
          {activeTab === 'transcript' && (
            <div className={styles.drawerPanel}>
              <div className={styles.transcriptBar}>
                <span className={styles.transcriptStatus}>
                  <span
                    className={`${styles.statusDot} ${
                      !transcription.speechSupported
                        ? styles.statusDotErr
                        : transcription.isTranscribing
                          ? styles.statusDotOk
                          : ''
                    }`.trim()}
                    aria-hidden="true"
                  />
                  <span>
                    {!transcription.speechSupported
                      ? 'Speech API Unavailable'
                      : transcription.isTranscribing
                        ? 'Live Capture'
                        : 'Paused'}
                  </span>
                  {transcription.transcriptEntries.length > 0 && (
                    <span style={{ color: 'var(--theater-ink-muted)' }}>
                      · {transcription.transcriptEntries.length} ({transcription.transcriptWordCount}w)
                    </span>
                  )}
                </span>

                <div className={styles.transcriptControls}>
                  <select
                    aria-label="Speech recognition language"
                    value={transcription.speechLang}
                    onChange={(e) => transcription.setSpeechLang(e.target.value)}
                    disabled={!transcription.speechSupported}
                    className={styles.langSelect}
                  >
                    {SPEECH_LANG_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  {transcription.transcriptEntries.length > 0 && (
                    <button
                      type="button"
                      onClick={transcription.handleCopyTranscript}
                      className={styles.miniBtn}
                      title="Copy full captured transcript"
                    >
                      {transcription.transcriptCopied ? (
                        <Check size={10} aria-hidden="true" />
                      ) : (
                        <Copy size={10} aria-hidden="true" />
                      )}
                      {transcription.transcriptCopied ? 'Copied' : 'Copy'}
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={!transcription.speechSupported}
                    onClick={transcription.toggleTranscribing}
                    className={`${styles.miniBtn} ${
                      transcription.isTranscribing ? styles.miniBtnActive : ''
                    }`.trim()}
                  >
                    {transcription.isTranscribing ? 'Pause' : 'Resume'}
                  </button>
                </div>
              </div>

              {transcription.speechNotice && (
                <div className={styles.speechNotice}>{transcription.speechNotice}</div>
              )}

              <div className={styles.promptStrip}>
                <div className={styles.promptTitle}>Quick spoken lines</div>
                <div className={styles.promptScroll}>
                  {spokenPrompts.map((line) => (
                    <button
                      key={line}
                      type="button"
                      onClick={() => transcription.handleAddTranscriptEntry(line)}
                      className={styles.promptPill}
                    >
                      &ldquo;{line.slice(0, 32)}…&rdquo;
                    </button>
                  ))}
                </div>
              </div>

              <div ref={transcriptScrollRef} className={styles.drawerScroll}>
                {transcription.transcriptEntries.length === 0 && !transcription.interimSpeech ? (
                  <div className={styles.emptyDrawerState}>
                    <Radio size={28} className={styles.emptyDrawerIcon} aria-hidden="true" />
                    <div>
                      Spoken dialogue during this call is captured and condensed into the clinical
                      summary when the visit concludes.
                    </div>
                  </div>
                ) : (
                  <>
                    {transcription.transcriptEntries.map((entry) => {
                      const isDoc = entry.senderRole === 'DOCTOR';
                      return (
                        <div key={entry.id} className={styles.transcriptCard}>
                          <div className={styles.transcriptHead}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <strong style={{ fontSize: 12, color: 'var(--theater-ink)' }}>
                                {entry.speaker}
                              </strong>
                              <span
                                className={`${styles.roleChip} ${
                                  isDoc ? '' : styles.roleChipPatient
                                }`.trim()}
                              >
                                {entry.senderRole}
                              </span>
                            </div>
                            <span
                              style={{
                                fontFamily: 'var(--font-mono)',
                                fontSize: 10,
                                color: 'var(--theater-ink-muted)',
                              }}
                            >
                              {entry.time}
                            </span>
                          </div>
                          <p className={styles.transcriptBody}>{entry.text}</p>
                        </div>
                      );
                    })}

                    {transcription.interimSpeech && (
                      <div className={styles.interimCard}>
                        <Radio size={13} aria-hidden="true" />
                        <span>Speaking: &ldquo;{transcription.interimSpeech}…&rdquo;</span>
                      </div>
                    )}
                  </>
                )}
              </div>

              <form
                className={styles.drawerForm}
                onSubmit={(e) => {
                  e.preventDefault();
                  transcription.handleAddTranscriptEntry();
                }}
              >
                <input
                  type="text"
                  placeholder="Record spoken line into transcript…"
                  value={transcription.manualTranscriptInput}
                  onChange={(e) => transcription.setManualTranscriptInput(e.target.value)}
                  aria-label="Manual transcript line"
                  className={styles.drawerInput}
                />
                <button
                  type="submit"
                  disabled={!transcription.manualTranscriptInput.trim()}
                  aria-label="Add transcript line"
                  className={styles.drawerSendBtn}
                >
                  <Send size={14} aria-hidden="true" />
                </button>
              </form>
            </div>
          )}

          {/* Doctor Clinical Notes Tab */}
          {isDoctor && activeTab === 'notes' && (
            <div className={styles.drawerScroll}>
              <div className={styles.triageLabel}>Observed Vitals &amp; Biometrics</div>
              <div className={styles.notesGrid}>
                <div className={styles.fieldGroup}>
                  <label htmlFor="vital-bp" className={styles.fieldLabel}>
                    Blood Pressure
                  </label>
                  <input
                    id="vital-bp"
                    type="text"
                    value={vitalBP}
                    onChange={(e) => setVitalBP(e.target.value)}
                    placeholder="e.g. 120/80 mmHg"
                    className={styles.drawerInput}
                  />
                </div>
                <div className={styles.fieldGroup}>
                  <label htmlFor="vital-pulse" className={styles.fieldLabel}>
                    Heart Rate
                  </label>
                  <input
                    id="vital-pulse"
                    type="text"
                    value={vitalPulse}
                    onChange={(e) => setVitalPulse(e.target.value)}
                    placeholder="e.g. 74 bpm"
                    className={styles.drawerInput}
                  />
                </div>
              </div>

              <div className={styles.fieldGroup}>
                <label htmlFor="vital-temp" className={styles.fieldLabel}>
                  Body Temperature
                </label>
                <input
                  id="vital-temp"
                  type="text"
                  value={vitalTemp}
                  onChange={(e) => setVitalTemp(e.target.value)}
                  placeholder="e.g. 98.6 °F"
                  className={styles.drawerInput}
                />
              </div>

              <div className={styles.fieldGroup}>
                <label htmlFor="doctor-notes" className={styles.fieldLabel}>
                  Doctor Advice &amp; Guidance
                </label>
                <textarea
                  id="doctor-notes"
                  rows={4}
                  value={doctorNotes}
                  onChange={(e) => setDoctorNotes(e.target.value)}
                  placeholder="Record treatment plan, dietary guidance, rest instructions…"
                  className={styles.fieldTextarea}
                />
              </div>

              <div className={styles.fieldGroup}>
                <label htmlFor="prescribed-actions" className={styles.fieldLabel}>
                  Prescribed Actions / Meds
                </label>
                <input
                  id="prescribed-actions"
                  type="text"
                  value={prescribedActions}
                  onChange={(e) => setPrescribedActions(e.target.value)}
                  placeholder="e.g. Medications, lab tests, or clinical actions"
                  className={styles.drawerInput}
                />
              </div>

              <div className={styles.fieldGroup}>
                <label htmlFor="follow-up-advice" className={styles.fieldLabel}>
                  Follow-up Schedule
                </label>
                <input
                  id="follow-up-advice"
                  type="text"
                  value={followUpAdvice}
                  onChange={(e) => setFollowUpAdvice(e.target.value)}
                  placeholder="e.g. Review in 1 week or seek urgent care if symptoms worsen"
                  className={styles.drawerInput}
                />
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* ---- Doctor End Consultation Modal (Light Editorial Surface) ---- */}
      <ModalShell
        open={isDoctor && showEndModal}
        onClose={() => {
          if (!isEnding) {
            setEndError(null);
            setShowEndModal(false);
          }
        }}
        maxWidth={600}
        zIndex={110}
        ariaLabel="Conclude Consultation & Generate Summary"
      >
        <div className={styles.endModalBody}>
          <div className={styles.endModalHead}>
            <CheckCircle2 size={22} color="var(--accent)" aria-hidden="true" />
            <h2 className={styles.endModalTitle}>Conclude Consultation &amp; Generate Summary</h2>
          </div>

          <p className={styles.endModalSub}>
            Ending this consultation will finalize the appointment and run the summary pipeline to
            create the structured clinical note for the patient.
          </p>

          <div className={styles.captureBar}>
            <ClipboardList size={14} aria-hidden="true" />
            <span>
              Captured: {totalCapturedLines} transcript line{totalCapturedLines === 1 ? '' : 's'} (
              {transcription.transcriptWordCount} words) · {messages.length} chat message
              {messages.length === 1 ? '' : 's'}
            </span>
          </div>

          <div className={styles.summaryPreview}>
            <div>
              <strong>Chief Complaint:</strong>{' '}
              {appointment?.chiefComplaint || 'Consultation follow-up'}
            </div>
            <div>
              <strong>Observations:</strong>{' '}
              {[
                vitalBP.trim() ? `BP ${vitalBP.trim()}` : null,
                vitalPulse.trim() ? `Pulse ${vitalPulse.trim()}` : null,
                vitalTemp.trim() ? `Temp ${vitalTemp.trim()}` : null,
              ]
                .filter(Boolean)
                .join(', ') || 'Not recorded'}
            </div>
            <div>
              <strong>Doctor Advice:</strong> {doctorNotes.trim() || 'None specified'}
            </div>
            <div>
              <strong>Prescription / Actions:</strong> {prescribedActions.trim() || 'None specified'}
            </div>
            <div>
              <strong>Follow-up:</strong> {followUpAdvice.trim() || 'None specified'}
            </div>
          </div>

          {endError && (
            <Banner tone="danger" className={styles.endModalError}>
              {endError}
            </Banner>
          )}

          <div className={styles.endModalActions}>
            <Button
              variant="secondary"
              disabled={isEnding}
              onClick={() => {
                setEndError(null);
                setShowEndModal(false);
              }}
            >
              Return to Call
            </Button>
            <Button variant="primary" loading={isEnding} onClick={handleEndConsultation}>
              <CheckCircle2 size={15} aria-hidden="true" />
              {isEnding ? 'Saving Summary…' : 'Finalize & Save Summary'}
            </Button>
          </div>
        </div>
      </ModalShell>
    </div>
  );
};
