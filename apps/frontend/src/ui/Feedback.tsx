import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, Loader2 } from 'lucide-react';
import styles from './Feedback.module.css';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  action,
  className = '',
}) => (
  <div className={`${styles.empty} ${className}`.trim()}>
    {icon && <div className={styles.emptyIcon}>{icon}</div>}
    <h3 className={styles.emptyTitle}>{title}</h3>
    {description && <p className={styles.emptyDescription}>{description}</p>}
    {action && <div className={styles.emptyAction}>{action}</div>}
  </div>
);

export type BannerTone = 'info' | 'success' | 'warning' | 'danger';

export interface BannerProps {
  tone?: BannerTone;
  title?: string;
  children: React.ReactNode;
  role?: 'status' | 'alert';
  action?: React.ReactNode;
  className?: string;
}

export const Banner: React.FC<BannerProps> = ({
  tone = 'info',
  title,
  children,
  role,
  action,
  className = '',
}) => {
  const toneClass =
    tone === 'success'
      ? styles.bannerSuccess
      : tone === 'warning'
      ? styles.bannerWarning
      : tone === 'danger'
      ? styles.bannerDanger
      : styles.bannerInfo;

  const icon =
    tone === 'success' ? (
      <CheckCircle2 size={16} aria-hidden="true" />
    ) : tone === 'warning' ? (
      <AlertTriangle size={16} aria-hidden="true" />
    ) : tone === 'danger' ? (
      <AlertCircle size={16} aria-hidden="true" />
    ) : (
      <Info size={16} aria-hidden="true" />
    );

  return (
    <div
      role={role ?? (tone === 'danger' ? 'alert' : 'status')}
      className={`${styles.banner} ${toneClass} ${className}`.trim()}
    >
      <span className={styles.bannerIcon}>{icon}</span>
      <div className={styles.bannerBody}>
        {title && <div className={styles.bannerTitle}>{title}</div>}
        <div>{children}</div>
      </div>
      {action}
    </div>
  );
};

export interface SkeletonProps {
  width?: number | string;
  height?: number | string;
  radius?: number | string;
  className?: string;
}

export const Skeleton: React.FC<SkeletonProps> = ({
  width = '100%',
  height = 16,
  radius,
  className = '',
}) => (
  <div
    aria-hidden="true"
    className={`${styles.skeleton} ${className}`.trim()}
    style={{ width, height, borderRadius: radius }}
  />
);

export interface AvatarProps {
  src?: string;
  name?: string;
  size?: number;
  className?: string;
}

function initialsOf(name?: string): string {
  if (!name) return 'U';
  const cleaned = name.replace(/^Dr\.?\s+/i, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export const Avatar: React.FC<AvatarProps> = ({ src, name, size = 36, className = '' }) => (
  <span
    className={`${styles.avatar} ${className}`.trim()}
    style={{ width: size, height: size, fontSize: Math.max(11, Math.round(size * 0.36)) }}
    aria-hidden={src ? undefined : 'true'}
  >
    {src ? <img src={src} alt={name || 'Avatar'} className={styles.avatarImg} /> : initialsOf(name)}
  </span>
);

export interface SpinnerProps {
  size?: number;
  label?: string;
  className?: string;
}

export const Spinner: React.FC<SpinnerProps> = ({ size = 18, label, className = '' }) => (
  <span role="status" className={`${styles.spinnerWrap} ${className}`.trim()}>
    <Loader2 size={size} className={`animate-spin ${styles.spinnerIcon}`} aria-hidden="true" />
    {label && <span>{label}</span>}
  </span>
);
