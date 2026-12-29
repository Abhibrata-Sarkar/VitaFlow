import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Copy,
  FileText,
  Pill,
  Printer,
  ShieldCheck,
  Stethoscope,
  X,
} from 'lucide-react';
import { consultationsApi } from '../services/api';
import type { Appointment, ConsultationSession } from '../types';
import { ExpandPanel, ModalShell } from '../motion/primitives';
import { Button, Spinner } from '../ui';
import styles from './MeetingSummaryModal.module.css';

interface MeetingSummaryModalProps {
  appointment: Appointment;
  onClose: () => void;
}

export const MeetingSummaryModal: React.FC<MeetingSummaryModalProps> = ({
  appointment,
  onClose,
}) => {
  const [session, setSession] = useState<ConsultationSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);

  const rawDoctorName = appointment.doctorName || session?.doctorName || 'Doctor';
  const doctorLabel = /^Dr\.?\s+/i.test(rawDoctorName) ? rawDoctorName : `Dr. ${rawDoctorName}`;

  useEffect(() => {
    let isMounted = true;
    consultationsApi
      .getSession(appointment.id)
      .then((data) => {
        if (isMounted) setSession(data);
      })
      .catch((err) => {
        console.warn('Could not fetch consultation session, using appointment fallback:', err);
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [appointment.id]);

  const rawObservations = session?.summaryObservations;
  const legacySeparator = '\n\nClinical Observations & Telemetry: ';
  const hasLegacySplit = Boolean(rawObservations && rawObservations.includes(legacySeparator));

  const chiefComplaint =
    session?.summaryChiefComplaint || appointment.chiefComplaint || 'Routine medical follow-up';
  const communicationSummary =
    session?.summaryCommunication ||
    (hasLegacySplit && rawObservations ? rawObservations.split(legacySeparator)[0] : undefined);
  const observations =
    (hasLegacySplit && rawObservations ? rawObservations.split(legacySeparator)[1] : rawObservations) ||
    'No additional clinical observations recorded.';
  const advice = session?.summaryDoctorAdvice || 'Follow guidance discussed with your clinician.';
  const actions =
    session?.summaryPrescribedActions || 'Review digital prescription in the portal if issued.';
  const followUp =
    session?.summaryFollowUp ||
    'Schedule follow-up review if symptoms persist; seek emergency care for warning signs.';

  const handleCopySummary = () => {
    const commBlock = communicationSummary ? `\nCall Summary:\n${communicationSummary}\n` : '';
    const text = `
VitaFlow Telehealth - Consultation Meeting Summary
---------------------------------------------------
Date: ${appointment.slotAt ? new Date(appointment.slotAt).toLocaleString() : 'N/A'}
Doctor: ${appointment.doctorName || session?.doctorName || 'Doctor'} (${appointment.doctorSpecialty || 'General'})
Patient: ${appointment.patientName || session?.patientName || 'Patient'}
Appointment ID: ${appointment.id}
${commBlock}
1. Chief Complaint:
${chiefComplaint}

2. Clinical Observations:
${observations}

3. Doctor Advice:
${advice}

4. Prescribed Actions:
${actions}

5. Follow-Up Plan:
${followUp}
---------------------------------------------------
Verified Telehealth Medical Summary
    `.trim();

    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <ModalShell
      open={true}
      onClose={onClose}
      maxWidth={720}
      zIndex={1000}
      ariaLabel="Consultation Clinical Summary"
    >
      <div className={styles.header}>
        <div>
          <div className={styles.badgesRow}>
            <span className={styles.headerPill}>
              <ClipboardCheck size={12} aria-hidden="true" />
              AI-Synthesized Meeting Summary
            </span>
            <span className={`${styles.headerPill} ${styles.headerPillVerified}`}>
              <ShieldCheck size={12} aria-hidden="true" />
              Clinician Verified
            </span>
          </div>

          <h2 className={styles.title}>Consultation Clinical Summary</h2>
          <div className={styles.metaRow}>
            <span className={styles.metaItem}>
              <Stethoscope size={13} aria-hidden="true" />
              {doctorLabel}
              {appointment.doctorSpecialty && ` (${appointment.doctorSpecialty})`}
            </span>
            <span className={styles.metaItem}>
              <Calendar size={13} aria-hidden="true" />
              {appointment.slotAt
                ? new Date(appointment.slotAt).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : 'Completed'}
            </span>
          </div>
        </div>

        <button type="button" onClick={onClose} aria-label="Close summary" className={styles.closeBtn}>
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      <div className={styles.body}>
        {loading ? (
          <div className={styles.centerLoad}>
            <Spinner label="Retrieving structured consultation summary…" />
          </div>
        ) : (
          <div className={styles.stack}>
            {communicationSummary && (
              <div className={`${styles.sectionCard} ${styles.sectionAccent}`}>
                <div className={styles.sectionTitle}>
                  <ClipboardCheck size={15} className={styles.sectionIconAccent} aria-hidden="true" />
                  <span>Optimal Consultation Summary</span>
                </div>
                <p className={styles.sectionBody}>{communicationSummary}</p>
              </div>
            )}

            <div className={styles.sectionCard}>
              <div className={styles.sectionTitle}>
                <FileText size={15} className={styles.sectionIconAccent} aria-hidden="true" />
                <span>Chief Complaint &amp; Symptoms</span>
              </div>
              <p className={styles.sectionBody}>{chiefComplaint}</p>
            </div>

            <div className={`${styles.sectionCard} ${styles.sectionSurface}`}>
              <div className={styles.sectionTitle}>
                <Stethoscope size={15} className={styles.sectionIconAccent} aria-hidden="true" />
                <span>Clinical Observations &amp; Assessment</span>
              </div>
              <p className={styles.sectionBody}>{observations}</p>
            </div>

            <div className={`${styles.sectionCard} ${styles.sectionAccent}`}>
              <div className={styles.sectionTitle}>
                <Check size={15} className={styles.sectionIconAccent} aria-hidden="true" />
                <span>Doctor&apos;s Advice &amp; Treatment Instructions</span>
              </div>
              <p className={styles.sectionBody}>{advice}</p>
            </div>

            <div className={`${styles.sectionCard} ${styles.sectionAmber}`}>
              <div className={styles.sectionTitle}>
                <Pill size={15} className={styles.sectionIconAmber} aria-hidden="true" />
                <span>Prescribed Actions &amp; Medications</span>
              </div>
              <p className={styles.sectionBody}>{actions}</p>
            </div>

            <div className={`${styles.sectionCard} ${styles.sectionHigh}`}>
              <div className={styles.sectionTitle}>
                <AlertTriangle size={15} className={styles.sectionIconHigh} aria-hidden="true" />
                <span>Follow-Up Care &amp; Red-Flag Warnings</span>
              </div>
              <p className={styles.sectionBody}>{followUp}</p>
            </div>

            {session?.transcript && session.transcript.trim() && (
              <div className={styles.transcriptBox}>
                <button
                  type="button"
                  aria-expanded={showTranscript}
                  onClick={() => setShowTranscript((prev) => !prev)}
                  className={styles.transcriptToggle}
                >
                  <span className={styles.transcriptToggleLeft}>
                    <FileText size={15} className={styles.sectionIconAccent} aria-hidden="true" />
                    Captured Dialogue Transcript
                  </span>
                  {showTranscript ? (
                    <ChevronUp size={16} aria-hidden="true" />
                  ) : (
                    <ChevronDown size={16} aria-hidden="true" />
                  )}
                </button>
                <ExpandPanel open={showTranscript}>
                  <pre className={styles.transcriptPre}>{session.transcript}</pre>
                </ExpandPanel>
              </div>
            )}
          </div>
        )}
      </div>

      <div className={styles.footer}>
        <div className={styles.footerLeft}>
          <Button variant="secondary" size="sm" onClick={handleCopySummary}>
            {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
            <span>{copied ? 'Summary Copied!' : 'Copy Summary'}</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={() => window.print()}>
            <Printer size={14} aria-hidden="true" />
            <span>Print / Save PDF</span>
          </Button>
        </div>

        <Button variant="primary" size="sm" onClick={onClose}>
          Close Summary
        </Button>
      </div>
    </ModalShell>
  );
};
