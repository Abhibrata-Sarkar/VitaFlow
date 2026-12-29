import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import {
  CalendarClock,
  CheckCircle2,
  Download,
  FileText,
  PenLine,
  Pill,
  RefreshCw,
  Search,
} from 'lucide-react';
import type { Appointment, DoctorStatus, Prescription, PrescriptionStatus } from '../types';
import { describePrescriptionItem } from '../types';
import { appointmentsApi, doctorProfileApi, prescriptionsApi } from '../services/api';
import { downloadPdfBlob } from '../utils/pharmacyCartUtils';
import { EditorialPage, SlidingTabs } from '../motion/primitives';
import {
  Badge,
  Banner,
  Button,
  EmptyState,
  Input,
  Spinner,
  type BadgeTone,
} from '../ui';
import { PrescriptionEditor } from './PrescriptionEditor';
import styles from './DoctorPrescriptionsPage.module.css';

type RxFilter = 'ALL' | PrescriptionStatus | 'NEEDS_RX';

function formatDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function statusMeta(status: PrescriptionStatus): { tone: BadgeTone; label: string } {
  switch (status) {
    case 'SIGNED':
      return { tone: 'low', label: 'Signed' };
    case 'DRAFT':
      return { tone: 'moderate', label: 'Draft' };
    case 'VOIDED':
      return { tone: 'high', label: 'Voided' };
  }
}

