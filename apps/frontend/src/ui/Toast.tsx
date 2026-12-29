import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { CALM_SPRING } from '../motion/springs';
import styles from './Toast.module.css';

export interface ToastProps {
  open: boolean;
  title: string;
  message: string;
  onClick: () => void;
  onDismiss: () => void;
}

export const Toast: React.FC<ToastProps> = ({ open, title, message, onClick, onDismiss }) => (
  <AnimatePresence>
    {open && (
      <motion.div
        role="status"
        initial={{ opacity: 0, y: 14, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 10, scale: 0.98 }}
        transition={CALM_SPRING}
        className={styles.toast}
      >
        <button type="button" onClick={onClick} className={styles.content}>
          <div className={styles.title}>{title}</div>
          <div className={styles.message}>{message}</div>
        </button>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className={styles.closeBtn}
        >
          <X size={16} aria-hidden="true" />
        </button>
      </motion.div>
    )}
  </AnimatePresence>
);
