import React from 'react';
import { AlertCircle, CheckCircle2, Clock } from 'lucide-react';
import type { UrgencyLevel } from '../types';
import styles from './Badge.module.css';

export type BadgeTone =
  | 'neutral'
  | 'accent'
  | 'low'
  | 'moderate'
  | 'high'
  | 'online'
  | 'obsidian'
  | 'ice'
  | 'mint';

export interface BadgeProps {
  tone?: BadgeTone;
  mono?: boolean;
  dot?: boolean;
  icon?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  tone = 'neutral',
  mono = false,
  dot = false,
  icon,
  children,
  className = '',
}) => (
  <span
    className={[styles.badge, styles[tone], mono ? styles.mono : '', className]
      .filter(Boolean)
      .join(' ')}
  >
    {dot && <span className={styles.dot} aria-hidden="true" />}
    {icon}
    <span>{children}</span>
  </span>
);

export interface UrgencyTagProps {
  level: UrgencyLevel | string;
  compact?: boolean;
  mono?: boolean;
  className?: string;
}

/**
 * Semantic triage urgency indicator.
 * Always pairs color with explicit icon + text label (never color alone).
 */
export const UrgencyTag: React.FC<UrgencyTagProps> = ({
  level,
  compact = false,
  mono = true,
  className = '',
}) => {
  const normalized = (level || 'ROUTINE').toUpperCase();
  if (normalized === 'EMERGENCY' || normalized === 'EMG' || normalized === 'HIGH') {
    return (
      <Badge
        tone="high"
        mono={mono}
        icon={<AlertCircle size={13} aria-hidden="true" />}
        className={className}
      >
        {compact ? 'Urgent Care' : 'Emergency'}
      </Badge>
    );
  }
  if (normalized === 'URGENT' || normalized === 'URG' || normalized === 'MODERATE') {
    return (
      <Badge
        tone="moderate"
        mono={mono}
        icon={<Clock size={13} aria-hidden="true" />}
        className={className}
      >
        {compact ? 'Same-Day' : 'Urgent'}
      </Badge>
    );
  }
  return (
    <Badge
      tone="low"
      mono={mono}
      icon={<CheckCircle2 size={13} aria-hidden="true" />}
      className={className}
    >
      Routine
    </Badge>
  );
};
