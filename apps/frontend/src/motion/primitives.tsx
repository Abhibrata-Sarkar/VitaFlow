import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, type HTMLMotionProps } from 'motion/react';
import {
  CALM_SPRING,
  DRAWER_SPRING,
  FADE_FAST,
  PANEL_TRANSITION,
  PILL_SPRING,
  editorialPageVariants,
  modalSurfaceVariants,
  staggerItemVariants,
  staggerListVariants,
} from './springs';
import styles from './primitives.module.css';

interface EditorialPageProps extends HTMLMotionProps<'div'> {
  children: React.ReactNode;
}

export const EditorialPage: React.FC<EditorialPageProps> = ({
  children,
  className = '',
  ...props
}) => (
  <motion.div
    variants={editorialPageVariants}
    initial="initial"
    animate="animate"
    exit="exit"
    className={`${styles.page} ${className}`.trim()}
    {...props}
  >
    {children}
  </motion.div>
);

export const StaggerList: React.FC<HTMLMotionProps<'div'>> = ({
  children,
  className = '',
  ...props
}) => (
  <motion.div
    variants={staggerListVariants}
    initial="initial"
    animate="animate"
    className={className}
    {...props}
  >
    {children}
  </motion.div>
);

export const StaggerItem: React.FC<HTMLMotionProps<'div'>> = ({
  children,
  className = '',
  ...props
}) => (
  <motion.div variants={staggerItemVariants} className={className} {...props}>
    {children}
  </motion.div>
);

interface SurfaceCardProps extends HTMLMotionProps<'div'> {
  interactive?: boolean;
  children: React.ReactNode;
}

export const SurfaceCard: React.FC<SurfaceCardProps> = ({
  interactive = false,
  children,
  className = '',
  ...props
}) => (
  <motion.div
    className={className}
    whileHover={interactive ? { y: -2 } : undefined}
    whileTap={interactive ? { scale: 0.99 } : undefined}
    transition={CALM_SPRING}
    {...props}
  >
    {children}
  </motion.div>
);

export interface SlidingTabOption<T extends string = string> {
  id: T;
  label: React.ReactNode;
  count?: number;
  disabled?: boolean;
}

interface SlidingTabsProps<T extends string = string> {
  items: SlidingTabOption<T>[];
  activeId: T;
  onChange: (id: T) => void;
  layoutId: string;
  tone?: 'surface' | 'solid';
  compact?: boolean;
  ariaLabel?: string;
  className?: string;
}

export function SlidingTabs<T extends string = string>({
  items,
  activeId,
  onChange,
  layoutId,
  tone = 'surface',
  compact = false,
  ariaLabel,
  className = '',
}: SlidingTabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`${styles.tabsTrack} ${compact ? styles.tabsTrackCompact : ''} ${className}`.trim()}
    >
      {items.map((item) => {
        const isActive = item.id === activeId;
        const activeTextClass =
          tone === 'solid' ? styles.tabItemActiveSolid : styles.tabItemActive;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            disabled={item.disabled}
            onClick={() => onChange(item.id)}
            className={`${styles.tabItem} ${isActive ? activeTextClass : ''}`.trim()}
          >
            {isActive && (
              <motion.span
                layoutId={layoutId}
                transition={PILL_SPRING}
                aria-hidden="true"
                className={`${styles.tabPill} ${tone === 'solid' ? styles.tabPillSolid : ''}`.trim()}
              />
            )}
            <span>{item.label}</span>
            {typeof item.count === 'number' && (
              <span className={styles.tabCount}>{item.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

interface ExpandPanelProps {
  open: boolean;
  children: React.ReactNode;
  className?: string;
}

export const ExpandPanel: React.FC<ExpandPanelProps> = ({ open, children, className = '' }) => (
  <AnimatePresence initial={false}>
    {open && (
      <motion.div
        key="expand-panel"
        initial={{ height: 0, opacity: 0 }}
        animate={{ height: 'auto', opacity: 1 }}
        exit={{ height: 0, opacity: 0 }}
        transition={PANEL_TRANSITION}
        className={`${styles.expandWrap} ${className}`.trim()}
      >
        {children}
      </motion.div>
    )}
  </AnimatePresence>
);

interface AiStatusPillProps {
  label: string;
  active?: boolean;
  className?: string;
}

/**
 * Calm breathing status pill for AI triage, analysis, and streaming states.
 * Replaces generic spinning loaders and neon/sparkle clichés.
 */
export const AiStatusPill: React.FC<AiStatusPillProps> = ({
  label,
  active = true,
  className = '',
}) => (
  <span role="status" aria-live="polite" className={`${styles.aiPill} ${className}`.trim()}>
    {active && <span aria-hidden="true" className={styles.aiPillShimmer} />}
    <span
      aria-hidden="true"
      className={`${styles.aiPulseDot} ${active ? styles.aiPulseDotActive : ''}`.trim()}
    />
    <span className={styles.aiPillLabel}>{label}</span>
  </span>
);

interface ModalShellProps {
  open: boolean;
  onClose: () => void;
  maxWidth?: number;
  zIndex?: number;
  role?: 'dialog' | 'alertdialog';
  ariaLabel?: string;
  ariaLabelledBy?: string;
  children: React.ReactNode;
  className?: string;
}

export const ModalShell: React.FC<ModalShellProps> = ({
  open,
  onClose,
  maxWidth = 560,
  zIndex = 100,
  role = 'dialog',
  ariaLabel,
  ariaLabelledBy,
  children,
  className = '',
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const overlay = (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="modal-backdrop"
            className={styles.overlayBackdrop}
            style={{ zIndex }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={FADE_FAST}
            onClick={onClose}
            aria-hidden="true"
          />
          <div className={styles.modalCenter} style={{ zIndex: zIndex + 1 }}>
            <motion.div
              key="modal-card"
              role={role}
              aria-modal="true"
              aria-label={ariaLabel}
              aria-labelledby={ariaLabelledBy}
              variants={modalSurfaceVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              style={{ maxWidth }}
              className={`${styles.modalCard} ${className}`.trim()}
              onClick={(e) => e.stopPropagation()}
            >
              {children}
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  );

  return typeof document !== 'undefined' ? createPortal(overlay, document.body) : overlay;
};

interface DrawerShellProps {
  open: boolean;
  onClose: () => void;
  side?: 'left' | 'right';
  width?: number;
  zIndex?: number;
  ariaLabel: string;
  children: React.ReactNode;
  className?: string;
}

export const DrawerShell: React.FC<DrawerShellProps> = ({
  open,
  onClose,
  side = 'right',
  width = 420,
  zIndex = 80,
  ariaLabel,
  children,
  className = '',
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const offset = side === 'right' ? width : -width;

  const drawer = (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="drawer-backdrop"
            className={styles.overlayBackdrop}
            style={{ zIndex }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={FADE_FAST}
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.aside
            key="drawer-panel"
            aria-label={ariaLabel}
            initial={{ x: offset, opacity: 0.92 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: offset, opacity: 0.92 }}
            transition={DRAWER_SPRING}
            style={{ zIndex: zIndex + 1, maxWidth: width }}
            className={`${styles.drawerPanel} ${side === 'right' ? styles.drawerRight : styles.drawerLeft} ${className}`.trim()}
          >
            {children}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );

  return typeof document !== 'undefined' ? createPortal(drawer, document.body) : drawer;
};
