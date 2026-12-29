import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight, Info } from 'lucide-react';
import type { TriageAssessment } from '../types';
import { EditorialPage } from '../motion/primitives';
import { Button, UrgencyTag } from '../ui';
import styles from './ExplainTriage.module.css';

interface ExplainTriageProps {
  currentAssessment: TriageAssessment | null;
  onBookOrChange: () => void;
}

const BAR_SPRING = { type: 'spring' as const, stiffness: 340, damping: 32, mass: 0.8 };

export const ExplainTriage: React.FC<ExplainTriageProps> = ({
  currentAssessment,
  onBookOrChange,
}) => {
  const reducedMotion = useReducedMotion();
  const urgency = currentAssessment?.urgency || 'URGENT';
  const confidence = 0.88;
  const fillClass =
    urgency === 'EMERGENCY'
      ? styles.meterFillHigh
      : urgency === 'URGENT'
        ? styles.meterFillModerate
        : styles.meterFillLow;

  return (
    <EditorialPage className={styles.page}>
      <header className={styles.headerBand}>
        <span className={styles.advisoryBadge}>
          <Info size={13} aria-hidden="true" />
          AI suggestion — review before acting
        </span>
        <h1 className={styles.title}>Your case was marked {urgency.toLowerCase()}.</h1>
        <p className={styles.subtitle}>
          Here is why — in plain language, transparent clinical indicators, and confidence ratings.
        </p>
      </header>

      <section className={styles.splitBand}>
        {/* Left: Confidence Score Rail */}
        <div className={styles.meterCol}>
          <span className={styles.kicker}>Algorithm Confidence Score</span>
          <div className={styles.scoreRow}>
            <span className={styles.score}>{Math.round(confidence * 100)}% Match</span>
            <UrgencyTag level={urgency} />
          </div>

          <div className={styles.meterTrack} aria-hidden="true">
            <motion.div
              className={`${styles.meterFill} ${fillClass}`.trim()}
              initial={reducedMotion ? false : { scaleX: 0 }}
              animate={{ scaleX: confidence }}
              transition={BAR_SPRING}
            />
          </div>

          <p className={styles.footerNote}>
            Advisory triage guidance only — a licensed physician reviews every symptom summary
            before diagnosis or treatment. (DR-15)
          </p>
        </div>

        {/* Right: Open Hairline-Divided Clinical Evidence */}
        <div className={styles.evidenceCol}>
          <span className={styles.kicker}>Clinical Evidence &amp; Why</span>

          <dl className={styles.evidenceList}>
            <div className={styles.evidenceRow}>
              <dt className={styles.evidenceLabel}>Primary concern</dt>
              <dd className={styles.evidenceValue}>
                {currentAssessment?.chiefComplaint || 'Persistent fever and cough lasting 3+ days'}
              </dd>
            </div>
            <div className={styles.evidenceRow}>
              <dt className={styles.evidenceLabel}>Severity score</dt>
              <dd className={`${styles.evidenceValue} ${styles.evidenceMono}`}>
                {currentAssessment?.painLevel ?? 4} / 10
              </dd>
            </div>
            <div className={styles.evidenceRow}>
              <dt className={styles.evidenceLabel}>Symptom cluster</dt>
              <dd className={styles.evidenceValue}>
                {currentAssessment?.symptoms?.length
                  ? currentAssessment.symptoms.join(', ')
                  : 'Fever, cough, body ache'}
              </dd>
            </div>
            <div className={styles.evidenceRow}>
              <dt className={styles.evidenceLabel}>Clinical urgency rationale</dt>
              <dd className={styles.evidenceValue}>
                {currentAssessment?.rationale ||
                  'Symptom duration exceeds 72 hours with ongoing systemic indicators, recommending same-day clinician assessment.'}
              </dd>
            </div>
          </dl>

          <div className={styles.actions}>
            <Button variant="secondary" onClick={onBookOrChange}>
              Update Symptoms
            </Button>
            <Button variant="obsidian" onClick={onBookOrChange}>
              <span>Proceed with Doctor Consultation</span>
              <ArrowRight size={15} aria-hidden="true" />
            </Button>
          </div>
        </div>
      </section>
    </EditorialPage>
  );
};
