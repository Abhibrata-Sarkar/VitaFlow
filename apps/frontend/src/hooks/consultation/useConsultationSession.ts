import { useCallback, useEffect, useRef, useState } from 'react';
import type { NavigateFunction } from 'react-router-dom';
import { appointmentsApi, consultationsApi } from '../../services/api';
import { playNotificationChime } from '../useNotificationChime';
import type { Appointment, ConsultationSession, User } from '../../types';

interface UseConsultationSessionOptions {
  appointmentId: string | undefined;
  currentUser: User | null;
  navigate: NavigateFunction;
  onStartError?: (message: string) => void;
}

export function useConsultationSession({
  appointmentId,
  currentUser,
  navigate,
  onStartError,
}: UseConsultationSessionOptions) {
  const [session, setSession] = useState<ConsultationSession | null>(null);
  const [appointment, setAppointment] = useState<Appointment | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [callActive, setCallActive] = useState(false);
  const [secondsElapsed, setSecondsElapsed] = useState(0);
  const [countdownRemaining, setCountdownRemaining] = useState<number | null>(null);

  // Explicit DR-09 pre-join consent gate state
  const [hasConsented, setHasConsented] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);

  const hasNotifiedArrivalRef = useRef(false);
  const hasAutoStartedRef = useRef(false);
  const onStartErrorRef = useRef(onStartError);
  onStartErrorRef.current = onStartError;

  const isDoctor = currentUser?.role === 'DOCTOR';
  const peerDisplayName = isDoctor
    ? session?.patientName || 'Patient'
    : session?.doctorName || 'Doctor';

  const fetchSession = useCallback(async () => {
    if (!appointmentId) {
      setError('Invalid consultation link: missing appointment ID.');
      setLoading(false);
      return;
    }
    setError(null);
    try {
      const [sess, appt] = await Promise.all([
        consultationsApi.getSession(appointmentId),
        appointmentsApi.get(appointmentId),
      ]);
      setSession(sess);
      setAppointment(appt);
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      if (status === 401) {
        navigate(`/login?next=${encodeURIComponent(`/consultation/${appointmentId}`)}`, {
          replace: true,
        });
        return;
      }
      setSession(null);
      setCallActive(false);
      setError(
        err instanceof Error ? err.message : 'Unable to open video consultation session.',
      );
    } finally {
      setLoading(false);
    }
  }, [appointmentId, navigate]);

  useEffect(() => {
    hasAutoStartedRef.current = false;
    hasNotifiedArrivalRef.current = false;
    setHasConsented(false);
    setConsentChecked(false);
    setCallActive(false);
    void fetchSession();
  }, [fetchSession]);

  // Activate live call, WebRTC, and auto-start only after explicit DR-09 consent
  useEffect(() => {
    if (!hasConsented || !session?.canJoin || session.status === 'COMPLETED') {
      return;
    }
    setCallActive(true);
    if (
      session.status === 'SCHEDULED' &&
      !hasAutoStartedRef.current &&
      appointmentId &&
      (isDoctor || appointment?.status === 'CONFIRMED')
    ) {
      hasAutoStartedRef.current = true;
      consultationsApi
        .start(appointmentId)
        .then(setSession)
        .catch(() => {
          hasAutoStartedRef.current = false;
        });
    }
  }, [
    hasConsented,
    session?.canJoin,
    session?.status,
    appointment?.status,
    appointmentId,
    isDoctor,
  ]);

  // Call duration timer
  useEffect(() => {
    if (!callActive) return;
    const interval = setInterval(() => {
      setSecondsElapsed((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [callActive]);

  // Real-time countdown to -15 min room unlock window + 4s backend poller
  useEffect(() => {
    if (!session || session.status === 'COMPLETED' || session.canJoin) {
      setCountdownRemaining(null);
      return;
    }

    const activateFromFreshSession = (fresh: ConsultationSession) => {
      setSession(fresh);
      if (!fresh.canJoin) return;
      if (!hasNotifiedArrivalRef.current) {
        hasNotifiedArrivalRef.current = true;
        playNotificationChime();
        if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
          try {
            new Notification('PulseCare Consultation Active', {
              body: `Your video consultation with ${fresh.doctorName || 'Doctor'} is now open.`,
              icon: '/favicon.ico',
            });
          } catch {
            // ignore notification errors
          }
        }
      }
      if (appointmentId) {
        appointmentsApi.get(appointmentId).then(setAppointment).catch(() => {});
      }
    };

    const calculateRemaining = () => {
      const slotMs = session.slotAt ? new Date(session.slotAt).getTime() : null;
      if (!slotMs) return null;
      const unlockMs = slotMs - 15 * 60 * 1000;
      return Math.max(0, Math.floor((unlockMs - Date.now()) / 1000));
    };

    let unlockCheckSent = false;
    setCountdownRemaining(calculateRemaining());

    const timer = setInterval(() => {
      const remaining = calculateRemaining();
      setCountdownRemaining(remaining);

      if (remaining !== null && remaining <= 0 && !unlockCheckSent && appointmentId) {
        unlockCheckSent = true;
        consultationsApi
          .getSession(appointmentId)
          .then(activateFromFreshSession)
          .catch(console.warn);
      }
    }, 1000);

    const poller = setInterval(() => {
      if (appointmentId) {
        consultationsApi
          .getSession(appointmentId)
          .then(activateFromFreshSession)
          .catch(console.warn);
      }
    }, 4000);

    return () => {
      clearInterval(timer);
      clearInterval(poller);
    };
  }, [session?.canJoin, session?.status, session?.slotAt, appointmentId]);

  const handleStartConsultation = useCallback(async () => {
    if (!appointmentId) return;
    try {
      hasAutoStartedRef.current = true;
      const [updated, freshAppt] = await Promise.all([
        consultationsApi.start(appointmentId),
        appointmentsApi.get(appointmentId).catch(() => null),
      ]);
      if (freshAppt) setAppointment(freshAppt);
      setSession(updated);
      if (updated.canJoin && hasConsented) {
        setCallActive(true);
      }
    } catch (err: unknown) {
      hasAutoStartedRef.current = false;
      onStartErrorRef.current?.(
        err instanceof Error ? err.message : 'Failed to start consultation',
      );
    }
  }, [appointmentId, hasConsented]);

  const confirmConsent = useCallback(() => {
    setHasConsented(true);
  }, []);

  const declineConsent = useCallback(() => {
    if (window.history.length > 1) navigate(-1);
    else navigate(isDoctor ? '/doctor' : '/appointments');
  }, [navigate, isDoctor]);

  return {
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
    fetchSession,
  };
}