export const DoctorPrescriptionsPage: React.FC = () => {
  const [verifiedStatus, setVerifiedStatus] = useState<DoctorStatus | null>(null);
  const [statusChecked, setStatusChecked] = useState(false);

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [rxByAppt, setRxByAppt] = useState<Record<string, Prescription[]>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [filter, setFilter] = useState<RxFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [editorTarget, setEditorTarget] = useState<Appointment | null>(null);
  const [pdfBusyId, setPdfBusyId] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [active, past] = await Promise.all([
        appointmentsApi.doctorQueue('active'),
        appointmentsApi.doctorQueue('past'),
      ]);

      const mergedMap = new Map<string, Appointment>();
      for (const a of [...active, ...past]) {
        if (!mergedMap.has(a.id)) mergedMap.set(a.id, a);
      }

      const eligible = Array.from(mergedMap.values())
        .filter((a) => a.status !== 'CANCELLED' && a.status !== 'NO_SHOW' && a.status !== 'EXPIRED')
        .sort(
          (a, b) =>
            new Date(b.slotAt || b.createdAt).getTime() -
            new Date(a.slotAt || a.createdAt).getTime(),
        );

      setAppointments(eligible);

      const results = await Promise.allSettled(
        eligible.map(async (a) => ({
          apptId: a.id,
          items: await prescriptionsApi.listForAppointment(a.id),
        })),
      );

      const nextMap: Record<string, Prescription[]> = {};
      for (const res of results) {
        if (res.status === 'fulfilled') {
          nextMap[res.value.apptId] = res.value.items;
        }
      }
      setRxByAppt(nextMap);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not load doctor prescriptions.');
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshAppointmentRx = useCallback(async (appointmentId: string) => {
    try {
      const items = await prescriptionsApi.listForAppointment(appointmentId);
      setRxByAppt((prev) => ({ ...prev, [appointmentId]: items }));
    } catch {
      /* ignore silent single-row refresh error */
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    doctorProfileApi
      .me()
      .then((d) => {
        if (mounted) setVerifiedStatus(d.status);
      })
      .catch(() => {
        if (mounted) setVerifiedStatus('APPROVED');
      })
      .finally(() => {
        if (mounted) setStatusChecked(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (statusChecked && (!verifiedStatus || verifiedStatus === 'APPROVED')) {
      void fetchAll();
    }
  }, [statusChecked, verifiedStatus, fetchAll]);

  const apptById = useMemo(() => {
    const map = new Map<string, Appointment>();
    for (const a of appointments) map.set(a.id, a);
    return map;
  }, [appointments]);

  const allPrescriptions = useMemo(() => {
    const list: { rx: Prescription; appt?: Appointment }[] = [];
    for (const appt of appointments) {
      for (const rx of rxByAppt[appt.id] ?? []) {
        list.push({ rx, appt });
      }
    }
    list.sort(
      (a, b) =>
        new Date(b.rx.signedAt || b.rx.updatedAt || b.rx.createdAt).getTime() -
        new Date(a.rx.signedAt || a.rx.updatedAt || a.rx.createdAt).getTime(),
    );
    return list;
  }, [appointments, rxByAppt]);

  const needsRxAppointments = useMemo(
    () =>
      appointments.filter((a) => {
        const list = rxByAppt[a.id] ?? [];
        const hasActiveRx = list.some((r) => r.status === 'SIGNED' || r.status === 'DRAFT');
        return (
          !hasActiveRx &&
          (a.status === 'COMPLETED' || a.status === 'CONFIRMED' || a.status === 'BOOKED')
        );
      }),
    [appointments, rxByAppt],
  );

  const counts = useMemo(() => {
    let signed = 0;
    let draft = 0;
    let voided = 0;
    for (const { rx } of allPrescriptions) {
      if (rx.status === 'SIGNED') signed += 1;
      else if (rx.status === 'DRAFT') draft += 1;
      else if (rx.status === 'VOIDED') voided += 1;
    }
    return {
      total: allPrescriptions.length,
      signed,
      draft,
      voided,
      needsRx: needsRxAppointments.length,
    };
  }, [allPrescriptions, needsRxAppointments]);

  const queryNorm = searchQuery.trim().toLowerCase();

  const visiblePrescriptions = useMemo(() => {
    if (filter === 'NEEDS_RX') return [];
    return allPrescriptions.filter(({ rx, appt }) => {
      if (filter !== 'ALL' && rx.status !== filter) return false;
      if (!queryNorm) return true;
      const patient = (rx.patientName || appt?.patientName || '').toLowerCase();
      const complaint = (appt?.chiefComplaint || '').toLowerCase();
      const meds = rx.items.map((i) => i.drugName.toLowerCase()).join(' ');
      const notes = (rx.notes || '').toLowerCase();
      return (
        patient.includes(queryNorm) ||
        complaint.includes(queryNorm) ||
        meds.includes(queryNorm) ||
        notes.includes(queryNorm)
      );
    });
  }, [allPrescriptions, filter, queryNorm]);

  const visibleNeedsRx = useMemo(() => {
    if (filter !== 'NEEDS_RX' && filter !== 'ALL') return [];
    return needsRxAppointments.filter((a) => {
      if (!queryNorm) return true;
      const patient = (a.patientName || '').toLowerCase();
      const complaint = (a.chiefComplaint || '').toLowerCase();
      return patient.includes(queryNorm) || complaint.includes(queryNorm);
    });
  }, [needsRxAppointments, filter, queryNorm]);

  const handleDownloadPdf = async (rx: Prescription) => {
    setPdfBusyId(rx.id);
    try {
      await downloadPdfBlob(prescriptionsApi.pdfUrl(rx.id), `prescription-${rx.id.slice(0, 8)}.pdf`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to download prescription PDF.');
    } finally {
      setPdfBusyId(null);
    }
  };

  if (!statusChecked) {
    return (
      <div className={styles.centerLoad}>
        <Spinner label="Loading…" />
      </div>
    );
  }

  if (verifiedStatus && verifiedStatus !== 'APPROVED') {
    return <Navigate to="/doctor/profile" replace />;
  }

  return (
    <EditorialPage className={styles.page}>
      <header className={styles.header}>
        <div>
          <span className={styles.eyebrow}>Clinician prescribing</span>
          <h1 className={styles.title}>Prescriptions</h1>
          <p className={styles.subtitle}>
            Review drafts, digitally sign new prescriptions, void incorrect orders, and download
            clinical PDFs.
          </p>
        </div>
        <Button variant="obsidian" size="sm" onClick={() => void fetchAll()} disabled={loading}>
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} aria-hidden="true" />
          Refresh
        </Button>
      </header>

      <section className={styles.kpiStrip} aria-label="Prescription summary counts">
        {[
          { label: 'Signed Prescriptions', value: counts.signed, dotClass: styles.kpiDotLow },
          { label: 'Drafts Pending Sign', value: counts.draft, dotClass: styles.kpiDotMod },
          { label: 'Needs Prescription', value: counts.needsRx, dotClass: '' },
          { label: 'Voided Records', value: counts.voided, dotClass: styles.kpiDotHigh },
        ].map((kpi) => (
          <div key={kpi.label} className={styles.kpiCell}>
            <div className={styles.kpiLabel}>{kpi.label}</div>
            <div className={styles.kpiBottom}>
              <span className={styles.kpiValue}>{kpi.value}</span>
              <span className={`${styles.kpiDot} ${kpi.dotClass}`.trim()} aria-hidden="true" />
            </div>
          </div>
        ))}
      </section>

      <div className={styles.toolbar}>
        <SlidingTabs
          items={[
            { id: 'ALL' as const, label: 'All', count: counts.total + counts.needsRx },
            { id: 'SIGNED' as const, label: 'Signed', count: counts.signed },
            { id: 'DRAFT' as const, label: 'Drafts', count: counts.draft },
            { id: 'NEEDS_RX' as const, label: 'Needs Rx', count: counts.needsRx },
            { id: 'VOIDED' as const, label: 'Voided', count: counts.voided },
          ]}
          activeId={filter}
          onChange={setFilter}
          layoutId="doctor-rx-filter-tabs"
          compact
          ariaLabel="Filter prescriptions"
        />

        <div className={styles.searchWrap}>
          <Input
            type="text"
            aria-label="Search prescriptions"
            leftIcon={<Search size={14} aria-hidden="true" />}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search patient, complaint, or drug…"
          />
        </div>
      </div>

      {error && (
        <div className={styles.bannerSlot}>
          <Banner tone="danger">{error}</Banner>
        </div>
      )}

      {loading && appointments.length === 0 ? (
        <div className={styles.centerLoad}>
          <Spinner label="Loading prescriptions…" />
        </div>
      ) : visiblePrescriptions.length === 0 && visibleNeedsRx.length === 0 ? (
        <div className={styles.emptyBand}>
          <EmptyState
            icon={<FileText size={28} aria-hidden="true" />}
            title="No matching prescriptions found"
            description={
              queryNorm || filter !== 'ALL'
                ? 'Try clearing your search or switching status filters.'
                : 'Prescriptions you draft or sign for patient appointments will appear here.'
            }
          />
        </div>
      ) : (
        <div
          className={`${styles.splitBody} ${
            visibleNeedsRx.length === 0 || visiblePrescriptions.length === 0
              ? styles.splitSingle
              : ''
          }`.trim()}
        >
          {visibleNeedsRx.length > 0 && (
            <section className={styles.needsCol}>
              <div className={styles.sectionLabel}>
                Consultations Needing Rx ({visibleNeedsRx.length})
              </div>
              <div className={styles.needsList}>
                {visibleNeedsRx.map((appt) => (
                  <div key={appt.id} className={styles.needsRow}>
                    <div className={styles.needsInfo}>
                      <div className={styles.needsName}>{appt.patientName || 'Patient'}</div>
                      <div className={styles.needsComplaint}>
                        {appt.chiefComplaint || 'General consultation'}
                      </div>
                      <div className={styles.needsMeta}>
                        {formatDate(appt.slotAt)} · {appt.status}
                      </div>
                    </div>
                    <Button variant="obsidian" size="sm" onClick={() => setEditorTarget(appt)}>
                      <PenLine size={13} aria-hidden="true" />
                      Write Rx
                    </Button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {visiblePrescriptions.length > 0 && (
            <section className={styles.rxCol}>
              <div className={styles.sectionLabel}>
                Issued &amp; Draft Prescriptions ({visiblePrescriptions.length})
              </div>
              <div className={styles.rxList}>
                {visiblePrescriptions.map(({ rx, appt }) => {
                  const meta = statusMeta(rx.status);
                  const targetAppt = appt ?? apptById.get(rx.appointmentId);
                  const canDownload = rx.status === 'SIGNED' || rx.status === 'VOIDED';
                  return (
                    <article key={rx.id} className={styles.rxRow}>
                      <div className={styles.rxHead}>
                        <div>
                          <div className={styles.rxNameRow}>
                            <span className={styles.rxPatientName}>
                              {rx.patientName || targetAppt?.patientName || 'Patient'}
                            </span>
                            <Badge tone={rx.status === 'SIGNED' ? 'mint' : meta.tone} mono>
                              {meta.label}
                            </Badge>
                          </div>
                          <div className={styles.rxMeta}>
                            {targetAppt?.chiefComplaint ? `${targetAppt.chiefComplaint} · ` : ''}
                            {rx.signedAt
                              ? `Signed ${formatDate(rx.signedAt)}`
                              : `Updated ${formatDate(rx.updatedAt || rx.createdAt)}`}
                          </div>
                        </div>

                        <div className={styles.rxActions}>
                          {canDownload && (
                            <Button
                              variant="secondary"
                              size="sm"
                              loading={pdfBusyId === rx.id}
                              onClick={() => void handleDownloadPdf(rx)}
                            >
                              <Download size={13} aria-hidden="true" />
                              Download PDF
                            </Button>
                          )}
                          {targetAppt && (
                            <Button
                              variant={rx.status === 'DRAFT' ? 'obsidian' : 'soft'}
                              size="sm"
                              onClick={() => setEditorTarget(targetAppt)}
                            >
                              {rx.status === 'DRAFT' ? (
                                <PenLine size={13} aria-hidden="true" />
                              ) : (
                                <CheckCircle2 size={13} aria-hidden="true" />
                              )}
                              {rx.status === 'DRAFT' ? 'Edit & Sign' : 'Manage / Reissue'}
                            </Button>
                          )}
                        </div>
                      </div>

                      <div className={styles.medList}>
                        {rx.items.length === 0 ? (
                          <div className={styles.medEmpty}>No medication lines added yet.</div>
                        ) : (
                          rx.items.map((item, idx) => (
                            <div key={`${rx.id}-item-${idx}`} className={styles.medRow}>
                              <Pill size={14} className={styles.medIcon} aria-hidden="true" />
                              <span>{describePrescriptionItem(item)}</span>
                            </div>
                          ))
                        )}
                      </div>

                      {rx.notes && (
                        <div className={styles.notesLine}>
                          <strong>Notes:</strong> {rx.notes}
                        </div>
                      )}

                      {rx.followUpAfterDays != null && (
                        <div className={styles.followUpLine}>
                          <CalendarClock size={13} aria-hidden="true" />
                          <span>
                            Follow-up in {rx.followUpAfterDays} day(s)
                            {rx.followUpNotes ? ` — ${rx.followUpNotes}` : ''}
                          </span>
                        </div>
                      )}

                      {rx.status === 'VOIDED' && rx.voidReason && (
                        <div className={styles.voidLine}>
                          <strong>Void reason:</strong> {rx.voidReason}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}

      {editorTarget && (
        <PrescriptionEditor
          appointmentId={editorTarget.id}
          patientName={editorTarget.patientName}
          onSigned={() => {
            void refreshAppointmentRx(editorTarget.id);
          }}
          onClose={() => {
            const targetId = editorTarget.id;
            setEditorTarget(null);
            void refreshAppointmentRx(targetId);
          }}
        />
      )}
    </EditorialPage>
  );
};
