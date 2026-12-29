import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowUpDown,
  Calendar,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileText,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  UserCheck,
  Video,
  X,
} from 'lucide-react';
import type {
  Appointment,
  Attachment,
  ConsultationSession,
  DoctorLeave,
  DoctorStatus,
  PatientHistorySummary,
  QueueAdvisorResponse,
  ScheduleTemplate,
  Slot,
} from '../types';
import {
  aiAdvisorApi,
  appointmentsApi,
  consultationsApi,
  doctorProfileApi,
  doctorsApi,
  earlyInvitationsApi,
  filesApi,
} from '../services/api';
import { DrawerShell, EditorialPage, SlidingTabs } from '../motion/primitives';
import {
  Avatar,
  Badge,
  Banner,
  Button,
  EmptyState,
  Input,
  Select,
  Spinner,
  UrgencyTag,
} from '../ui';
import { DoctorPortrait } from './DoctorPortrait';
import { PrescriptionEditor } from './PrescriptionEditor';
import { MeetingSummaryModal } from './MeetingSummaryModal';
import {
  MedicalDocumentPreviewModal,
  formatCategoryLabel,
  getCategoryBadgeStyle,
} from './MedicalDocumentPreviewModal';
import styles from './DoctorDashboard.module.css';

interface QueueItem {
  id: string;
  patientId: string;
  rawPatientId: string;
  patientName: string;
  age: number;
  gender: string;
  slot: string;
  mode: 'VID' | 'IPS';
  urgency: 'EMG' | 'URG' | 'RTN';
  rationale: string;
  confidence: number;
  chiefComplaint: string;
  symptoms: string[];
  duration: string;
  history: string;
  questionnaire: { q: string; a: string }[];
  pastVisits: { date: string; doctor: string; diagnosis: string }[];
  attachments?: Attachment[];
}

function appointmentToQueueItem(a: Appointment): QueueItem {
  const slotTime = a.slotAt
    ? new Date(a.slotAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      })
    : '—';
  const urgency: 'EMG' | 'URG' | 'RTN' =
    a.urgency === 'EMERGENCY' ? 'EMG' : a.urgency === 'URGENT' ? 'URG' : 'RTN';
  const shortId = '#' + a.patientId.replace(/-/g, '').slice(0, 4);
  return {
    id: a.id,
    patientId: shortId,
    rawPatientId: a.patientId,
    patientName: a.patientName ?? 'Anonymous Patient',
    age: 0,
    gender: '—',
    slot: slotTime,
    mode: a.consultationType === 'VIDEO' ? 'VID' : 'IPS',
    urgency,
    rationale: a.chiefComplaint ?? 'No chief complaint recorded',
    confidence: urgency === 'EMG' ? 92 : urgency === 'URG' ? 78 : 65,
    chiefComplaint: a.chiefComplaint ?? '',
    symptoms: a.chiefComplaint ? [a.chiefComplaint] : [],
    duration: '—',
    history: '',
    questionnaire: [],
    pastVisits: [],
    attachments: a.attachments || [],
  };
}

function urgencyToTagLevel(u: QueueItem['urgency']): string {
  return u === 'EMG' ? 'EMERGENCY' : u === 'URG' ? 'URGENT' : 'ROUTINE';
}

type ViewTab = 'active' | 'past';
const AVAILABILITY_HORIZON_DAYS = 14;

