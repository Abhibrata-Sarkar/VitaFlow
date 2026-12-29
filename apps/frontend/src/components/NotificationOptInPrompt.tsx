import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BellRing, X } from 'lucide-react';
import { useNotifications } from '../context/NotificationContext';
import type { User } from '../types';
import { Button } from '../ui';
import { CALM_SPRING } from '../motion/springs';
import styles from './NotificationOptInPrompt.module.css';

export const NotificationOptInPrompt: React.FC<{ currentUser: User | null }> = ({ currentUser }) => {
  const { permission, promptDismissed, requestBrowserPermission, dismissPrompt } = useNotifications();
  const shouldShow = Boolean(currentUser) && permission === 'default' && !promptDismissed;

  return (
    <AnimatePresence>
      {shouldShow && (
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 10 }}
          transition={CALM_SPRING}
          role="dialog"
          aria-label="Enable browser notifications"
          className={styles.prompt}
        >
          <span className={styles.iconBox} aria-hidden="true">
            <BellRing size={16} />
          </span>
          <div className={styles.body}>
            <div className={styles.title}>Enable desktop alerts?</div>
            <p className={styles.description}>
              Get notified when a doctor starts your video call or your pharmacy order dispatches.
            </p>
            <div className={styles.actions}>
              <Button size="sm" onClick={() => requestBrowserPermission()}>
                Enable alerts
              </Button>
              <Button size="sm" variant="secondary" onClick={dismissPrompt}>
                Not now
              </Button>
            </div>
          </div>
          <button
            type="button"
            onClick={dismissPrompt}
            aria-label="Dismiss notification prompt"
            className={styles.closeBtn}
          >
            <X size={15} aria-hidden="true" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
