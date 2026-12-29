import React from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Info } from 'lucide-react';
import type { TriageAssessment } from '../types';
import { EditorialPage } from '../motion/primitives';
import { CALM_SPRING } from '../motion/springs';
import { Button, Card, UrgencyTag } from '../ui';
import styles from './ExplainTriage.module.css';

interface ExplainTriageProps {
  currentAssessment: TriageAssessment | null;
  onBookOrChange: () => void;
}

export const ExplainTriage: React.FC<ExplainTriageProps> = ({
  currentAssessment,
  onBookOrChange,
}) => {
  const urgency = currentAssessment?.urgency || 'URGENT';
  const confidence = 0.88;
  const fillClass =
    urgency === 'EMERGENCY'
      ? styles.meterFillHigh
      : urgency === 'URGENT'
        ? styles.meterFillModerate
        : styles.meterFillLow;

  return (
    <EditorialPage className={styles.wrapper}>
      <header className={styles.header}>
        <span className={styles.advisoryBadge}>
          <Info size={14} aria-hidden="true" />
          AI suggestion — review before acting
        </span>
        <h1 className={styles.title}>Your case was marked {urgency.toLowerCase()}.</h1>
        <p className={styles.subtitle}>
          Here is why — in plain language, transparent clinical indicators, and confidence ratings.
        </p>
      </header>

      <Card className={styles.card}>
        <div className={styles.meterBlock}>
          <div className={styles.meterHeader}>
            <span className={styles.kicker}>Algorithm Confidence Score</span>
            <span className={styles.score}>{Math.round(confidence * 100)}% Match</span>
          </div>
          <div className={styles.meterTrack} aria-hidden="true">
            <motion.div
              className={`${styles.meterFill} ${fillClass}`}
              initial={{ width: 0 }}
              animate={{ width: `${confidence * 100}%` }}
              transition={{ ...CALM_SPRING, duration: 0.7 }}
            />
          </div>
        </div>

        <div className={styles.evidenceBlock}>
          <div className={styles.meterHeader}>
            <span className={styles.kicker}>Clinical Evidence &amp; Why</span>
            <UrgencyTag level={urgency} />
          </div>

          <div className={styles.evidenceGrid}>
            <div className={styles.evidenceItem}>
              <span className={styles.evidenceLabel}>Primary concern</span>
              <p className={styles.evidenceValue}>
                {currentAssessment?.chiefComplaint || 'Persistent fever and cough lasting 3+ days'}
              </p>
            </div>
            <div className={styles.evidenceItem}>
              <span className={styles.evidenceLabel}>Severity score</span>
              <p className={`${styles.evidenceValue} ${styles.evidenceMono}`}>
                {currentAssessment?.painLevel ?? 4} / 10
              </p>
            </div>
            <div className={`${styles.evidenceItem} ${styles.evidenceItemWide}`}>
              <span className={styles.evidenceLabel}>Symptom cluster</span>
              <p className={styles.evidenceValue}>
                {currentAssessment?.symptoms?.length
                  ? currentAssessment.symptoms.join(', ')
                  : 'Fever, cough, body ache'}
              </p>
            </div>
            <div className={`${styles.evidenceItem} ${styles.evidenceItemWide}`}>
              <span className={styles.evidenceLabel}>Clinical urgency rationale</span>
              <p className={styles.evidenceValue}>
                {currentAssessment?.rationale ||
                  'Symptom duration exceeds 72 hours with ongoing systemic indicators, recommending same-day clinician assessment.'}
              </p>
            </div>
          </div>

          <p className={styles.footerNote}>
            Advisory triage guidance only — a licensed physician reviews every symptom summary
            before diagnosis or treatment. (DR-15)
          </p>
        </div>

        <div className={styles.actions}>
          <Button variant="secondary" onClick={onBookOrChange}>
            Update Symptoms
          </Button>
          <Button variant="primary" onClick={onBookOrChange}>
            Proceed with Doctor Consultation <ArrowRight size={15} aria-hidden="true" />
          </Button>
        </div>
      </Card>
    </EditorialPage>
  );
};
