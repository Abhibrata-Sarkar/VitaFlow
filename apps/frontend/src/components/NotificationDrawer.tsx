import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  BellRing,
  Calendar,
  CheckCheck,
  Clock,
  Info,
  Package,
  Video,
  X,
} from 'lucide-react';
import { useNotifications } from '../context/NotificationContext';
import type { NotificationType, UserNotification } from '../types';
import { DrawerShell } from '../motion/primitives';
import { Button, EmptyState, Spinner } from '../ui';
import styles from './NotificationDrawer.module.css';

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function getTypeMeta(type: NotificationType): { icon: React.ReactNode; toneClass: string } {
  switch (type) {
    case 'CALL_INVITATION':
      return { icon: <Video size={15} aria-hidden="true" />, toneClass: styles.typeHigh };
    case 'APPOINTMENT_REMINDER':
      return { icon: <Clock size={15} aria-hidden="true" />, toneClass: styles.typeMod };
    case 'EARLY_CONSULTATION_INVITATION':
      return { icon: <BellRing size={15} aria-hidden="true" />, toneClass: styles.typeMod };
    case 'QUEUE_UPDATED':
    case 'APPOINTMENT_UPDATE':
    case 'PHARMACY_DISPATCH':
      return {
        icon:
          type === 'PHARMACY_DISPATCH' ? (
            <Package size={15} aria-hidden="true" />
          ) : (
            <Calendar size={15} aria-hidden="true" />
          ),
        toneClass: styles.typeAccent,
      };
    case 'SYSTEM':
    default:
      return { icon: <Info size={15} aria-hidden="true" />, toneClass: styles.typeNeutral };
  }
}

export const NotificationDrawer: React.FC = () => {
  const navigate = useNavigate();
  const {
    notifications,
    unreadCount,
    loading,
    drawerOpen,
    setDrawerOpen,
    permission,
    requestBrowserPermission,
    markAsRead,
    markAllAsRead,
  } = useNotifications();

  const handleItemClick = async (n: UserNotification) => {
    if (!n.read) {
      await markAsRead(n.id);
    }
    setDrawerOpen(false);
    if (n.actionUrl) {
      navigate(n.actionUrl);
    }
  };

  return (
    <DrawerShell
      open={drawerOpen}
      onClose={() => setDrawerOpen(false)}
      width={408}
      ariaLabel="Notifications"
    >
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <span className={styles.iconBox}>
            <Bell size={16} aria-hidden="true" />
          </span>
          <div>
            <div className={styles.titleRow}>
              <h2 className={styles.title}>Notifications</h2>
              {unreadCount > 0 && <span className={styles.countPill}>{unreadCount} new</span>}
            </div>
            <p className={styles.subtitle}>Calls, visits &amp; pharmacy updates</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          aria-label="Close notifications"
          className={styles.closeBtn}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      {permission === 'default' && (
        <div className={styles.optInStrip}>
          <div className={styles.optInText}>
            <BellRing size={15} aria-hidden="true" />
            <span>Enable desktop alerts for incoming video calls.</span>
          </div>
          <Button size="sm" onClick={() => requestBrowserPermission()}>
            Enable
          </Button>
        </div>
      )}

      {notifications.length > 0 && unreadCount > 0 && (
        <div className={styles.toolbar}>
          <button type="button" onClick={markAllAsRead} className={styles.markAllBtn}>
            <CheckCheck size={14} aria-hidden="true" />
            <span>Mark all as read</span>
          </button>
        </div>
      )}

      <div className={styles.list}>
        {loading && notifications.length === 0 ? (
          <div className={styles.emptyPad}>
            <Spinner label="Loading notifications…" />
          </div>
        ) : notifications.length === 0 ? (
          <div className={styles.emptyPad}>
            <EmptyState
              icon={<Bell size={20} aria-hidden="true" />}
              title="You’re all caught up"
              description="Upcoming slots, doctor call alerts, and pharmacy updates will appear here."
            />
          </div>
        ) : (
          notifications.map((n) => {
            const meta = getTypeMeta(n.type);
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => handleItemClick(n)}
                className={`${styles.item} ${!n.read ? styles.itemUnread : ''}`.trim()}
              >
                <span className={`${styles.typeIcon} ${meta.toneClass}`}>{meta.icon}</span>
                <span className={styles.itemBody}>
                  <span className={styles.itemTitleRow}>
                    <span className={`${styles.itemTitle} ${!n.read ? styles.itemTitleUnread : ''}`.trim()}>
                      {n.title}
                    </span>
                    {!n.read && <span className={styles.unreadDot} title="Unread" />}
                  </span>
                  <span className={styles.itemMessage}>{n.message}</span>
                  <span className={styles.itemTime}>{formatRelativeTime(n.createdAt)}</span>
                </span>
              </button>
            );
          })
        )}
      </div>
    </DrawerShell>
  );
};
