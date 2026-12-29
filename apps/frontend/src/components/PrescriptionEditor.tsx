import React, { useEffect, useState } from 'react';
import { Download, Plus, Trash2, X } from 'lucide-react';
import type { MealTiming, Prescription, PrescriptionItem } from '../types';
import { describePrescriptionItem } from '../types';
import { prescriptionsApi } from '../services/api';
import { downloadPdfBlob } from '../utils/pharmacyCartUtils';
import { ModalShell } from '../motion/primitives';
import { Badge, Banner, Button, Input, Spinner, Textarea } from '../ui';
import { ConfirmDialog } from './ConfirmDialog';
import styles from './PrescriptionEditor.module.css';

const MEAL_CHIPS: { value: MealTiming; label: string }[] = [
  { value: 'BEFORE_BREAKFAST', label: 'Before breakfast' },
  { value: 'AFTER_BREAKFAST', label: 'After breakfast' },
  { value: 'BEFORE_LUNCH', label: 'Before lunch' },
  { value: 'AFTER_LUNCH', label: 'After lunch' },
  { value: 'BEFORE_DINNER', label: 'Before dinner' },
  { value: 'AFTER_DINNER', label: 'After dinner' },
];

const OTHER_CHIPS: { value: MealTiming; label: string }[] = [
  { value: 'WITH_MEAL', label: 'With a meal' },
  { value: 'EMPTY_STOMACH', label: 'Empty stomach' },
  { value: 'AT_BEDTIME', label: 'At bedtime' },
  { value: 'AS_NEEDED', label: 'As needed' },
  { value: 'UNSPECIFIED', label: 'No specific timing' },
];

interface PrescriptionEditorProps {
  appointmentId: string;
  patientName?: string;
  onClose: () => void;
  onSigned?: (rx: Prescription) => void;
}

function blankItem(): PrescriptionItem {
  return {
    drugName: '',
    dose: '',
    frequency: '',
    duration: '',
    instructions: '',
    mealTimings: ['UNSPECIFIED'],
  };
}

function toggleTiming(current: MealTiming[] | undefined, value: MealTiming): MealTiming[] {
  const list = current ?? [];
  if (value === 'UNSPECIFIED') return ['UNSPECIFIED'];
  const withoutUnspec = list.filter((t) => t !== 'UNSPECIFIED');
  if (withoutUnspec.includes(value)) {
    const next = withoutUnspec.filter((t) => t !== value);
    return next.length === 0 ? ['UNSPECIFIED'] : next;
  }
  return [...withoutUnspec, value];
}