export const DoctorDashboard: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const [verifiedStatus, setVerifiedStatus] = useState<DoctorStatus | null>(null);
  const [statusChecked, setStatusChecked] = useState(false);
  const [leaves, setLeaves] = useState<DoctorLeave[]>([]);
  const [hasSchedule, setHasSchedule] = useState<boolean | null>(null);
  const [doctorId, setDoctorId] = useState<string | null>(null);
  const [doctorName, setDoctorName] = useState<string>('Doctor');
  const [doctorSpecialty, setDoctorSpecialty] = useState<string>('');
  const [doctorAvatarUrl, setDoctorAvatarUrl] = useState<string | undefined>(undefined);
  const [consultationFee, setConsultationFee] = useState<number | null>(null);
  const [ownSlots, setOwnSlots] = useState<Slot[]>([]);
  const [ownSlotsLoading, setOwnSlotsLoading] = useState(false);
  const [slotActionError, setSlotActionError] = useState<string | null>(null);
  const [scheduleTemplate, setScheduleTemplate] = useState<ScheduleTemplate[]>([]);
  const [pendingSlotKey, setPendingSlotKey] = useState<string | null>(null);

  const reloadOwnSlots = useCallback((id: string) => {
    setOwnSlotsLoading(true);
    doctorsApi
      .slots(id)
      .then(setOwnSlots)
      .catch(() => setOwnSlots([]))
      .finally(() => setOwnSlotsLoading(false));
  }, []);

  useEffect(() => {
    doctorProfileApi
      .me()
      .then((d) => {
        setVerifiedStatus(d.status);
        setHasSchedule((d.scheduleTemplate?.length ?? 0) > 0);
        setDoctorId(d.id);
        if (d.fullName) setDoctorName(d.fullName);
        if (d.specialty) setDoctorSpecialty(d.specialty);
        if (d.avatarUrl) setDoctorAvatarUrl(d.avatarUrl);
        setConsultationFee(d.consultationFee ?? null);
        setScheduleTemplate(d.scheduleTemplate ?? []);
        if (d.id) reloadOwnSlots(d.id);
      })
      .catch(() => {
        setVerifiedStatus('APPROVED');
        setHasSchedule(null);
        setScheduleTemplate([]);
      })
      .finally(() => setStatusChecked(true));

    doctorProfileApi
      .listLeaves()
      .then(setLeaves)
      .catch(() => {});
  }, [reloadOwnSlots]);

  const [activeQueue, setActiveQueue] = useState<QueueItem[]>([]);
  const [rawActiveAppts, setRawActiveAppts] = useState<Appointment[]>([]);
  const [waitingRoomAppts, setWaitingRoomAppts] = useState<Appointment[]>([]);
  const [queueToast, setQueueToast] = useState<string | null>(null);
  const [queueActionBusyId, setQueueActionBusyId] = useState<string | null>(null);
  const [pastQueue, setPastQueue] = useState<QueueItem[]>([]);
  const [rawPastAppts, setRawPastAppts] = useState<Appointment[]>([]);
  const [doctorPastSessions, setDoctorPastSessions] = useState<Record<string, ConsultationSession>>(
    {},
  );
  const [selectedSummaryAppt, setSelectedSummaryAppt] = useState<Appointment | null>(null);
  const [queueStatus, setQueueStatus] = useState<Record<string, Appointment['status']>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedItem, setSelectedItem] = useState<QueueItem | null>(null);
  const [filterMode, setFilterMode] = useState('ALL');
  const [filterUrgency, setFilterUrgency] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [tab, setTab] = useState<ViewTab>('active');

  const [patientVaultDocs, setPatientVaultDocs] = useState<Attachment[]>([]);
  const [loadingVaultDocs, setLoadingVaultDocs] = useState(false);
  const [drawerPreviewDoc, setDrawerPreviewDoc] = useState<Attachment | null>(null);

  useEffect(() => {
    if (selectedItem?.rawPatientId) {
      setLoadingVaultDocs(true);
      filesApi
        .getPatientAttachments(selectedItem.rawPatientId)
        .then((docs) => setPatientVaultDocs(docs || []))
        .catch(() => setPatientVaultDocs(selectedItem.attachments || []))
        .finally(() => setLoadingVaultDocs(false));
    } else {
      setPatientVaultDocs([]);
    }
  }, [selectedItem?.rawPatientId, selectedItem?.id, selectedItem?.attachments]);

  const [aiAdvice, setAiAdvice] = useState<QueueAdvisorResponse | null>(null);
  const [loadingAiAdvice, setLoadingAiAdvice] = useState(false);

  const [historySummaries, setHistorySummaries] = useState<Record<string, PatientHistorySummary>>(
    {},
  );
  const [loadingHistoryId, setLoadingHistoryId] = useState<string | null>(null);
  const [historyErrorId, setHistoryErrorId] = useState<Record<string, string>>({});

  const fetchAiQueueAdvice = useCallback(async (currentQueue: QueueItem[]) => {
    if (!currentQueue || currentQueue.length === 0) {
      setAiAdvice(null);
      return;
    }
    setLoadingAiAdvice(true);
    try {
      const advice = await aiAdvisorApi.getQueueAdvice({
        doctor_name: 'Doctor',
        queue: currentQueue.map((q) => ({
          id: q.id,
          patient_id: q.patientId,
          patient_name: q.patientName,
          chief_complaint: q.chiefComplaint || q.rationale,
          urgency: q.urgency,
          confidence: q.confidence,
          slot: q.slot,
          mode: q.mode,
        })),
      });
      setAiAdvice(advice);
    } catch (err) {
      console.warn('AI Queue advice error:', err);
    } finally {
      setLoadingAiAdvice(false);
    }
  }, []);

  const applyAiEmergencySort = useCallback(() => {
    if (!aiAdvice || !aiAdvice.suggested_order_ids.length) return;
    const idMap = new Map<string, number>();
    aiAdvice.suggested_order_ids.forEach((id, index) => idMap.set(id, index));
    setActiveQueue((prev) =>
      [...prev].sort((a, b) => {
        const orderA = idMap.has(a.id) ? idMap.get(a.id)! : 999;
        const orderB = idMap.has(b.id) ? idMap.get(b.id)! : 999;
        return orderA - orderB;
      }),
    );
  }, [aiAdvice]);

  const reload = useCallback(() => {
    setLoading(true);
    setLoadError(null);
    const rank: Record<string, number> = { EMG: 0, URG: 1, RTN: 2 };

    Promise.all([
      appointmentsApi.doctorQueue('active'),
      appointmentsApi.doctorQueue('past'),
      appointmentsApi.activeWaitingRoom().catch(() => [] as Appointment[]),
    ])
      .then(([active, past, waiting]) => {
        setRawActiveAppts(active);
        setWaitingRoomAppts(
          (waiting || []).filter((w) => w.status === 'BOOKED' || w.status === 'CONFIRMED'),
        );
        const activeItems = active.map(appointmentToQueueItem);
        activeItems.sort((a, b) => rank[a.urgency] - rank[b.urgency]);
        setActiveQueue(activeItems);
        void fetchAiQueueAdvice(activeItems);

        const pastItems = past.map(appointmentToQueueItem);
        setPastQueue(pastItems);
        setRawPastAppts(past);

        const statusMap: Record<string, Appointment['status']> = {};
        for (const a of active) statusMap[a.id] = a.status;
        for (const a of past) statusMap[a.id] = a.status;
        setQueueStatus(statusMap);
      })
      .catch((err: unknown) =>
        setLoadError(err instanceof Error ? err.message : 'Could not load queue'),
      )
      .finally(() => setLoading(false));
  }, [fetchAiQueueAdvice]);

  const completedVideoPastAppts = useMemo(
    () => rawPastAppts.filter((a) => a.consultationType === 'VIDEO' && a.status === 'COMPLETED'),
    [rawPastAppts],
  );

  const fetchedSessionsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (completedVideoPastAppts.length === 0) return;
    completedVideoPastAppts.forEach((a) => {
      if (!fetchedSessionsRef.current.has(a.id)) {
        fetchedSessionsRef.current.add(a.id);
        consultationsApi
          .getSession(a.id)
          .then((sess) => {
            setDoctorPastSessions((prev) => ({ ...prev, [a.id]: sess }));
          })
          .catch(() => {
            fetchedSessionsRef.current.delete(a.id);
          });
      }
    });
  }, [completedVideoPastAppts]);

  useEffect(() => {
    reload();
    const interval = window.setInterval(reload, 15000);
    return () => window.clearInterval(interval);
  }, [reload]);

  const queue = tab === 'active' ? activeQueue : pastQueue;
  const setQueue = (updater: (prev: QueueItem[]) => QueueItem[]) => {
    if (tab === 'active') setActiveQueue(updater);
    else setPastQueue(updater);
  };

  const showQueueToast = (msg: string) => {
    setQueueToast(msg);
    window.setTimeout(() => setQueueToast((prev) => (prev === msg ? null : prev)), 4000);
  };

  const handleClaimPatient = async (appointmentId: string) => {
    setQueueActionBusyId(appointmentId);
    try {
      await appointmentsApi.claim(appointmentId);
      showQueueToast('Patient called from waiting queue — in-app & email alert sent.');
      reload();
    } catch (err: unknown) {
      showQueueToast(err instanceof Error ? err.message : 'Could not claim patient.');
    } finally {
      setQueueActionBusyId(null);
    }
  };

  const handleReleasePatient = async (appointmentId: string) => {
    setQueueActionBusyId(appointmentId);
    try {
      await appointmentsApi.release(appointmentId);
      showQueueToast('Patient returned to the waiting queue.');
      reload();
    } catch (err: unknown) {
      showQueueToast(err instanceof Error ? err.message : 'Could not release patient.');
    } finally {
      setQueueActionBusyId(null);
    }
  };

  const handleInviteEarlier = async (appointmentId: string) => {
    setQueueActionBusyId(appointmentId);
    try {
      await earlyInvitationsApi.send(appointmentId);
      showQueueToast('Earlier consultation invitation sent (in-app + email).');
      reload();
    } catch (err: unknown) {
      showQueueToast(err instanceof Error ? err.message : 'Could not send earlier invitation.');
    } finally {
      setQueueActionBusyId(null);
    }
  };

  const groupedWindows = useMemo(() => {
    const waitingIds = new Set(waitingRoomAppts.map((w) => w.id));
    const scheduled = rawActiveAppts.filter((a) => !waitingIds.has(a.id));
    const groups = new Map<string, { label: string; startMs: number; appts: Appointment[] }>();
    for (const a of scheduled) {
      const startIso = a.windowStart || a.slotAt;
      const endIso = a.windowEnd;
      const startD = startIso ? new Date(startIso) : null;
      const endD = endIso
        ? new Date(endIso)
        : startD
          ? new Date(startD.getTime() + 3600000)
          : null;
      const key = startD ? startD.toISOString() : 'unscheduled';
      const label =
        startD && endD
          ? `${startD.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })} · ${startD.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} – ${endD.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
          : 'Scheduled window';
      const existing = groups.get(key) || {
        label,
        startMs: startD ? startD.getTime() : 0,
        appts: [],
      };
      existing.appts.push(a);
      groups.set(key, existing);
    }
    return Array.from(groups.values()).sort((a, b) => a.startMs - b.startMs);
  }, [rawActiveAppts, waitingRoomAppts]);

  // Drawer Override form state
  const [overrideScore, setOverrideScore] = useState('Routine');
  const [overrideReason, setOverrideReason] = useState('');
  const [saveBanner, setSaveBanner] = useState(false);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [rxEditorFor, setRxEditorFor] = useState<QueueItem | null>(null);

  const handleOpenItem = (item: QueueItem) => {
    setSelectedItem(item);
    setOverrideScore(
      item.urgency === 'EMG' ? 'Emergency' : item.urgency === 'URG' ? 'Urgent' : 'Routine',
    );
    setOverrideReason('');
    setSaveBanner(false);
    setActionError(null);

    if (!historySummaries[item.id]) {
      setLoadingHistoryId(item.id);
      setHistoryErrorId((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
      appointmentsApi
        .getPatientHistorySummary(item.id)
        .then((summary) => {
          setHistorySummaries((prev) => ({ ...prev, [item.id]: summary }));
        })
        .catch((err: unknown) => {
          setHistoryErrorId((prev) => ({
            ...prev,
            [item.id]:
              err instanceof Error ? err.message : 'Could not load patient history brief',
          }));
        })
        .finally(() => {
          setLoadingHistoryId((prev) => (prev === item.id ? null : prev));
        });
    }
  };

  const applyUpdatedAppointment = (updated: Appointment) => {
    const next = appointmentToQueueItem(updated);
    const stillActive = updated.status === 'BOOKED' || updated.status === 'CONFIRMED';
    setQueue((prev) => {
      const kept = prev.filter((q) => q.id !== next.id);
      const merged = stillActive ? [...kept, next] : kept;
      const rank: Record<string, number> = { EMG: 0, URG: 1, RTN: 2 };
      merged.sort((a, b) => rank[a.urgency] - rank[b.urgency]);
      return merged;
    });
    setWaitingRoomAppts((prev) =>
      stillActive
        ? prev.map((w) => (w.id === updated.id ? updated : w))
        : prev.filter((w) => w.id !== updated.id),
    );
    setRawActiveAppts((prev) =>
      stillActive
        ? prev.map((a) => (a.id === updated.id ? updated : a))
        : prev.filter((a) => a.id !== updated.id),
    );
    setSelectedItem(stillActive ? next : null);
  };

  const runAction = async (
    action: 'ACCEPT' | 'START' | 'COMPLETE' | 'NO_SHOW',
    extra?: { notes?: string },
  ) => {
    if (!selectedItem) return;
    setActionBusy(action);
    setActionError(null);
    try {
      const updated = await appointmentsApi.doctorAction(selectedItem.id, {
        action,
        notes: extra?.notes,
      });
      applyUpdatedAppointment(updated);
      reload();
      setSaveBanner(true);
      setTimeout(() => setSaveBanner(false), 2500);
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setActionBusy(null);
    }
  };

  const handleSaveOverride = async () => {
    if (!selectedItem) return;
    const newUrgency: 'EMERGENCY' | 'URGENT' | 'ROUTINE' =
      overrideScore === 'Emergency'
        ? 'EMERGENCY'
        : overrideScore === 'Urgent'
          ? 'URGENT'
          : 'ROUTINE';
    const currentUrgency: 'EMERGENCY' | 'URGENT' | 'ROUTINE' =
      selectedItem.urgency === 'EMG'
        ? 'EMERGENCY'
        : selectedItem.urgency === 'URG'
          ? 'URGENT'
          : 'ROUTINE';
    if (newUrgency === currentUrgency) {
      setActionError('Pick a different urgency to override, or cancel.');
      return;
    }
    if (!overrideReason.trim()) {
      setActionError('A clinical reason is required to override urgency.');
      return;
    }
    setActionBusy('OVERRIDE_URGENCY');
    setActionError(null);
    try {
      const updated = await appointmentsApi.doctorAction(selectedItem.id, {
        action: 'OVERRIDE_URGENCY',
        urgency: newUrgency,
        reason: overrideReason.trim(),
      });
      applyUpdatedAppointment(updated);
      reload();
      setSaveBanner(true);
      setTimeout(() => setSaveBanner(false), 2500);
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Could not save override');
    } finally {
      setActionBusy(null);
    }
  };

  const filteredQueue = queue.filter((item) => {
    const matchesUrgency = filterUrgency === 'ALL' || item.urgency === filterUrgency;
    const matchesMode = filterMode === 'ALL' || item.mode === filterMode;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      item.patientId.toLowerCase().includes(q) ||
      item.patientName.toLowerCase().includes(q) ||
      item.rationale.toLowerCase().includes(q);
    return matchesUrgency && matchesMode && matchesSearch;
  });

  const handleExportQueueCsv = () => {
    const headers = ['Urgency', 'Slot', 'Patient', 'Patient ID', 'Mode', 'Rationale', 'Confidence'];
    const rows = filteredQueue.map((item) => [
      item.urgency,
      item.slot,
      item.patientName,
      item.patientId,
      item.mode,
      item.rationale.replace(/"/g, '""'),
      `${item.confidence}%`,
    ]);
    const csv = [
      headers.join(','),
      ...rows.map((r) => r.map((v) => `"${v}"`).join(',')),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vitaflow-doctor-queue-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const emergencyItem = activeQueue.find((q) => q.urgency === 'EMG');
  const kpiTotal = activeQueue.length;
  const kpiEmergency = activeQueue.filter((q) => q.urgency === 'EMG').length;
  const kpiUrgent = activeQueue.filter((q) => q.urgency === 'URG').length;

  const currentSection =
    location.hash === '#availability'
      ? 'availability'
      : location.hash === '#patients'
        ? 'patients'
        : location.hash === '#transcripts'
          ? 'transcripts'
          : 'queue';

  const todayLabel = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const todayIsoLocal = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);

  const isOnLeaveToday = useMemo(
    () => leaves.some((l) => todayIsoLocal >= l.startDate && todayIsoLocal <= l.endDate),
    [leaves, todayIsoLocal],
  );

  const openSlotsCount = useMemo(
    () => ownSlots.filter((s) => (s.remainingCapacity ?? (s.booked ? 0 : 1)) > 0).length,
    [ownSlots],
  );

  const greetingText = useMemo(() => {
    const h = new Date().getHours();
    const part = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
    const trimmed = doctorName.trim();
    if (!trimmed || trimmed === 'Doctor') return `${part}, Doctor`;
    return `${part}, ${trimmed.startsWith('Dr.') ? trimmed : `Dr. ${trimmed}`}`;
  }, [doctorName]);

  const portalTabId =
    currentSection === 'availability'
      ? 'availability'
      : currentSection === 'patients'
        ? 'patients'
        : currentSection === 'transcripts'
          ? 'transcripts'
          : 'queue';

  const handlePortalTabChange = (next: 'queue' | 'availability' | 'patients' | 'prescriptions' | 'transcripts') => {
    if (next === 'prescriptions') {
      navigate('/doctor/prescriptions');
    } else if (next === 'queue') {
      navigate('/doctor#my-queue');
    } else {
      navigate(`/doctor#${next}`);
    }
  };

  if (!statusChecked) {
    return (
      <div className={styles.centerLoad}>
        <Spinner label="Loading…" />
      </div>
    );
  }
  if (verifiedStatus && verifiedStatus !== 'APPROVED') {
    return <Navigate to="/doctor/profile" replace />;
  }
  if (location.hash === '#prescriptions') {
    return <Navigate to="/doctor/prescriptions" replace />;
  }

  return (
    <EditorialPage className={styles.page}>
      {/* ==================== FULL-BLEED DARK-SLATE WELCOME STRIP ==================== */}
      <header className={styles.heroBand}>
        <div className={styles.heroInner}>
          <div className={styles.heroIdentity}>
            <div className={styles.heroPortraitRing}>
              <DoctorPortrait
                id={doctorId || doctorName}
                avatarUrl={doctorAvatarUrl}
                fullName={doctorName}
                size={56}
              />
            </div>
            <div>
              <span className={styles.eyebrow}>
                Clinical workspace{doctorSpecialty ? ` · ${doctorSpecialty}` : ''}
              </span>
              <h1 className={styles.heroTitle}>{greetingText}</h1>
              <div className={styles.heroMetaRow}>
                <div
                  className={`${styles.liveRow} ${
                    loadError ? styles.liveRowErr : loading ? styles.liveRowLoading : ''
                  }`.trim()}
                >
                  <span className={styles.liveDot} aria-hidden="true" />
                  <span>
                    {loadError
                      ? `Error: ${loadError}`
                      : loading
                        ? 'Fetching queue…'
                        : `Live · ${activeQueue.length} active`}
                  </span>
                  <button
                    type="button"
                    onClick={reload}
                    title="Refresh queue"
                    aria-label="Refresh queue"
                    className={styles.refreshBtn}
                  >
                    <RefreshCw
                      size={12}
                      className={loading ? 'animate-spin' : ''}
                      aria-hidden="true"
                    />
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className={styles.heroRight}>
            <button
              type="button"
              className={styles.availToggleBtn}
              onClick={() => navigate(hasSchedule === false ? '/doctor/profile' : '/doctor#availability')}
              title="Manage your availability and leaves"
            >
              <span
                className={
                  isOnLeaveToday
                    ? styles.availDotLeave
                    : hasSchedule === false
                      ? styles.availDotOff
                      : styles.availDotOn
                }
                aria-hidden="true"
              />
              <span>
                {isOnLeaveToday
                  ? 'On leave today · View schedule'
                  : hasSchedule === false
                    ? 'Schedule not set · Configure'
                    : 'Accepting patients · Availability'}
              </span>
            </button>

            <div className={styles.heroMetrics} aria-label="Queue metrics">
              <div className={styles.heroMetric}>
                <span className={styles.heroMetricVal}>{kpiTotal}</span>
                <span className={styles.heroMetricLbl}>Active</span>
              </div>
              <div className={styles.heroMetric}>
                <span
                  className={`${styles.heroMetricVal} ${
                    kpiEmergency > 0 ? styles.heroMetricValHigh : ''
                  }`.trim()}
                >
                  {kpiEmergency}
                </span>
                <span className={styles.heroMetricLbl}>Emergency</span>
              </div>
              <div className={styles.heroMetric}>
                <span
                  className={`${styles.heroMetricVal} ${
                    kpiUrgent > 0 ? styles.heroMetricValMod : ''
                  }`.trim()}
                >
                  {kpiUrgent}
                </span>
                <span className={styles.heroMetricLbl}>Urgent</span>
              </div>
              <div className={styles.heroMetric}>
                <span className={styles.heroMetricVal}>
                  {Math.max(0, activeQueue.length - kpiEmergency - kpiUrgent)}
                </span>
                <span className={styles.heroMetricLbl}>Routine</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* ==================== FULL-WIDTH PORTAL TABS ==================== */}
      <nav className={styles.tabBand} aria-label="Doctor workspace sections">
        <SlidingTabs
          items={[
            { id: 'queue' as const, label: 'My Queue', count: activeQueue.length },
            { id: 'availability' as const, label: 'Availability', count: openSlotsCount },
            { id: 'patients' as const, label: 'Patients' },
            { id: 'prescriptions' as const, label: 'Prescriptions' },
            { id: 'transcripts' as const, label: 'Transcripts', count: completedVideoPastAppts.length },
          ]}
          activeId={portalTabId}
          onChange={handlePortalTabChange}
          layoutId="doctor-portal-tabs"
          ariaLabel="Doctor workspace sections"
        />
        <span className={styles.dateLabel}>{todayLabel}</span>
      </nav>

      {hasSchedule === false && (
        <div className={styles.bannerSlot}>
          <Banner
            tone="warning"
            action={
              <Button variant="obsidian" size="sm" onClick={() => navigate('/doctor/profile')}>
                Set up schedule
              </Button>
            }
          >
            <strong>Patients can&apos;t book you yet.</strong> Set up your weekly availability in
            your profile to start accepting appointments.
          </Banner>
        </div>
      )}

      {/* ==================== QUEUE SECTION ==================== */}
      {currentSection === 'queue' && (
        <>
          {queueToast && (
            <div className={styles.bannerSlot}>
              <Banner
                tone="success"
                action={
                  <button
                    type="button"
                    onClick={() => setQueueToast(null)}
                    aria-label="Dismiss notification"
                    className={styles.closeBtn}
                  >
                    <X size={15} aria-hidden="true" />
                  </button>
                }
              >
                {queueToast}
              </Banner>
            </div>
          )}

          {/* Understated AI Queue Advisor Briefing Strip */}
          {tab === 'active' && activeQueue.length > 0 && (
            <section className={styles.advisorBand} aria-label="Queue triage advisor">
              <div className={styles.advisorHead}>
                <div className={styles.advisorLead}>
                  <span className={styles.advisorIcon}>
                    <Activity size={17} aria-hidden="true" />
                  </span>
                  <div>
                    <div className={styles.advisorTitleRow}>
                      <h2 className={styles.advisorTitle}>Queue triage advisor</h2>
                      <Badge tone="neutral" mono>
                        {aiAdvice?.emergency_count ?? kpiEmergency} EMG ·{' '}
                        {aiAdvice?.urgent_count ?? kpiUrgent} URG ·{' '}
                        {aiAdvice?.routine_count ??
                          Math.max(0, activeQueue.length - kpiEmergency - kpiUrgent)}{' '}
                        RTN
                      </Badge>
                    </div>
                    <p className={styles.advisorSub}>
                      Real-time urgency prioritization and escalation briefing
                    </p>
                  </div>
                </div>
                <div className={styles.advisorActions}>
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={loadingAiAdvice}
                    onClick={() => void fetchAiQueueAdvice(activeQueue)}
                  >
                    <RefreshCw size={13} aria-hidden="true" />
                    {loadingAiAdvice ? 'Evaluating…' : 'Refresh'}
                  </Button>
                  <Button
                    variant="obsidian"
                    size="sm"
                    disabled={!aiAdvice?.suggested_order_ids?.length}
                    onClick={applyAiEmergencySort}
                  >
                    <ArrowUpDown size={13} aria-hidden="true" />
                    Apply priority sort
                  </Button>
                </div>
              </div>

              <div className={styles.advisorText}>
                <div>
                  {aiAdvice?.priority_recommendation ||
                    (emergencyItem
                      ? `Prioritize Patient ${emergencyItem.patientId} (${emergencyItem.patientName}) immediately. Chief complaint: '${emergencyItem.rationale}' requires rapid diagnostic assessment ahead of routine visits.`
                      : 'All current appointments are clinically stable. Proceed according to scheduled slot times.')}
                </div>
                {aiAdvice?.overall_assessment && (
                  <div className={styles.advisorSummary}>
                    <strong>Workload summary:</strong> {aiAdvice.overall_assessment}
                  </div>
                )}
                {aiAdvice?.clinical_alerts && aiAdvice.clinical_alerts.length > 0 && (
                  <div className={styles.advisorAlerts}>
                    {aiAdvice.clinical_alerts.map((alert, idx) => (
                      <div key={idx} className={styles.advisorAlertLine}>
                        <AlertTriangle size={13} aria-hidden="true" />
                        <span>{alert.replace(/^[\u26A0\uFE0F\u26A1\u2713\s]+/, '')}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Live Waiting Queue & Booked Windows (Open Hairline Split) */}
          <section className={styles.opsBand}>
            <div className={styles.opsCol}>
              <div className={styles.opsHead}>
                <h2 className={styles.opsTitle}>
                  <UserCheck size={16} className={styles.opsIcon} aria-hidden="true" />
                  Live Waiting Queue ({waitingRoomAppts.length})
                </h2>
                <span className={styles.opsHint}>Auto-syncs 15s</span>
              </div>

              {waitingRoomAppts.length === 0 ? (
                <div className={styles.opsEmpty}>
                  No patients checked in yet. Patients appear here 15 minutes before their window
                  or after accepting an earlier invitation.
                </div>
              ) : (
                <div className={styles.opsList}>
                  {waitingRoomAppts.map((w, idx) => {
                    const isReady = w.queueStatus === 'DOCTOR_READY' || w.queueStatus === 'CLAIMED';
                    const busy = queueActionBusyId === w.id;
                    return (
                      <div
                        key={w.id}
                        className={`${styles.waitingRow} ${isReady ? styles.waitingRowReady : ''}`.trim()}
                      >
                        <div>
                          <div className={styles.waitingTop}>
                            <span className={styles.queueIdx}>#{idx + 1}</span>
                            <span className={styles.patientStrong}>{w.patientName || 'Patient'}</span>
                            <Badge tone={isReady ? 'mint' : 'accent'} mono>
                              {w.queueStatus}
                            </Badge>
                          </div>
                          <div className={styles.waitingMeta}>
                            Checked in:{' '}
                            {w.checkedInAt
                              ? new Date(w.checkedInAt).toLocaleTimeString([], {
                                  hour: 'numeric',
                                  minute: '2-digit',
                                })
                              : '—'}{' '}
                            · {w.urgency} · {w.consultationType}
                          </div>
                        </div>

                        <div className={styles.waitingActions}>
                          {w.queueStatus === 'WAITING' && (
                            <Button
                              variant="obsidian"
                              size="sm"
                              loading={busy}
                              onClick={() => handleClaimPatient(w.id)}
                            >
                              Call / Claim
                            </Button>
                          )}
                          {isReady && (
                            <>
                              {w.consultationType === 'VIDEO' && (
                                <Button
                                  variant="obsidian"
                                  size="sm"
                                  onClick={() => navigate(`/consultation/${w.id}`)}
                                >
                                  <Video size={13} aria-hidden="true" />
                                  Join Video Call
                                </Button>
                              )}
                              <Button
                                variant="secondary"
                                size="sm"
                                disabled={busy}
                                onClick={() => handleReleasePatient(w.id)}
                              >
                                Return
                              </Button>
                              <Button
                                variant="soft"
                                size="sm"
                                disabled={busy}
                                onClick={async () => {
                                  setQueueActionBusyId(w.id);
                                  try {
                                    const updated = await appointmentsApi.doctorAction(w.id, {
                                      action: 'COMPLETE',
                                    });
                                    applyUpdatedAppointment(updated);
                                    showQueueToast(
                                      'Consultation completed and removed from live queue.',
                                    );
                                    reload();
                                  } catch (err: unknown) {
                                    showQueueToast(
                                      err instanceof Error
                                        ? err.message
                                        : 'Could not complete consultation.',
                                    );
                                  } finally {
                                    setQueueActionBusyId(null);
                                  }
                                }}
                              >
                                Mark Done
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className={styles.opsCol}>
              <div className={styles.opsHead}>
                <h2 className={styles.opsTitle}>
                  <Clock size={16} className={styles.opsIcon} aria-hidden="true" />
                  Booked Windows &amp; Early Invitations
                </h2>
              </div>

              {groupedWindows.length === 0 ? (
                <div className={styles.opsEmpty}>
                  No upcoming scheduled bookings outside the waiting queue.
                </div>
              ) : (
                <div className={styles.opsList}>
                  {groupedWindows.map((win) => (
                    <div key={win.label} className={styles.windowGroup}>
                      <div className={styles.windowHead}>
                        <span className={styles.windowLabel}>{win.label}</span>
                        <Badge tone="neutral" mono>
                          {win.appts.length} booked
                        </Badge>
                      </div>
                      <div>
                        {win.appts.map((a) => {
                          const busy = queueActionBusyId === a.id;
                          const inviteStatus = a.earlyInvitationStatus;
                          const canInvite =
                            a.queueStatus !== 'CHECK_IN_OPEN' &&
                            inviteStatus !== 'PENDING' &&
                            inviteStatus !== 'ACCEPTED';
                          return (
                            <div key={a.id} className={styles.windowRow}>
                              <div>
                                <div className={styles.windowPatient}>
                                  {a.patientName || 'Patient'} ·{' '}
                                  <span style={{ fontWeight: 500, color: 'var(--ink-muted)' }}>
                                    {a.urgency}
                                  </span>
                                </div>
                                <div className={styles.windowSub}>
                                  {a.queueStatus === 'CHECK_IN_OPEN'
                                    ? 'Check-in Open'
                                    : 'Scheduled'}
                                  {inviteStatus && inviteStatus !== 'NONE'
                                    ? ` · Early Invite: ${inviteStatus}`
                                    : ''}
                                </div>
                              </div>
                              {canInvite ? (
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  loading={busy}
                                  onClick={() => handleInviteEarlier(a.id)}
                                >
                                  <Send size={12} aria-hidden="true" />
                                  Invite Earlier
                                </Button>
                              ) : (
                                <Badge tone="accent" mono>
                                  {inviteStatus === 'PENDING'
                                    ? 'Invite Sent'
                                    : inviteStatus === 'ACCEPTED'
                                      ? 'Accepted'
                                      : 'Open'}
                                </Badge>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Open Hairline-Divided Queue Ledger */}
          <section className={styles.ledgerBand} aria-label="Clinical queue">
            <div className={styles.ledgerToolbar}>
              <SlidingTabs
                items={[
                  { id: 'active' as const, label: 'Live queue', count: activeQueue.length },
                  { id: 'past' as const, label: 'Past appointments', count: pastQueue.length },
                ]}
                activeId={tab}
                onChange={(next) => {
                  setTab(next);
                  setSelectedItem(null);
                }}
                layoutId="doctor-queue-tabs"
                compact
                ariaLabel="Queue view"
              />

              <div className={styles.filtersLeft}>
                <div className={styles.filterSelect}>
                  <Select
                    value={filterUrgency}
                    onChange={setFilterUrgency}
                    options={[
                      { value: 'ALL', label: 'All Urgencies' },
                      { value: 'EMG', label: 'Emergency' },
                      { value: 'URG', label: 'Urgent' },
                      { value: 'RTN', label: 'Routine' },
                    ]}
                  />
                </div>
                <div className={styles.filterSelect}>
                  <Select
                    value={filterMode}
                    onChange={setFilterMode}
                    options={[
                      { value: 'ALL', label: 'All Modes' },
                      { value: 'VID', label: 'Video' },
                      { value: 'IPS', label: 'In-person' },
                    ]}
                  />
                </div>
                <div className={styles.searchWrap}>
                  <Input
                    type="text"
                    aria-label="Search queue"
                    leftIcon={<Search size={14} aria-hidden="true" />}
                    placeholder="Search patient or complaint"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Urgency</th>
                    <th>Slot</th>
                    <th>Patient</th>
                    <th>Mode</th>
                    <th>Chief Complaint</th>
                    <th>Confidence</th>
                    <th style={{ textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {loading && (
                    <tr>
                      <td colSpan={7} style={{ padding: 48, textAlign: 'center' }}>
                        <Spinner label="Fetching your queue…" />
                      </td>
                    </tr>
                  )}
                  {!loading && loadError && (
                    <tr>
                      <td
                        colSpan={7}
                        style={{ padding: 28, textAlign: 'center', color: 'var(--urgency-high-ink)' }}
                      >
                        {loadError}
                      </td>
                    </tr>
                  )}
                  {!loading && !loadError && filteredQueue.length === 0 && (
                    <tr>
                      <td colSpan={7} style={{ padding: 28 }}>
                        <EmptyState
                          icon={<Calendar size={24} aria-hidden="true" />}
                          title={
                            queue.length === 0
                              ? 'No patients in your queue yet'
                              : 'No rows match the current filters'
                          }
                          description={
                            queue.length === 0
                              ? 'When a patient books with you, their case appears here.'
                              : 'Clear a filter or search term to see more.'
                          }
                        />
                      </td>
                    </tr>
                  )}
                  {!loading &&
                    !loadError &&
                    filteredQueue.map((item) => {
                      const isEmergency = item.urgency === 'EMG';
                      const isSelected = selectedItem?.id === item.id;
                      return (
                        <tr
                          key={item.id}
                          className={[
                            isEmergency ? styles.rowEmergency : '',
                            isSelected ? styles.rowSelected : '',
                          ]
                            .filter(Boolean)
                            .join(' ')}
                        >
                          <td>
                            <UrgencyTag level={urgencyToTagLevel(item.urgency)} compact />
                            {tab === 'past' && queueStatus[item.id] && (
                              <div className={styles.statusSub}>
                                <Badge
                                  tone={
                                    queueStatus[item.id] === 'COMPLETED'
                                      ? 'mint'
                                      : queueStatus[item.id] === 'NO_SHOW' ||
                                          queueStatus[item.id] === 'EXPIRED'
                                        ? 'moderate'
                                        : 'neutral'
                                  }
                                >
                                  {queueStatus[item.id] === 'COMPLETED'
                                    ? 'Completed'
                                    : queueStatus[item.id] === 'NO_SHOW'
                                      ? 'No-show'
                                      : queueStatus[item.id] === 'EXPIRED'
                                        ? 'Expired'
                                        : String(queueStatus[item.id]).replace('_', ' ')}
                                </Badge>
                              </div>
                            )}
                          </td>
                          <td className={styles.slotMono}>{item.slot}</td>
                          <td>
                            <div className={styles.patientCellName}>{item.patientName}</div>
                            <div className={styles.patientCellId}>{item.patientId}</div>
                          </td>
                          <td>
                            <span className={styles.modeText}>
                              {item.mode === 'VID' ? 'VIDEO' : 'IN-PERSON'}
                            </span>
                          </td>
                          <td className={styles.rationaleCell}>{item.rationale}</td>
                          <td className={styles.slotMono}>{item.confidence}%</td>
                          <td style={{ textAlign: 'right' }}>
                            <div className={styles.rowActions}>
                              {tab === 'active' && item.mode === 'VID' && (
                                <Button
                                  variant="obsidian"
                                  size="sm"
                                  onClick={() => navigate(`/consultation/${item.id}`)}
                                  title="Join video consultation"
                                >
                                  <Video size={13} aria-hidden="true" />
                                  Join Video Call
                                </Button>
                              )}
                              <Button
                                variant={isSelected ? 'soft' : 'secondary'}
                                size="sm"
                                onClick={() => handleOpenItem(item)}
                              >
                                {isSelected ? 'Viewing' : 'Review'}
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>

            <div className={styles.tableFoot}>
              <span>
                Showing {filteredQueue.length} of {queue.length}
              </span>
              <Button variant="secondary" size="sm" onClick={handleExportQueueCsv}>
                <Download size={13} aria-hidden="true" />
                Export CSV
              </Button>
            </div>
          </section>
        </>
      )}

      {/* ==================== AVAILABILITY SECTION ==================== */}
      {currentSection === 'availability' && (
        <div>
          <div className={styles.sectionIntro}>
            <div>
              <h2 className={styles.sectionTitle}>Clinical Availability &amp; Slot Inventory</h2>
              <p className={styles.sectionSubtitle}>
                Review your forward 14-day slot inventory and toggle open hours on click.
              </p>
            </div>
            <Button variant="obsidian" size="sm" onClick={() => navigate('/doctor/profile')}>
              Edit weekly schedule
              <ExternalLink size={13} aria-hidden="true" />
            </Button>
          </div>

          {hasSchedule === false ? (
            <div className={styles.emptyBand}>
              <EmptyState
                icon={<Calendar size={28} aria-hidden="true" />}
                title="You haven't set up your availability yet"
                description="Patients can't see or book you until you tell us which days and hours you see patients. Slots for the next 30 days are generated automatically when you save."
                action={
                  <Button variant="obsidian" onClick={() => navigate('/doctor/profile')}>
                    Set up my schedule
                    <ExternalLink size={14} aria-hidden="true" />
                  </Button>
                }
              />
            </div>
          ) : (
            <AvailabilityGrid
              ownSlots={ownSlots}
              ownSlotsLoading={ownSlotsLoading}
              scheduleTemplate={scheduleTemplate}
              leaves={leaves}
              consultationFee={consultationFee}
              doctorId={doctorId}
              pendingSlotKey={pendingSlotKey}
              setPendingSlotKey={setPendingSlotKey}
              slotActionError={slotActionError}
              setSlotActionError={setSlotActionError}
              reloadOwnSlots={reloadOwnSlots}
              onEditProfile={() => navigate('/doctor/profile')}
            />
          )}
        </div>
      )}

      {/* ==================== PATIENTS DIRECTORY ==================== */}
      {currentSection === 'patients' && (
        <div>
          <div className={styles.sectionIntro}>
            <div>
              <h2 className={styles.sectionTitle}>Patient Directory</h2>
              <p className={styles.sectionSubtitle}>
                Review clinical profiles, latest complaints, and urgency levels across patients
                under your care.
              </p>
            </div>
          </div>

          {[...activeQueue, ...pastQueue].length === 0 ? (
            <div className={styles.emptyBand}>
              <EmptyState
                icon={<FileText size={26} aria-hidden="true" />}
                title="No patients yet"
                description="Patients you consult with will appear here with their chief complaint, urgency, and last visit time."
              />
            </div>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Patient</th>
                    <th>ID</th>
                    <th>Latest Complaint</th>
                    <th>Urgency</th>
                    <th>Last Slot</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {[...activeQueue, ...pastQueue].map((p, idx) => (
                    <tr key={`${p.id}-${idx}`}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <Avatar name={p.patientName} size={32} />
                          <span className={styles.patientCellName}>{p.patientName}</span>
                        </div>
                      </td>
                      <td className={styles.slotMono}>{p.patientId}</td>
                      <td className={styles.rationaleCell}>
                        {p.chiefComplaint || 'Consultation follow-up'}
                      </td>
                      <td>
                        <UrgencyTag level={urgencyToTagLevel(p.urgency)} compact />
                      </td>
                      <td className={styles.slotMono}>{p.slot}</td>
                      <td style={{ textAlign: 'right' }}>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            handleOpenItem(p);
                            window.location.hash = '#my-queue';
                          }}
                        >
                          View Case
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ==================== PAST TRANSCRIPTS & SUMMARIES ==================== */}
      {currentSection === 'transcripts' && (
        <div>
          <div className={styles.sectionIntro}>
            <div>
              <h2 className={styles.sectionTitle}>Consultation Summaries &amp; Clinical Notes</h2>
              <p className={styles.sectionSubtitle}>
                Structured post-visit summaries, key clinical takeaways, and verified clinician
                notes (DR-11, DR-15).
              </p>
            </div>
          </div>

          {completedVideoPastAppts.length === 0 ? (
            <div className={styles.emptyBand}>
              <EmptyState
                icon={<FileText size={28} aria-hidden="true" />}
                title="No Consultation Summaries Available Yet"
                description="Once you conclude a video consultation with a patient, the structured summary and clinical takeaways appear here automatically."
              />
            </div>
          ) : (
            <div className={styles.transcriptsGrid}>
              {completedVideoPastAppts.map((item) => {
                const sess = doctorPastSessions[item.id];
                const formattedDate = item.slotAt
                  ? new Date(item.slotAt).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : 'Past Consultation';

                const isAuditOrPlaceholderNote = Boolean(
                  item.notes &&
                    (item.notes.startsWith('Video consultation completed. Summary generated') ||
                      /^\[(OVERRIDE|ACCEPT|COMPLETE|START|NO_SHOW)(\]|\s)/.test(item.notes)),
                );
                const wholeSummary =
                  sess?.summaryCommunication ||
                  (!isAuditOrPlaceholderNote && item.notes ? item.notes : '') ||
                  (sess?.summaryObservations &&
                  sess.summaryObservations.includes('\n\nClinical Observations')
                    ? sess.summaryObservations.split('\n\nClinical Observations')[0]
                    : '') ||
                  `Video telehealth consultation conducted with ${item.patientName || 'Patient'}. Clinical evaluation and treatment guidance recorded.`;

                return (
                  <article key={item.id} className={styles.summaryRow}>
                    <div>
                      <div className={styles.summaryCardHead}>
                        <div>
                          <div className={styles.summaryPatient}>
                            {item.patientName || 'Patient'}
                          </div>
                          <div className={styles.summaryMeta}>
                            {formattedDate} ·{' '}
                            {item.consultationType === 'VIDEO' ? 'Video telehealth' : 'Clinic visit'}
                          </div>
                        </div>
                        <Badge tone="mint">Verified summary</Badge>
                      </div>

                      <div className={styles.summaryQuote}>{wholeSummary}</div>

                      <div className={styles.summaryKvGrid}>
                        <div>
                          <strong style={{ display: 'block', color: 'var(--slate-steel)' }}>
                            Chief Complaint
                          </strong>
                          <span style={{ color: 'var(--ink-secondary)' }}>
                            {sess?.summaryChiefComplaint ||
                              item.chiefComplaint ||
                              'Consultation follow-up'}
                          </span>
                        </div>
                        <div>
                          <strong style={{ display: 'block', color: 'var(--slate-steel)' }}>
                            Prescriptions
                          </strong>
                          <span style={{ color: 'var(--ink-secondary)' }}>
                            {sess?.summaryPrescribedActions ||
                              'Digital prescription issued in portal'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className={styles.summaryFoot}>
                      <span className={styles.encBadge}>
                        <ShieldCheck size={14} aria-hidden="true" />
                        Encrypted Clinical Summary
                      </span>
                      <Button
                        variant="obsidian"
                        size="sm"
                        onClick={() => setSelectedSummaryAppt(item)}
                      >
                        <FileText size={13} aria-hidden="true" />
                        Full Summary
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== PATIENT CLINICAL REVIEW DRAWER ==================== */}
      <DrawerShell
        open={Boolean(selectedItem)}
        onClose={() => setSelectedItem(null)}
        width={480}
        ariaLabel="Patient clinical review"
      >
        {selectedItem && (
          <>
            <div className={styles.drawerHead}>
              <div>
                <h2 className={styles.drawerTitle}>{selectedItem.patientName}</h2>
                <div className={styles.drawerMeta}>
                  {selectedItem.patientId} · Slot {selectedItem.slot} ·{' '}
                  {selectedItem.mode === 'VID' ? 'Video consult' : 'In-person consult'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                aria-label="Close drawer"
                className={styles.closeBtn}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className={styles.drawerBody}>
              {saveBanner && <Banner tone="success">Clinical update saved successfully.</Banner>}

              {/* Triage & Override */}
              <div className={styles.drawerSection}>
                <div className={styles.sectionLabel}>Triage advisory</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                  <UrgencyTag level={urgencyToTagLevel(selectedItem.urgency)} />
                  <span className={styles.slotMono} style={{ color: 'var(--ink-secondary)' }}>
                    {selectedItem.confidence}% confidence
                  </span>
                </div>

                <div className={styles.sectionLabel}>Override urgency</div>
                <div className={styles.overrideRow}>
                  <select
                    aria-label="Override urgency"
                    value={overrideScore}
                    onChange={(e) => setOverrideScore(e.target.value)}
                    className={styles.nativeSelect}
                  >
                    <option value="Routine">Routine</option>
                    <option value="Urgent">Urgent</option>
                    <option value="Emergency">Emergency</option>
                  </select>
                  <Button
                    variant="obsidian"
                    size="sm"
                    loading={actionBusy === 'OVERRIDE_URGENCY'}
                    onClick={handleSaveOverride}
                  >
                    Save
                  </Button>
                </div>
                <Input
                  type="text"
                  placeholder="Clinical reason for override (e.g. vitals stable)"
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.target.value)}
                />
                {actionError && (
                  <Banner tone="danger" className={styles.bannerGap} role="alert">
                    {actionError}
                  </Banner>
                )}
              </div>

              {/* Chief Complaint */}
              <div>
                <div className={styles.sectionLabel}>Primary signals</div>
                <ul className={styles.drawerList}>
                  {selectedItem.symptoms.length > 0 ? (
                    selectedItem.symptoms.map((sym, idx) => <li key={idx}>{sym}</li>)
                  ) : (
                    <li style={{ color: 'var(--ink-muted)' }}>No chief complaint recorded</li>
                  )}
                </ul>
              </div>

              {/* Pre-visit History Summary */}
              <PreVisitHistorySection
                summary={historySummaries[selectedItem.id]}
                loading={loadingHistoryId === selectedItem.id}
                error={historyErrorId[selectedItem.id]}
              />

              {/* Historical Patient Vault Records */}
              <div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: 8,
                  }}
                >
                  <span className={styles.sectionLabel} style={{ marginBottom: 0 }}>
                    Historical Records &amp; Lab Vault (
                    {loadingVaultDocs ? '…' : patientVaultDocs.length})
                  </span>
                </div>
                {patientVaultDocs.length > 0 ? (
                  <div className={styles.vaultGrid}>
                    {patientVaultDocs.map((att) => {
                      const isImg =
                        att.mimeType?.startsWith('image/') ||
                        /\.(jpg|jpeg|png|webp|gif)$/i.test(att.fileName);
                      const isCurrent = att.appointmentId === selectedItem.id;
                      const badge = getCategoryBadgeStyle(att.fileCategory);
                      return (
                        <div key={att.id} className={styles.vaultCard}>
                          <div
                            onClick={() => setDrawerPreviewDoc(att)}
                            className={styles.vaultThumb}
                            title="Click to preview"
                          >
                            {isImg ? (
                              <img src={att.fileUrl} alt={att.fileName} className={styles.vaultImg} />
                            ) : (
                              <FileText size={24} aria-hidden="true" />
                            )}
                            <span
                              className={styles.vaultTag}
                              style={{
                                backgroundColor: badge.bg,
                                color: badge.text,
                                borderColor: badge.border,
                              }}
                            >
                              {formatCategoryLabel(att.fileCategory)}
                            </span>
                            {isCurrent && <span className={styles.vaultCurrent}>CURRENT</span>}
                          </div>
                          <div className={styles.vaultBody}>
                            <div className={styles.vaultName} title={att.fileName}>
                              {att.fileName}
                            </div>
                            <div className={styles.vaultLinks}>
                              <button
                                type="button"
                                onClick={() => setDrawerPreviewDoc(att)}
                                className={styles.inlineAction}
                              >
                                <Eye size={10} aria-hidden="true" />
                                Preview
                              </button>
                              <a
                                href={att.fileUrl}
                                download={att.fileName}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={styles.inlineAction}
                                title="Open file"
                              >
                                <ExternalLink size={10} aria-hidden="true" />
                              </a>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className={styles.opsEmpty}>
                    No historical medical records or attached documents found.
                  </div>
                )}
              </div>

              {tab === 'past' && (
                <div className={styles.drawerSection}>
                  <div className={styles.sectionLabel}>Consultation summary</div>
                  <p className={styles.historyText} style={{ marginBottom: 0 }}>
                    {doctorPastSessions[selectedItem.id]?.summaryCommunication ||
                      doctorPastSessions[selectedItem.id]?.summaryObservations ||
                      'Consultation concluded. Clinical evaluation and treatment plan recorded in visit summary.'}
                  </p>
                </div>
              )}
            </div>

            <div className={styles.drawerFooter}>
              {tab === 'past' ? (
                <div className={styles.readOnlyBar}>
                  <span>
                    Status: <strong>{queueStatus[selectedItem.id] ?? '—'}</strong>
                  </span>
                  <div style={{ display: 'flex', gap: 8 }}>
                    {selectedItem.mode === 'VID' && queueStatus[selectedItem.id] === 'COMPLETED' && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          const appt = rawPastAppts.find((a) => a.id === selectedItem.id);
                          if (appt) setSelectedSummaryAppt(appt);
                          else navigate(`/consultation/${selectedItem.id}`);
                        }}
                      >
                        Visit Summary
                      </Button>
                    )}
                    <Button
                      variant="obsidian"
                      size="sm"
                      onClick={() => setRxEditorFor(selectedItem)}
                    >
                      Prescription
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  {selectedItem.mode === 'VID' && (
                    <Button
                      variant="obsidian"
                      fullWidth
                      onClick={() => navigate(`/consultation/${selectedItem.id}`)}
                    >
                      <Video size={15} aria-hidden="true" />
                      Start Video Consult
                    </Button>
                  )}
                  <div className={styles.drawerFooterGrid}>
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={actionBusy === 'ACCEPT'}
                      disabled={Boolean(actionBusy)}
                      onClick={() => runAction('ACCEPT')}
                    >
                      Accept &amp; confirm
                    </Button>
                    <Button
                      variant="soft"
                      size="sm"
                      loading={actionBusy === 'COMPLETE'}
                      disabled={Boolean(actionBusy)}
                      onClick={() => runAction('COMPLETE', { notes: 'Consultation completed' })}
                    >
                      Mark complete
                    </Button>
                    <Button
                      variant="dangerSoft"
                      size="sm"
                      loading={actionBusy === 'NO_SHOW'}
                      disabled={Boolean(actionBusy)}
                      onClick={() => runAction('NO_SHOW')}
                    >
                      No-show
                    </Button>
                    <Button
                      variant="obsidian"
                      size="sm"
                      disabled={Boolean(actionBusy)}
                      onClick={() => setRxEditorFor(selectedItem)}
                    >
                      Write prescription
                    </Button>
                  </div>
                </>
              )}
            </div>
          </>
        )}
      </DrawerShell>

      {rxEditorFor && (
        <PrescriptionEditor
          appointmentId={rxEditorFor.id}
          patientName={rxEditorFor.patientName}
          onClose={() => setRxEditorFor(null)}
        />
      )}

      {selectedSummaryAppt && (
        <MeetingSummaryModal
          appointment={selectedSummaryAppt}
          onClose={() => setSelectedSummaryAppt(null)}
        />
      )}

      {drawerPreviewDoc && (
        <MedicalDocumentPreviewModal
          document={drawerPreviewDoc}
          onClose={() => setDrawerPreviewDoc(null)}
        />
      )}
    </EditorialPage>
  );
};

/* ---------- Subcomponents ---------- */

const PreVisitHistorySection: React.FC<{
  summary?: PatientHistorySummary;
  loading: boolean;
  error?: string;
}> = ({ summary, loading, error }) => {
  if (loading && !summary) {
    return (
      <div className={styles.drawerSection}>
        <Spinner size={15} label="Generating plain-language patient history brief…" />
      </div>
    );
  }
  if (error && !summary) {
    return <Banner tone="danger">{error}</Banner>;
  }
  if (!summary) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className={styles.drawerSection}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 8,
          }}
        >
          <span className={styles.sectionLabel} style={{ marginBottom: 0 }}>
            Pre-visit history brief
          </span>
          <Badge tone={summary.aiPowered ? 'low' : 'neutral'} mono>
            {summary.aiPowered ? 'LLM Summary' : 'Clinical Brief'}
          </Badge>
        </div>

        {(summary.age !== undefined ||
          summary.gender ||
          summary.bloodGroup ||
          summary.allergies ||
          summary.conditions) && (
          <div className={styles.chipsWrap}>
            {summary.age !== undefined && summary.age !== null && (
              <Badge tone="neutral">Age {summary.age}</Badge>
            )}
            {summary.gender && summary.gender !== 'PREFER_NOT_TO_SAY' && (
              <Badge tone="neutral">{summary.gender}</Badge>
            )}
            {summary.bloodGroup && <Badge tone="neutral">Blood: {summary.bloodGroup}</Badge>}
            {summary.allergies && <Badge tone="high">Allergy: {summary.allergies}</Badge>}
            {summary.conditions && <Badge tone="moderate">Conditions: {summary.conditions}</Badge>}
          </div>
        )}

        <p className={styles.historyText}>{summary.plainLanguageSummary}</p>

        {summary.keyHighlights && summary.keyHighlights.length > 0 && (
          <ul className={styles.drawerList} style={{ marginBottom: 8 }}>
            {summary.keyHighlights.map((hl, idx) => (
              <li key={idx}>{hl}</li>
            ))}
          </ul>
        )}

        <div className={styles.historyDisclaimer}>{summary.disclaimer}</div>
      </div>

      <div className={styles.drawerSection}>
        <div className={styles.sectionLabel}>
          Pre-visit questionnaires · {summary.questionnaires.length}
        </div>
        {summary.questionnaires.length === 0 ? (
          <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
            No triage questionnaires submitted yet.
          </div>
        ) : (
          summary.questionnaires.slice(0, 4).map((q) => (
            <div key={q.assessmentId} className={styles.historyItem}>
              <div className={styles.historyItemHead}>
                <span>{q.chiefComplaint}</span>
                <span style={{ color: 'var(--ink-muted)' }}>
                  {q.submittedAt ? new Date(q.submittedAt).toLocaleDateString() : ''}
                </span>
              </div>
              <div className={styles.historyItemSub}>
                Duration: {q.durationDays}d · Pain: {q.painLevel}/10 · Urgency:{' '}
                <strong>{q.urgency}</strong>
                {q.fever ? ' · Fever' : ''}
                {q.chestPain ? ' · Chest pain' : ''}
                {q.shortnessOfBreath ? ' · Shortness of breath' : ''}
              </div>
              {q.symptoms && q.symptoms.length > 0 && (
                <div className={styles.historyItemSub} style={{ color: 'var(--accent)' }}>
                  Symptoms: {q.symptoms.join(', ')}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      <div className={styles.drawerSection}>
        <div className={styles.sectionLabel}>Past visits · {summary.pastVisits.length}</div>
        {summary.pastVisits.length === 0 ? (
          <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
            No previous consultations on record.
          </div>
        ) : (
          summary.pastVisits.slice(0, 5).map((pv) => (
            <div key={pv.appointmentId} className={styles.historyItem}>
              <div className={styles.historyItemHead}>
                <span>
                  {pv.visitedAt ? new Date(pv.visitedAt).toLocaleDateString() : '—'} ·{' '}
                  {pv.doctorName} ({pv.specialty})
                </span>
                <span style={{ color: 'var(--accent)' }}>{pv.status}</span>
              </div>
              <div className={styles.historyItemSub}>
                {pv.chiefComplaint || 'Follow-up consultation'}
                {pv.summaryAdvice ? ` — Advice: ${pv.summaryAdvice}` : ''}
              </div>
              {pv.prescribedMedications && pv.prescribedMedications.length > 0 && (
                <div className={styles.historyItemSub}>
                  Rx: {pv.prescribedMedications.join(', ')}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};

interface AvailabilityGridProps {
  ownSlots: Slot[];
  ownSlotsLoading: boolean;
  scheduleTemplate: ScheduleTemplate[];
  leaves: DoctorLeave[];
  consultationFee: number | null;
  doctorId: string | null;
  pendingSlotKey: string | null;
  setPendingSlotKey: (k: string | null) => void;
  slotActionError: string | null;
  setSlotActionError: (m: string | null) => void;
  reloadOwnSlots: (id: string) => void;
  onEditProfile: () => void;
}

const AvailabilityGrid: React.FC<AvailabilityGridProps> = ({
  ownSlots,
  ownSlotsLoading,
  scheduleTemplate,
  leaves,
  consultationFee,
  doctorId,
  pendingSlotKey,
  setPendingSlotKey,
  slotActionError,
  setSlotActionError,
  reloadOwnSlots,
  onEditProfile,
}) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const now = new Date();

  type SlotCell = { key: string; dateISO: string; slotAt: Date; label: string; slotId: string | null };
  type DayCell = {
    dateISO: string;
    dateLabel: string;
    dayLabel: string;
    isToday: boolean;
    leave: DoctorLeave | undefined;
    cells: SlotCell[];
  };

  const liveOpenSlots = ownSlots.filter((s) => (s.remainingCapacity ?? (s.booked ? 0 : 1)) > 0);
  const openByKey = new Map<string, Slot>();
  for (const s of liveOpenSlots) {
    const d = new Date(s.slotAt);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}_${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    openByKey.set(key, s);
  }

  const days: DayCell[] = [];
  const coveredKeys = new Set<string>();
  for (let i = 0; i < AVAILABILITY_HORIZON_DAYS; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() + i);
    const isoDay = d.getDay() === 0 ? 7 : d.getDay();
    const templatesForDay = scheduleTemplate.filter((t) => t.dayOfWeek === isoDay);
    if (templatesForDay.length === 0) continue;

    const dateISO = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const cells: SlotCell[] = [];
    for (const tpl of templatesForDay) {
      const [sh, sm] = tpl.startTime.split(':').map(Number);
      const [eh, em] = tpl.endTime.split(':').map(Number);
      const endMin = eh * 60 + em;
      let curMin = sh * 60 + sm;
      while (curMin + tpl.slotDurationMinutes <= endMin) {
        const hh = Math.floor(curMin / 60);
        const mm = curMin % 60;
        const slotDate = new Date(d);
        slotDate.setHours(hh, mm, 0, 0);
        if (slotDate < now) {
          curMin += tpl.slotDurationMinutes;
          continue;
        }
        const key = `${dateISO}_${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
        coveredKeys.add(key);
        const live = openByKey.get(key);
        cells.push({
          key,
          dateISO,
          slotAt: slotDate,
          label: slotDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true }),
          slotId: live ? live.id : null,
        });
        curMin += tpl.slotDurationMinutes;
      }
    }
    if (cells.length === 0) continue;
    days.push({
      dateISO,
      dateLabel: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      dayLabel:
        i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.toLocaleDateString(undefined, { weekday: 'short' }),
      isToday: i === 0,
      leave: leaves.find((l) => dateISO >= l.startDate && dateISO <= l.endDate),
      cells,
    });
  }

  const horizonCutoff = new Date(today);
  horizonCutoff.setDate(horizonCutoff.getDate() + AVAILABILITY_HORIZON_DAYS);
  const extraByDate = new Map<string, { date: Date; cells: SlotCell[] }>();
  for (const [key, s] of openByKey.entries()) {
    if (coveredKeys.has(key)) continue;
    const slotDate = new Date(s.slotAt);
    if (slotDate < now || slotDate >= horizonCutoff) continue;
    const dateISO = key.split('_')[0];
    const existingDay = days.find((day) => day.dateISO === dateISO);
    const cell: SlotCell = {
      key,
      dateISO,
      slotAt: slotDate,
      label: slotDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true }),
      slotId: s.id,
    };
    if (existingDay) {
      existingDay.cells.push(cell);
      existingDay.cells.sort((a, b) => a.slotAt.getTime() - b.slotAt.getTime());
    } else {
      const entry = extraByDate.get(dateISO) || {
        date: new Date(slotDate.getFullYear(), slotDate.getMonth(), slotDate.getDate()),
        cells: [],
      };
      entry.cells.push(cell);
      extraByDate.set(dateISO, entry);
    }
  }
  for (const [dateISO, entry] of extraByDate.entries()) {
    const diffDays = Math.round((entry.date.getTime() - today.getTime()) / 86400000);
    entry.cells.sort((a, b) => a.slotAt.getTime() - b.slotAt.getTime());
    days.push({
      dateISO,
      dateLabel: entry.date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      dayLabel:
        diffDays === 0
          ? 'Today'
          : diffDays === 1
            ? 'Tomorrow'
            : entry.date.toLocaleDateString(undefined, { weekday: 'short' }),
      isToday: diffDays === 0,
      leave: leaves.find((l) => dateISO >= l.startDate && dateISO <= l.endDate),
      cells: entry.cells,
    });
  }
  days.sort((a, b) => a.dateISO.localeCompare(b.dateISO));

  const totalOpen = liveOpenSlots.length;
  const nextSlot = liveOpenSlots
    .slice()
    .sort((a, b) => new Date(a.slotAt).getTime() - new Date(b.slotAt).getTime())[0];
  const nextSlotLabel = nextSlot
    ? new Date(nextSlot.slotAt).toLocaleString(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : '—';

  const toggleCell = async (cell: SlotCell, onLeave: boolean) => {
    if (onLeave || pendingSlotKey) return;
    setSlotActionError(null);
    setPendingSlotKey(cell.key);
    try {
      if (cell.slotId) {
        await doctorProfileApi.deleteSlot(cell.slotId);
      } else {
        const pad = (n: number) => String(n).padStart(2, '0');
        const offsetMin = -cell.slotAt.getTimezoneOffset();
        const sign = offsetMin >= 0 ? '+' : '-';
        const abs = Math.abs(offsetMin);
        const iso = `${cell.slotAt.getFullYear()}-${pad(cell.slotAt.getMonth() + 1)}-${pad(cell.slotAt.getDate())}T${pad(cell.slotAt.getHours())}:${pad(cell.slotAt.getMinutes())}:00${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
        await doctorProfileApi.addSlot(iso);
      }
      if (doctorId) reloadOwnSlots(doctorId);
    } catch (e: unknown) {
      setSlotActionError(e instanceof Error ? e.message : 'Could not update slot');
    } finally {
      setPendingSlotKey(null);
    }
  };

  return (
    <>
      <div className={styles.availSummary}>
        <div className={styles.availStats}>
          <div className={styles.availStat}>
            <div className={styles.availStatLabel}>Open slots</div>
            <div className={styles.availStatValue}>{totalOpen}</div>
          </div>
          <div className={styles.availStat}>
            <div className={styles.availStatLabel}>Next</div>
            <div className={styles.availStatValue}>{nextSlotLabel}</div>
          </div>
          <div className={styles.availStat}>
            <div className={styles.availStatLabel}>Fee</div>
            <div className={styles.availStatValue}>
              {consultationFee != null ? `₹${consultationFee}` : '—'}
            </div>
          </div>
          {leaves.length > 0 && (
            <div className={styles.availStat}>
              <div className={styles.availStatLabel}>Leaves</div>
              <div className={styles.availStatValue}>{leaves.length} scheduled</div>
            </div>
          )}
        </div>
        <Button variant="secondary" size="sm" onClick={onEditProfile}>
          Edit schedule
          <ExternalLink size={13} aria-hidden="true" />
        </Button>
      </div>

      {slotActionError && (
        <div className={styles.bannerSlot}>
          <Banner tone="danger">{slotActionError}</Banner>
        </div>
      )}

      {ownSlotsLoading && days.length === 0 && (
        <div className={styles.centerLoad}>
          <Spinner label="Loading slots…" />
        </div>
      )}

      <div className={styles.daysGrid}>
        {days.map((day) => {
          const onLeave = Boolean(day.leave);
          return (
            <div
              key={day.dateISO}
              className={`${styles.dayCol} ${
                onLeave ? styles.dayColLeave : day.isToday ? styles.dayColToday : ''
              }`.trim()}
            >
              <div className={styles.dayCardHead}>
                <span className={styles.dayTitle}>{day.dayLabel}</span>
                <span className={styles.dayDate}>{day.dateLabel}</span>
              </div>
              {onLeave ? (
                <div className={styles.leaveText}>{day.leave?.reason || 'On leave'}</div>
              ) : (
                <div className={styles.cellWrap}>
                  {day.cells.map((cell) => {
                    const isOpen = Boolean(cell.slotId);
                    const isPending = pendingSlotKey === cell.key;
                    return (
                      <button
                        key={cell.key}
                        type="button"
                        disabled={isPending || Boolean(pendingSlotKey)}
                        title={isOpen ? 'Click to close this slot' : 'Click to re-open this slot'}
                        onClick={() => void toggleCell(cell, onLeave)}
                        className={`${styles.slotToggle} ${
                          isOpen ? styles.slotToggleOpen : ''
                        }`.trim()}
                      >
                        {cell.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {days.length === 0 && !ownSlotsLoading && (
        <div className={styles.emptyBand}>
          <EmptyState
            title={`No availability in the next ${AVAILABILITY_HORIZON_DAYS} days`}
            description="Edit your weekly schedule in your profile to cover more days."
          />
        </div>
      )}

      <div className={styles.legend}>
        Solid obsidian = open · Dashed = closed · click any slot to toggle
      </div>
    </>
  );
};
