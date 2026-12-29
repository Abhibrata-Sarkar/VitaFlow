import React from 'react';
import { Check } from 'lucide-react';
import styles from './Stepper.module.css';

export interface StepItem {
  id: string;
  label: string;
}

export interface StepperProps {
  steps: StepItem[];
  currentIndex: number;
  className?: string;
}

export const Stepper: React.FC<StepperProps> = ({ steps, currentIndex, className = '' }) => (
  <ol className={`${styles.stepper} ${className}`.trim()} aria-label="Progress">
    {steps.map((step, idx) => {
      const done = idx < currentIndex;
      const active = idx === currentIndex;
      return (
        <li
          key={step.id}
          aria-current={active ? 'step' : undefined}
          className={styles.stepItem}
        >
          <span
            className={[
              styles.stepMarker,
              active ? styles.stepMarkerActive : '',
              done ? styles.stepMarkerDone : '',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            {done ? <Check size={12} strokeWidth={3} aria-hidden="true" /> : idx + 1}
          </span>
          <span className={`${styles.stepLabel} ${active || done ? styles.stepLabelActive : ''}`.trim()}>
            {step.label}
          </span>
          {idx < steps.length - 1 && (
            <span
              aria-hidden="true"
              className={`${styles.stepRule} ${done ? styles.stepRuleDone : ''}`.trim()}
            />
          )}
        </li>
      );
    })}
  </ol>
);
