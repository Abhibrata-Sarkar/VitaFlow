import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Bell, Clock, Video, X } from 'lucide-react';
import { appointmentsApi } from '../services/api';
import { isAppointmentLive } from '../utils/appointmentStatus';
import { playNotificationChime } from '../hooks/useNotificationChime';
import type { Appointment, User } from '../types';
import styles from './AppointmentReminderBanner.module.css';

interface AppointmentReminderBannerProps {
  currentUser: User | null;
}

export const AppointmentReminderBanner: React.FC<AppointmentReminderBannerProps> = ({ currentUser }) => {
  const navigate = useNavigate();
  const location = useLocation();

  const [activeAppointment, setActiveAppointment] = useState<Appointment | null>(null);
  const [timeStatus, setTimeStatus] = useState<string>('');
  const [isImminent, setIsImminent] = useState<boolean>(false);
  const [dismissedApptId, setDismissedApptId] = useState<string | null>(null);

  const chimePlayedRef = useRef<Set<string>>(new Set());

  const requestNotificationPermission = useCallback(async () => {
    if ('Notification' in window && Notification.permission === 'default') {
      try {
        await Notification.requestPermission();
      } catch {
        // Ignore permission failure
      }
    }
  }, []);

  const triggerDesktopNotification = useCallback(
    (appt: Appointment, msg: string) => {
      if ('Notification' in window && Notification.permission === 'granted') {
        try {
          const partnerName =
            currentUser?.role === 'DOCTOR'
              ? appt.patientName || 'Patient'
              : appt.doctorName || 'Doctor';
          new Notification('VitaFlow: Consultation Reminder', {
            body: `${msg} with ${partnerName}. Click to join.`,
            icon: '/favicon.ico',
          });
        } catch (e) {
          console.warn('Notification error:', e);
        }
      }
    },
    [currentUser],
  );

  const checkUpcomingAppointments = useCallback(async () => {
    if (!currentUser) {
      setActiveAppointment(null);
      return;
    }

    try {
      let appointments: Appointment[] = [];
      if (currentUser.role === 'DOCTOR') {
        appointments = await appointmentsApi.doctorQueue('active');
      } else if (currentUser.role === 'PATIENT') {
        appointments = await appointmentsApi.mine();
      }

      if (!appointments || appointments.length === 0) {
        setActiveAppointment(null);
        return;
      }

      const now = Date.now();

      const eligible = appointments.filter((appt) => {
        if (
          appt.status === 'CANCELLED' ||
          appt.status === 'COMPLETED' ||
          appt.status === 'EXPIRED' ||
          appt.status === 'NO_SHOW'
        ) {
          return false;
        }
        const anchor = appt.windowStart || appt.slotAt;
        if (!anchor) return false;
        if (
          appt.queueStatus === 'DOCTOR_READY' ||
          appt.queueStatus === 'CLAIMED' ||
          appt.earlyInvitationStatus === 'PENDING' ||
          appt.queueStatus === 'WAITING' ||
          appt.queueStatus === 'CHECK_IN_OPEN'
        ) {
          return true;
        }
        if (isAppointmentLive(anchor, appt.status)) return true;
        const diffMins = (new Date(anchor).getTime() - now) / (1000 * 60);
        return diffMins > 0 && diffMins <= 60;
      });

      const priorityRank = (a: Appointment): number => {
        if (a.queueStatus === 'DOCTOR_READY' || a.queueStatus === 'CLAIMED') return 0;
        if (a.earlyInvitationStatus === 'PENDING') return 1;
        if ((a.queueStatus === 'CHECK_IN_OPEN' || a.eligibleForWaitingRoom) && !a.checkedInAt) return 2;
        if (a.queueStatus === 'WAITING') return 3;
        return 4;
      };

      eligible.sort((a, b) => {
        const rankDiff = priorityRank(a) - priorityRank(b);
        if (rankDiff !== 0) return rankDiff;
        const tA = new Date((a.windowStart || a.slotAt)!).getTime();
        const tB = new Date((b.windowStart || b.slotAt)!).getTime();
        return tA - tB;
      });

      const candidate = eligible[0];
      if (!candidate) {
        setActiveAppointment(null);
        return;
      }

      const anchorTime = new Date((candidate.windowStart || candidate.slotAt)!).getTime();
      const diffMinutes = Math.round((anchorTime - now) / (1000 * 60));

      let statusMsg = '';
      let imminent = false;

      if (candidate.queueStatus === 'DOCTOR_READY' || candidate.queueStatus === 'CLAIMED') {
        statusMsg = 'Doctor is ready — join your consultation now.';
        imminent = true;
      } else if (candidate.earlyInvitationStatus === 'PENDING') {
        statusMsg = 'Your doctor offered an earlier slot. Open Visits to accept.';
        imminent = true;
      } else if (candidate.queueStatus === 'WAITING') {
        statusMsg = 'You are checked in and waiting in the queue for your doctor.';
        imminent = false;
      } else if (
        (candidate.queueStatus === 'CHECK_IN_OPEN' || candidate.eligibleForWaitingRoom) &&
        !candidate.checkedInAt
      ) {
        statusMsg =
          diffMinutes > 0
            ? `Starts in ${diffMinutes} minute${diffMinutes === 1 ? '' : 's'} — queue check-in is open.`
            : 'Window is active — check in to join the waiting queue.';
        imminent = true;
      } else if (diffMinutes > 15) {
        statusMsg = `Starts in ${diffMinutes} minutes · check-in opens 15 min prior`;
        imminent = false;
      } else if (diffMinutes > 1) {
        statusMsg = `Starts in ${diffMinutes} minutes`;
      } else if (diffMinutes > 0) {
        statusMsg = 'Starts in 1 minute';
        imminent = true;
      } else {
        statusMsg = 'Consultation window is active — ready to join.';
        imminent = true;
      }

      setTimeStatus(statusMsg);
      setIsImminent(imminent);
      setActiveAppointment(candidate);

      if (imminent && !chimePlayedRef.current.has(candidate.id)) {
        chimePlayedRef.current.add(candidate.id);
        playNotificationChime();
        triggerDesktopNotification(candidate, statusMsg);
      }
    } catch {
      // Silent retry on next interval
    }
  }, [currentUser, triggerDesktopNotification]);

  useEffect(() => {
    checkUpcomingAppointments();
    const interval = setInterval(checkUpcomingAppointments, 10000);
    const onFocus = () => checkUpcomingAppointments();
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [checkUpcomingAppointments]);

  const isConsultationRoom = location.pathname.startsWith('/consultation');
  if (isConsultationRoom || !activeAppointment || dismissedApptId === activeAppointment.id) {
    return null;
  }

  const partnerLabel = currentUser?.role === 'DOCTOR' ? 'Patient' : 'Doctor';
  const partnerName =
    currentUser?.role === 'DOCTOR'
      ? activeAppointment.patientName || 'Patient'
      : activeAppointment.doctorName
      ? activeAppointment.doctorName.startsWith('Dr.')
        ? activeAppointment.doctorName
        : `Dr. ${activeAppointment.doctorName}`
      : 'Doctor';

  return (
    <div
      role="region"
      aria-label="Upcoming consultation reminder"
      className={`${styles.banner} ${isImminent ? styles.bannerImminent : ''}`.trim()}
    >
      <div className={styles.inner}>
        <div className={styles.left}>
          <span className={styles.iconCircle} aria-hidden="true">
            {isImminent ? <Bell size={16} /> : <Clock size={16} />}
          </span>
          <div>
            <div className={styles.metaRow}>
              <span className={styles.typePill}>
                {activeAppointment.consultationType === 'VIDEO' ? 'Video visit' : 'In-person visit'}
              </span>
              <span className={styles.partner}>
                {partnerLabel}: <strong>{partnerName}</strong>
              </span>
            </div>
            <p className={styles.statusText}>{timeStatus}</p>
          </div>
        </div>

        <div className={styles.right}>
          {currentUser?.role === 'PATIENT' &&
            (activeAppointment.queueStatus === 'CHECK_IN_OPEN' || activeAppointment.eligibleForWaitingRoom) &&
            !activeAppointment.checkedInAt && (
              <button
                type="button"
                className={styles.checkInBtn}
                onClick={async () => {
                  requestNotificationPermission();
                  try {
                    await appointmentsApi.checkIn(activeAppointment.id);
                    await checkUpcomingAppointments();
                  } catch {
                    navigate('/appointments');
                  }
                }}
              >
                <Clock size={14} aria-hidden="true" />
                <span>Check In</span>
              </button>
            )}

          <button
            type="button"
            className={styles.joinBtn}
            onClick={() => {
              requestNotificationPermission();
              if (activeAppointment.consultationType === 'VIDEO') {
                navigate(`/consultation/${activeAppointment.id}`);
              } else {
                navigate('/appointments');
              }
            }}
          >
            {activeAppointment.consultationType === 'VIDEO' ? (
              <Video size={14} aria-hidden="true" />
            ) : (
              <Clock size={14} aria-hidden="true" />
            )}
            <span>
              {activeAppointment.consultationType === 'VIDEO' ? 'Join Video Call' : 'View Appointment'}
            </span>
            <ArrowRight size={13} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setDismissedApptId(activeAppointment.id)}
            aria-label="Dismiss reminder"
            className={styles.dismissBtn}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
};
