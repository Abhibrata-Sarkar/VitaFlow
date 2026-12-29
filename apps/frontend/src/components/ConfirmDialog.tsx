import React from 'react';
import { AlertCircle, AlertTriangle, X } from 'lucide-react';
import { ModalShell } from '../motion/primitives';
import { Button } from '../ui';
import styles from './ConfirmDialog.module.css';

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  loading = false,
  onConfirm,
  onCancel,
}) => {
  const isDanger = tone === 'danger';

  return (
    <ModalShell
      open={open}
      onClose={() => {
        if (!loading) onCancel();
      }}
      maxWidth={440}
      zIndex={1300}
      role="alertdialog"
      ariaLabelledBy="confirm-dialog-title"
    >
      <div className={styles.body}>
        <div className={styles.lead}>
          <span className={`${styles.iconBox} ${isDanger ? '' : styles.iconPrimary}`.trim()}>
            {isDanger ? (
              <AlertTriangle size={19} aria-hidden="true" />
            ) : (
              <AlertCircle size={19} aria-hidden="true" />
            )}
          </span>

          <div className={styles.content}>
            <div className={styles.titleRow}>
              <h3 id="confirm-dialog-title" className={styles.title}>
                {title}
              </h3>
              <button
                type="button"
                onClick={onCancel}
                disabled={loading}
                aria-label="Close confirmation dialog"
                className={styles.closeBtn}
              >
                <X size={17} aria-hidden="true" />
              </button>
            </div>
            <div className={styles.message}>{message}</div>
          </div>
        </div>

        <div className={styles.actions}>
          <Button variant="secondary" onClick={onCancel} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button
            variant={isDanger ? 'danger' : 'primary'}
            loading={loading}
            onClick={() => void onConfirm()}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </ModalShell>
  );
};