export const PrescriptionEditor: React.FC<PrescriptionEditorProps> = ({
  appointmentId,
  patientName,
  onClose,
  onSigned,
}) => {
  const [history, setHistory] = useState<Prescription[]>([]);
  const [active, setActive] = useState<Prescription | null>(null);
  const [items, setItems] = useState<PrescriptionItem[]>([blankItem()]);
  const [notes, setNotes] = useState('');
  const [followUpAfterDays, setFollowUpAfterDays] = useState('');
  const [followUpNotes, setFollowUpNotes] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [voidOpen, setVoidOpen] = useState(false);
  const [voidReason, setVoidReason] = useState('');
  const [discardConfirmOpen, setDiscardConfirmOpen] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  const load = () => {
    setBusy('load');
    setError(null);
    prescriptionsApi
      .listForAppointment(appointmentId)
      .then((list) => {
        setHistory(list);
        const voidedTargets = new Set(
          list.filter((r) => r.status === 'VOIDED' && r.voidOf).map((r) => r.voidOf!),
        );
        const current =
          list.find(
            (r) =>
              r.status === 'DRAFT' ||
              (r.status === 'SIGNED' && !voidedTargets.has(r.id)),
          ) ?? null;
        setActive(current);
        if (current) {
          setItems(current.items.length > 0 ? current.items : [blankItem()]);
          setNotes(current.notes ?? '');
          setFollowUpAfterDays(
            current.followUpAfterDays ? String(current.followUpAfterDays) : '',
          );
          setFollowUpNotes(current.followUpNotes ?? '');
        } else {
          setItems([blankItem()]);
          setNotes('');
          setFollowUpAfterDays('');
          setFollowUpNotes('');
        }
      })
      .catch((e: unknown) =>
        setError(e instanceof Error ? e.message : 'Could not load prescriptions'),
      )
      .finally(() => setBusy(null));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appointmentId]);

  const canEdit = !active || active.status === 'DRAFT';
  const isSigned = active?.status === 'SIGNED';

  const updateItem = (idx: number, patch: Partial<PrescriptionItem>) =>
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  const addItem = () => setItems((prev) => [...prev, blankItem()]);
  const removeItem = (idx: number) =>
    setItems((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));

  const validate = (): string | null => {
    if (items.length === 0) return 'Add at least one medication.';
    for (const [i, it] of items.entries()) {
      if (!it.drugName.trim()) return `Row ${i + 1}: drug name required.`;
      if (!it.dose.trim()) return `Row ${i + 1}: dose required.`;
      if (!it.frequency.trim()) return `Row ${i + 1}: frequency required.`;
      if (!it.duration.trim()) return `Row ${i + 1}: duration required.`;
    }
    return null;
  };

  const followUpPayload = () => {
    const days = followUpAfterDays.trim() === '' ? undefined : Number(followUpAfterDays);
    return {
      followUpAfterDays: days && days > 0 ? days : undefined,
      followUpNotes: followUpNotes.trim() ? followUpNotes.trim() : undefined,
    };
  };

  const saveDraft = async () => {
    const err = validate();
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    setBusy('save');
    try {
      const fu = followUpPayload();
      if (active && active.status === 'DRAFT') {
        const updated = await prescriptionsApi.update(active.id, { notes, items, ...fu });
        setActive(updated);
      } else {
        const created = await prescriptionsApi.create({
          appointmentId,
          notes,
          items,
          ...fu,
        });
        setActive(created);
      }
      load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not save draft');
    } finally {
      setBusy(null);
    }
  };

  const signNow = async () => {
    const err = validate();
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    setBusy('sign');
    try {
      const fu = followUpPayload();
      let draft = active;
      if (!draft) {
        draft = await prescriptionsApi.create({ appointmentId, notes, items, ...fu });
      } else if (draft.status === 'DRAFT') {
        draft = await prescriptionsApi.update(draft.id, { notes, items, ...fu });
      }
      const signed = await prescriptionsApi.sign(draft.id);
      setActive(signed);
      onSigned?.(signed);
      load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not sign prescription');
    } finally {
      setBusy(null);
    }
  };

  const confirmVoid = async () => {
    if (!active || active.status !== 'SIGNED') return;
    if (!voidReason.trim()) {
      setError('A reason is required to void.');
      return;
    }
    setBusy('void');
    setError(null);
    try {
      await prescriptionsApi.voidRx(active.id, voidReason.trim());
      setVoidOpen(false);
      setVoidReason('');
      setActive(null);
      setItems([blankItem()]);
      setNotes('');
      load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not void prescription');
    } finally {
      setBusy(null);
    }
  };

  const confirmDiscardDraft = async () => {
    if (!active || active.status !== 'DRAFT') return;
    setBusy('delete');
    try {
      await prescriptionsApi.deleteDraft(active.id);
      setDiscardConfirmOpen(false);
      load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not delete draft');
      setDiscardConfirmOpen(false);
    } finally {
      setBusy(null);
    }
  };

  const downloadPdf = async () => {
    if (!active) return;
    try {
      setIsDownloading(true);
      await downloadPdfBlob(prescriptionsApi.pdfUrl(active.id), `prescription-${active.id}.pdf`);
    } catch {
      setError('PDF download failed');
    } finally {
      setIsDownloading(false);
    }
  };

  const voidedHistory = history.filter((r) => r.status === 'VOIDED');

  return (
    <>
      <ModalShell
        open={true}
        onClose={() => {
          if (!busy) onClose();
        }}
        maxWidth={960}
        zIndex={100}
        ariaLabel="Prescription editor"
      >
        <div className={styles.header}>
          <div>
            <h2 className={styles.title}>Prescription</h2>
            <div className={styles.meta}>
              <span>{patientName ? `For ${patientName}` : 'Patient'}</span>
              {active && (
                <Badge tone={active.status === 'SIGNED' ? 'mint' : 'accent'} mono>
                  {active.status}
                </Badge>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close prescription editor"
            className={styles.closeBtn}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className={styles.body}>
          {isSigned && (
            <div className={styles.bannerWrap}>
              <Banner tone="success">
                Signed on {active.signedAt ? new Date(active.signedAt).toLocaleString() : '—'}. This
                prescription is immutable (DR-03). To correct an error, void it and issue a new one.
              </Banner>
            </div>
          )}

          {error && (
            <div className={styles.bannerWrap}>
              <Banner tone="danger">{error}</Banner>
            </div>
          )}

          {busy === 'load' ? (
            <div className={styles.centerLoad}>
              <Spinner label="Loading prescription…" />
            </div>
          ) : (
            <div className={styles.splitGrid}>
              {/* Left Calm Clinical Context Column */}
              <div className={styles.contextCol}>
                <Textarea
                  label="Clinical notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  disabled={!canEdit}
                  rows={3}
                  placeholder="e.g. patient has mild penicillin sensitivity; monitor for rash."
                />

                <div>
                  <div className={styles.sectionLabel}>Recommend a follow-up (optional)</div>
                  <div className={styles.followUpRow}>
                    <span>in</span>
                    <input
                      type="number"
                      min={1}
                      max={365}
                      aria-label="Follow-up days"
                      value={followUpAfterDays}
                      onChange={(e) => setFollowUpAfterDays(e.target.value)}
                      disabled={!canEdit}
                      placeholder="e.g. 14"
                      className={styles.daysInput}
                    />
                    <span>days</span>
                  </div>
                  {followUpAfterDays && Number(followUpAfterDays) > 0 && (
                    <div className={styles.followUpHint} style={{ marginBottom: 8 }}>
                      → patient will see a &ldquo;Book follow-up&rdquo; button on this prescription
                    </div>
                  )}
                  <Input
                    type="text"
                    value={followUpNotes}
                    onChange={(e) => setFollowUpNotes(e.target.value)}
                    disabled={!canEdit || !followUpAfterDays}
                    placeholder="Short note (e.g. review BP trend)"
                  />
                </div>

                {voidedHistory.length > 0 && (
                  <div>
                    <div className={styles.sectionLabel}>Prior voided versions</div>
                    <div className={styles.voidHistoryList}>
                      {voidedHistory.map((v) => (
                        <div key={v.id} className={styles.voidHistoryRow}>
                          VOIDED {new Date(v.createdAt).toLocaleString()} ·{' '}
                          {v.voidReason ?? 'no reason'}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Right Open Hairline-Divided Medications Stage */}
              <div className={styles.medsCol}>
                <div className={styles.medsHead}>
                  <div className={styles.sectionLabel} style={{ marginBottom: 0 }}>
                    Medications ({items.length})
                  </div>
                  {canEdit && (
                    <Button variant="secondary" size="sm" onClick={addItem}>
                      <Plus size={14} aria-hidden="true" />
                      Add medication
                    </Button>
                  )}
                </div>

                <div className={styles.medsList}>
                  {items.map((it, idx) => (
                    <div
                      key={idx}
                      className={`${styles.medRow} ${canEdit ? '' : styles.medRowReadOnly}`.trim()}
                    >
                      <div className={styles.medGrid}>
                        <div>
                          <label className={styles.cellLabel}>Drug name</label>
                          <input
                            value={it.drugName}
                            onChange={(e) => updateItem(idx, { drugName: e.target.value })}
                            disabled={!canEdit}
                            placeholder="e.g. Paracetamol"
                            className={styles.cellInput}
                          />
                        </div>
                        <div>
                          <label className={styles.cellLabel}>Dose</label>
                          <input
                            value={it.dose}
                            onChange={(e) => updateItem(idx, { dose: e.target.value })}
                            disabled={!canEdit}
                            placeholder="e.g. 500 mg"
                            className={styles.cellInput}
                          />
                        </div>
                        <div>
                          <label className={styles.cellLabel}>How often</label>
                          <input
                            value={it.frequency}
                            onChange={(e) => updateItem(idx, { frequency: e.target.value })}
                            disabled={!canEdit}
                            placeholder="e.g. 3 times a day"
                            className={styles.cellInput}
                          />
                        </div>
                        <div>
                          <label className={styles.cellLabel}>For how long</label>
                          <input
                            value={it.duration}
                            onChange={(e) => updateItem(idx, { duration: e.target.value })}
                            disabled={!canEdit}
                            placeholder="e.g. 5 days"
                            className={styles.cellInput}
                          />
                        </div>
                        {canEdit && items.length > 1 ? (
                          <button
                            type="button"
                            onClick={() => removeItem(idx)}
                            title="Remove medication"
                            aria-label={`Remove medication ${idx + 1}`}
                            className={styles.removeMedBtn}
                          >
                            <Trash2 size={15} aria-hidden="true" />
                          </button>
                        ) : (
                          <div />
                        )}
                      </div>

                      <div>
                        <span className={styles.cellLabel}>When to take it · pick one or more</span>
                        <div
                          role="group"
                          aria-label="When to take this medication"
                          className={styles.chipsWrap}
                        >
                          {MEAL_CHIPS.map((opt) => {
                            const isActive = (it.mealTimings ?? []).includes(opt.value);
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                role="radio"
                                aria-checked={isActive}
                                disabled={!canEdit}
                                onClick={() =>
                                  updateItem(idx, {
                                    mealTimings: toggleTiming(it.mealTimings, opt.value),
                                  })
                                }
                                className={`${styles.timingChip} ${
                                  isActive ? styles.timingChipActive : ''
                                }`.trim()}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                          <span className={styles.chipDivider} aria-hidden="true" />
                          {OTHER_CHIPS.map((opt) => {
                            const isActive = (it.mealTimings ?? []).includes(opt.value);
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                role="radio"
                                aria-checked={isActive}
                                disabled={!canEdit}
                                onClick={() =>
                                  updateItem(idx, {
                                    mealTimings: toggleTiming(it.mealTimings, opt.value),
                                  })
                                }
                                className={[
                                  styles.timingChip,
                                  opt.value === 'UNSPECIFIED' && !isActive
                                    ? styles.timingChipMuted
                                    : '',
                                  isActive ? styles.timingChipActive : '',
                                ]
                                  .filter(Boolean)
                                  .join(' ')}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <label className={styles.cellLabel}>Extra notes (optional)</label>
                        <input
                          value={it.instructions ?? ''}
                          onChange={(e) => updateItem(idx, { instructions: e.target.value })}
                          disabled={!canEdit}
                          placeholder="e.g. with plenty of water; avoid alcohol"
                          className={styles.cellInput}
                        />
                      </div>

                      <div className={styles.previewLine}>
                        Patient will see: <strong>{it.drugName || '(drug)'}</strong> —{' '}
                        {describePrescriptionItem(it) || '…'}
                        {it.instructions ? ` · ${it.instructions}` : ''}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className={styles.footer}>
          {canEdit && active?.status === 'DRAFT' && (
            <Button
              variant="dangerSoft"
              size="sm"
              disabled={Boolean(busy)}
              onClick={() => setDiscardConfirmOpen(true)}
            >
              Discard draft
            </Button>
          )}
          {canEdit && (
            <>
              <Button
                variant="secondary"
                size="sm"
                loading={busy === 'save'}
                disabled={Boolean(busy) && busy !== 'save'}
                onClick={saveDraft}
              >
                Save draft
              </Button>
              <Button
                variant="obsidian"
                size="sm"
                loading={busy === 'sign'}
                disabled={Boolean(busy) && busy !== 'sign'}
                onClick={signNow}
              >
                Sign &amp; issue
              </Button>
            </>
          )}
          {isSigned && (
            <>
              <Button
                variant="secondary"
                size="sm"
                loading={isDownloading}
                onClick={downloadPdf}
              >
                <Download size={14} aria-hidden="true" />
                Download PDF
              </Button>
              <Button
                variant="dangerSoft"
                size="sm"
                disabled={Boolean(busy)}
                onClick={() => setVoidOpen(true)}
              >
                Void prescription
              </Button>
            </>
          )}
          <Button variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </ModalShell>

      <ModalShell
        open={voidOpen}
        onClose={() => {
          if (busy !== 'void') setVoidOpen(false);
        }}
        maxWidth={440}
        zIndex={110}
        ariaLabel="Void prescription"
      >
        <div className={styles.voidOverlay}>
          <h3 className={styles.voidTitle}>Void this prescription?</h3>
          <p className={styles.voidText}>
            A VOIDED record is added. The original SIGNED copy remains in the audit trail.
          </p>
          <Input
            label="Reason"
            value={voidReason}
            onChange={(e) => setVoidReason(e.target.value)}
            placeholder="Reason (required)"
          />
          <div className={styles.voidActions}>
            <Button variant="secondary" size="sm" onClick={() => setVoidOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={busy === 'void'}
              onClick={confirmVoid}
            >
              Confirm void
            </Button>
          </div>
        </div>
      </ModalShell>

      <ConfirmDialog
        open={discardConfirmOpen}
        title="Discard draft prescription?"
        message="This removes the unsigned draft from this appointment. This action cannot be undone."
        confirmLabel={busy === 'delete' ? 'Discarding…' : 'Discard draft'}
        cancelLabel="Keep draft"
        tone="danger"
        loading={busy === 'delete'}
        onConfirm={confirmDiscardDraft}
        onCancel={() => setDiscardConfirmOpen(false)}
      />
    </>
  );
};
