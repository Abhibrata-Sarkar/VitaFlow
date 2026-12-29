import React from 'react';
import {
  AlertTriangle,
  Clock,
  Database,
  Layers,
  Mail,
  Phone,
  RefreshCw,
  ShieldCheck,
  X,
  Zap,
} from 'lucide-react';
import type { NotificationAuditLog } from '../services/api';
import { ModalShell } from '../motion/primitives';
import { Badge, Button, type BadgeTone } from '../ui';
import styles from './PipelineAuditModal.module.css';

interface PipelineAuditModalProps {
  isOpen: boolean;
  onClose: () => void;
  orderId: string;
  auditLogs: NotificationAuditLog[];
  loading: boolean;
  onRefresh: () => void;
}

function channelIcon(channel: string) {
  switch (channel) {
    case 'KAFKA':
      return <Zap size={14} aria-hidden="true" />;
    case 'EMAIL':
      return <Mail size={14} aria-hidden="true" />;
    case 'WHATSAPP':
    case 'SMS':
      return <Phone size={14} aria-hidden="true" />;
    case 'DLQ':
      return <AlertTriangle size={14} aria-hidden="true" />;
    default:
      return <Layers size={14} aria-hidden="true" />;
  }
}

function statusMeta(status: string): { tone: BadgeTone; label: string } {
  switch (status) {
    case 'QUEUED':
      return { tone: 'accent', label: 'Queued in Kafka' };
    case 'DISPATCHED':
      return { tone: 'accent', label: 'Dispatched' };
    case 'DELIVERED':
      return { tone: 'low', label: 'Delivered' };
    case 'DLQ_ROUTED':
      return { tone: 'high', label: 'Quarantined to DLQ' };
    case 'FAILED':
      return { tone: 'high', label: 'Failed' };
    default:
      return { tone: 'neutral', label: status };
  }
}

export const PipelineAuditModal: React.FC<PipelineAuditModalProps> = ({
  isOpen,
  onClose,
  orderId,
  auditLogs,
  loading,
  onRefresh,
}) => (
  <ModalShell
    open={isOpen}
    onClose={onClose}
    maxWidth={740}
    zIndex={1000}
    ariaLabel="Pipeline and Outbox Audit Inspector"
  >
    <div className={styles.header}>
      <div className={styles.headerLead}>
        <span className={styles.headerIcon}>
          <ShieldCheck size={20} aria-hidden="true" />
        </span>
        <div>
          <div className={styles.titleRow}>
            <h3 className={styles.title}>Pipeline &amp; Outbox Audit Inspector</h3>
            <Badge tone="accent" mono>
              Kafka 3.x
            </Badge>
          </div>
          <p className={styles.subtitle}>
            End-to-End Event Stream, Transactional Outbox &amp; Dead Letter Queue Trail
          </p>
        </div>
      </div>

      <div className={styles.headerActions}>
        <Button variant="secondary" size="sm" onClick={onRefresh} disabled={loading}>
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} aria-hidden="true" />
          Refresh
        </Button>
        <button type="button" onClick={onClose} aria-label="Close inspector" className={styles.closeBtn}>
          <X size={18} aria-hidden="true" />
        </button>
      </div>
    </div>

    <div className={styles.body}>
      <div className={styles.triad}>
        <div className={`${styles.triadCard} ${styles.triadCardLow}`}>
          <div className={styles.triadTitle}>
            <Database size={14} aria-hidden="true" />
            Transactional Outbox
          </div>
          <p className={styles.triadText}>
            100% database-to-Kafka consistency. Events committed in PostgreSQL ledger before
            dispatch.
          </p>
        </div>
        <div className={`${styles.triadCard} ${styles.triadCardAccent}`}>
          <div className={styles.triadTitle}>
            <Zap size={14} aria-hidden="true" />
            3-Partition Queue
          </div>
          <p className={styles.triadText}>
            Parallel message partitions for high concurrency. 3 consumer worker threads.
          </p>
        </div>
        <div className={`${styles.triadCard} ${styles.triadCardMod}`}>
          <div className={styles.triadTitle}>
            <AlertTriangle size={14} aria-hidden="true" />
            Dead Letter Queue (DLQ)
          </div>
          <p className={styles.triadText}>
            3x exponential backoff retries. Poison pills safely quarantined to{' '}
            <code className={styles.codeInline}>payment-receipt-dlq</code>.
          </p>
        </div>
      </div>

      <div className={styles.orderBar}>
        <span>
          Target Order ID: <strong className={styles.orderId}>{orderId}</strong>
        </span>
        <span>
          Recorded Events: <strong style={{ color: 'var(--ink-primary)' }}>{auditLogs.length}</strong>
        </span>
      </div>

      {auditLogs.length === 0 ? (
        <div className={styles.emptyBox}>
          <Clock size={22} className={styles.emptyIcon} aria-hidden="true" />
          <div>Polling for notification audit logs...</div>
          <div className={styles.emptySub}>
            Events stream asynchronously from Apache Kafka and transactional outbox.
          </div>
        </div>
      ) : (
        <div className={styles.logList}>
          {auditLogs.map((logItem, idx) => {
            const meta = statusMeta(logItem.status);
            const timeStr = new Date(logItem.createdAt).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            });
            return (
              <div key={logItem.id || idx} className={styles.logRow}>
                <div className={styles.logLeft}>
                  <span
                    className={`${styles.channelIcon} ${
                      logItem.channel === 'DLQ' ? styles.channelIconHigh : ''
                    }`.trim()}
                  >
                    {channelIcon(logItem.channel)}
                  </span>
                  <div>
                    <div className={styles.logTop}>
                      <span className={styles.channelName}>{logItem.channel}</span>
                      <Badge tone={meta.tone} mono>
                        {meta.label}
                      </Badge>
                      {logItem.retryCount > 0 && (
                        <Badge tone="moderate" mono>
                          Retry #{logItem.retryCount}
                        </Badge>
                      )}
                    </div>
                    <div className={styles.logDetails}>{logItem.details}</div>
                    {logItem.recipient && (
                      <div className={styles.logRecipient}>Target: {logItem.recipient}</div>
                    )}
                  </div>
                </div>
                <span className={styles.logTime}>{timeStr}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>

    <div className={styles.footer}>
      <Button variant="primary" size="sm" onClick={onClose}>
        Close Inspector
      </Button>
    </div>
  </ModalShell>
);
