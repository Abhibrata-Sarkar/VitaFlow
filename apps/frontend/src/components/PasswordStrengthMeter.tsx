import React from 'react';
import { Check, Circle } from 'lucide-react';
import { getPasswordStrength, type PasswordStrengthLevel } from '../utils/passwordValidator';
import styles from './PasswordStrengthMeter.module.css';

interface PasswordStrengthMeterProps {
  password: string;
}

const LEVEL_LABEL_CLASS: Record<PasswordStrengthLevel, string> = {
  empty: styles.labelEmpty,
  weak: styles.labelWeak,
  fair: styles.labelFair,
  good: styles.labelGood,
  strong: styles.labelStrong,
};

const LEVEL_FILL_CLASS: Record<PasswordStrengthLevel, string> = {
  empty: styles.fillEmpty,
  weak: styles.fillWeak,
  fair: styles.fillFair,
  good: styles.fillGood,
  strong: styles.fillStrong,
};

export const PasswordStrengthMeter: React.FC<PasswordStrengthMeterProps> = ({ password }) => {
  const { score, maxScore, level, label, requirements } = getPasswordStrength(password);
  const progressPct = password.length === 0 ? 0 : Math.round((score / maxScore) * 100);

  return (
    <div className={styles.meter} aria-live="polite">
      <div className={styles.header}>
        <span className={styles.title}>Password strength</span>
        <span className={LEVEL_LABEL_CLASS[level]}>{label || 'Required'}</span>
      </div>

      <div className={styles.track}>
        <div
          className={`${styles.fill} ${LEVEL_FILL_CLASS[level]}`}
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <div className={styles.list}>
        {requirements.map((req) => {
          const isUnmetTyped = password.length > 0 && !req.met;
          const pillClass = [
            styles.pill,
            req.met ? styles.pillMet : isUnmetTyped ? styles.pillUnmet : '',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <span key={req.id} className={pillClass}>
              {req.met ? (
                <Check size={11} strokeWidth={2.5} aria-hidden="true" />
              ) : (
                <Circle size={9} strokeWidth={2} aria-hidden="true" />
              )}
              <span>{req.label}</span>
            </span>
          );
        })}
      </div>
    </div>
  );
};
