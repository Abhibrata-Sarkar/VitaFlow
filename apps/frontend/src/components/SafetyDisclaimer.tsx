import React from 'react';
import { Database, EyeOff, FileCheck2, Lock, ShieldCheck } from 'lucide-react';
import { EditorialPage, StaggerItem, StaggerList } from '../motion/primitives';
import { Card } from '../ui';
import styles from './SafetyDisclaimer.module.css';

const PRINCIPLES = [
  {
    code: 'DR-15',
    title: '1. AI Output is Strictly Advisory (DR-15)',
    body: 'AI urgency scores and history summaries are stored in dedicated database columns completely separate from clinician-confirmed medical data. AI outputs are advisory only and never represent a formal clinical diagnosis.',
    icon: Database,
    toneClass: '',
  },
  {
    code: 'DR-16',
    title: '2. Mandatory Doctor Overrides Tracking (DR-16)',
    body: "Attending physicians possess absolute authority to adjudicate urgency categories. When a doctor modifies an AI classification, the original score is preserved untouched and the doctor's override reason is recorded for clinical auditing.",
    icon: FileCheck2,
    toneClass: styles.iconAmber,
  },
  {
    code: 'DR-11',
    title: '3. Immutable Audit Trails on All Mutations (DR-11)',
    body: 'Every triage intake, clinical confirmation, status update, and AI transaction writes an append-only, tamper-resistant audit row linked to user identities and timestamps.',
    icon: Lock,
    toneClass: styles.iconSage,
  },
  {
    code: 'DR-09',
    title: '4. Patient Consent & Telehealth Recording Safeguards (DR-09)',
    body: 'Video telehealth sessions and speech-to-text transcriptions require explicit, affirmative dual consent from both clinician and patient before recording or processing.',
    icon: EyeOff,
    toneClass: styles.iconInk,
  },
] as const;

export const SafetyDisclaimer: React.FC = () => {
  return (
    <EditorialPage className={styles.wrapper}>
      <header className={styles.header}>
        <span className={styles.kickerBadge}>
          <ShieldCheck size={13} aria-hidden="true" />
          Compliance &amp; Safety Gates
        </span>
        <h1 className={styles.title}>Clinical Safety Principles &amp; Audit Framework</h1>
        <p className={styles.subtitle}>
          VitaFlow incorporates strict architectural boundaries to ensure artificial intelligence
          assists clinicians rather than making autonomous diagnoses.
        </p>
      </header>

      <StaggerList className={styles.grid}>
        {PRINCIPLES.map((item) => {
          const Icon = item.icon;
          return (
            <StaggerItem key={item.code}>
              <Card className={styles.card}>
                <div className={styles.cardTop}>
                  <span className={`${styles.iconBox} ${item.toneClass}`.trim()}>
                    <Icon size={19} aria-hidden="true" />
                  </span>
                  <span className={styles.codeTag}>{item.code}</span>
                </div>
                <h2 className={styles.cardTitle}>{item.title}</h2>
                <p className={styles.cardBody}>{item.body}</p>
              </Card>
            </StaggerItem>
          );
        })}
      </StaggerList>
    </EditorialPage>
  );
};
