import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Calendar, Clock, MapPin, Video, X } from 'lucide-react';
import { doctorsApi } from '../services/api';
import type { ConsultationType, Slot } from '../types';
import { ModalShell, SlidingTabs } from '../motion/primitives';
import { CALM_SPRING } from '../motion/springs';
import { Banner, Button, Spinner } from '../ui';
import styles from './SlotPickerModal.module.css';

interface Props {
  isOpen: boolean;
  doctorId: string;
  doctorName?: string;
  title: string;
  confirmLabel: string;
  excludeSlotId?: string;
  showConsultationTypeToggle?: boolean;
  defaultConsultationType?: ConsultationType;
  onClose: () => void;
  onConfirm: (slotId: string, consultationType: ConsultationType) => Promise<void>;
}

function getLocalDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatDateHeading(dateKey: string): string {
  const [y, m, day] = dateKey.split('-').map(Number);
  const d = new Date(y, m - 1, day);
  const today = new Date();
  const tomorrow = new Date();
  tomorrow.setDate(today.getDate() + 1);
  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();
  if (sameDay(d, today)) return 'Today';
  if (sameDay(d, tomorrow)) return 'Tomorrow';
  return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export const SlotPickerModal: React.FC<Props> = ({
  isOpen,
  doctorId,
  doctorName,
  title,
  confirmLabel,
  excludeSlotId,
  showConsultationTypeToggle = false,
  defaultConsultationType = 'VIDEO',
  onClose,
  onConfirm,
}) => {
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [consultationType, setConsultationType] = useState<ConsultationType>(defaultConsultationType);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    setError(null);
    setSelectedSlotId(null);
    doctorsApi
      .slots(doctorId)
      .then((fetched) => {
        const future = fetched.filter(
          (s) => (s.remainingCapacity ?? (s.booked ? 0 : 1)) > 0 && s.id !== excludeSlotId,
        );
        setSlots(future);
      })
      .catch((e: unknown) =>
        setError(e instanceof Error ? e.message : 'Could not load slots'),
      )
      .finally(() => setLoading(false));
  }, [isOpen, doctorId, excludeSlotId]);

  const groupedByDate = useMemo(() => {
    const groups: Record<string, Slot[]> = {};
    for (const s of slots) {
      if (!s.slotAt) continue;
      const dateKey = getLocalDateKey(new Date(s.slotAt));
      (groups[dateKey] = groups[dateKey] || []).push(s);
    }
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  }, [slots]);

  const handleConfirm = async () => {
    if (!selectedSlotId) return;
    setSubmitting(true);
    setError(null);
    try {
      await onConfirm(selectedSlotId, consultationType);
      onClose();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not complete the request');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      open={isOpen}
      onClose={() => {
        if (!submitting) onClose();
      }}
      maxWidth={520}
      ariaLabel={title}
    >
      <div className={styles.header}>
        <div>
          <h2 className={styles.title}>{title}</h2>
          {doctorName && <div className={styles.subtitle}>with {doctorName}</div>}
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          aria-label="Close"
          className={styles.closeBtn}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      <div className={styles.body}>
        {showConsultationTypeToggle && (
          <div className={styles.modeTabsWrap}>
            <SlidingTabs
              items={[
                {
                  id: 'VIDEO' as const,
                  label: (
                    <span className={styles.modeLabel}>
                      <Video size={14} aria-hidden="true" /> Video consult
                    </span>
                  ),
                },
                {
                  id: 'IN_PERSON' as const,
                  label: (
                    <span className={styles.modeLabel}>
                      <MapPin size={14} aria-hidden="true" /> In-person
                    </span>
                  ),
                },
              ]}
              activeId={consultationType}
              onChange={setConsultationType}
              layoutId="slot-picker-consult-mode"
              ariaLabel="Consultation mode"
            />
          </div>
        )}

        {loading && (
          <div className={styles.centerLoad}>
            <Spinner label="Loading available slots…" />
          </div>
        )}

        {!loading && !error && slots.length === 0 && (
          <div className={styles.emptyBox}>
            No open slots are currently available for this doctor.
          </div>
        )}

        {!loading &&
          groupedByDate.map(([dateKey, daySlots]) => (
            <div key={dateKey} className={styles.dayGroup}>
              <div className={styles.dayHeading}>
                <Calendar size={12} aria-hidden="true" />
                <span>{formatDateHeading(dateKey)}</span>
              </div>
              <div className={styles.slotGrid}>
                {daySlots.map((s) => {
                  const selected = s.id === selectedSlotId;
                  return (
                    <motion.button
                      key={s.id}
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      transition={CALM_SPRING}
                      aria-pressed={selected}
                      onClick={() => setSelectedSlotId(s.id)}
                      className={`${styles.slotBtn} ${selected ? styles.slotBtnSelected : ''}`.trim()}
                    >
                      <Clock size={12} aria-hidden="true" />
                      <span>{formatTime(s.slotAt)}</span>
                      {typeof s.capacity === 'number' && typeof s.remainingCapacity === 'number' && (
                        <span className={styles.slotCap}>
                          ({s.remainingCapacity}/{s.capacity} left)
                        </span>
                      )}
                    </motion.button>
                  );
                })}
              </div>
            </div>
          ))}

        {error && (
          <Banner tone="danger" className={styles.errorBanner}>
            {error}
          </Banner>
        )}
      </div>

      <div className={styles.footer}>
        <Button variant="secondary" onClick={onClose} disabled={submitting}>
          Cancel
        </Button>
        <Button
          variant="obsidian"
          loading={submitting}
          disabled={!selectedSlotId}
          onClick={handleConfirm}
        >
          {submitting ? 'Working…' : confirmLabel}
        </Button>
      </div>
    </ModalShell>
  );
};

export default SlotPickerModal;
