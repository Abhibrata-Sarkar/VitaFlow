import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CalendarClock,
  Clock,
  Plus,
  Save,
  Send,
  Shield,
  Trash2,
  UserCircle2,
} from 'lucide-react';
import { doctorProfileApi } from '../services/api';
import {
  COMMON_SPECIALTIES,
  DAY_LABELS,
  type DoctorLeave,
  type DoctorMe,
  type ScheduleTemplate,
} from '../types';
import { EditorialPage } from '../motion/primitives';
import { Badge, Banner, Button, Input, Select, Spinner, Textarea } from '../ui';
import { DoctorPortrait } from './DoctorPortrait';
import styles from './DoctorProfile.module.css';

type Draft = {
  fullName: string;
  specialty: string;
  hospitalName: string;
  registrationNumber: string;
  yearsExperience: string;
  consultationFee: string;
  languages: string;
  bio: string;
};

const specialtyOptions = COMMON_SPECIALTIES.map((s) => ({ value: s, label: s }));

function toDraft(m: DoctorMe): Draft {
  return {
    fullName: m.fullName ?? '',
    specialty: m.specialty ?? '',
    hospitalName: m.hospital ?? '',
    registrationNumber: m.registrationNumber ?? '',
    yearsExperience: m.yearsExperience != null ? String(m.yearsExperience) : '',
    consultationFee: m.consultationFee != null ? String(m.consultationFee) : '',
    languages: m.languages ?? '',
    bio: m.bio ?? '',
  };
}

function parseTimeToMinutes(timeStr?: string): number | null {
  if (!timeStr) return null;
  const parts = timeStr.split(':');
  if (parts.length < 2) return null;
  const hh = Number(parts[0]);
  const mm = Number(parts[1]);
  if (!Number.isFinite(hh) || !Number.isFinite(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) {
    return null;
  }
  return hh * 60 + mm;
}

function validateScheduleRow(row: ScheduleTemplate): string | null {
  const startMin = parseTimeToMinutes(row.startTime);
  const endMin = parseTimeToMinutes(row.endTime);
  if (startMin === null || endMin === null) return 'Select both start and end time';
  if (endMin <= startMin) return 'End time must be after start time';
  if (endMin - startMin < row.slotDurationMinutes) {
    return `Block must be at least ${row.slotDurationMinutes} min to fit a slot`;
  }
  return null;
}

export const DoctorProfile: React.FC = () => {
  const navigate = useNavigate();
  const [me, setMe] = useState<DoctorMe | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [schedule, setSchedule] = useState<ScheduleTemplate[]>([]);
  const [leaves, setLeaves] = useState<DoctorLeave[]>([]);
  const [leaveStart, setLeaveStart] = useState('');
  const [leaveEnd, setLeaveEnd] = useState('');
  const [leaveReason, setLeaveReason] = useState('');
  const [savingLeave, setSavingLeave] = useState(false);
  const [deletingLeaveId, setDeletingLeaveId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [scheduleBanner, setScheduleBanner] = useState<string | null>(null);

  const readOnly = me?.status === 'PENDING';

  useEffect(() => {
    setLoading(true);
    Promise.all([
      doctorProfileApi.me(),
      doctorProfileApi.listLeaves().catch(() => [] as DoctorLeave[]),
    ])
      .then(([d, l]) => {
        setMe(d);
        setDraft(toDraft(d));
        setSchedule(d.scheduleTemplate ?? []);
        setLeaves(l);
      })
      .catch((e: unknown) =>
        setError(e instanceof Error ? e.message : 'Failed to load profile'),
      )
      .finally(() => setLoading(false));
  }, []);

  const setField = <K extends keyof Draft>(k: K, v: Draft[K]) =>
    setDraft((d) => (d ? { ...d, [k]: v } : d));

  const flashBanner = (msg: string) => {
    setBanner(msg);
    setTimeout(() => setBanner(null), 3000);
  };

  const handleSaveProfile = async () => {
    if (!draft) return;
    setSaving(true);
    setError(null);
    try {
      const saved = await doctorProfileApi.update({
        fullName: draft.fullName.trim() || undefined,
        specialty: draft.specialty.trim() || undefined,
        hospitalName: draft.hospitalName.trim() || undefined,
        registrationNumber: draft.registrationNumber.trim() || undefined,
        yearsExperience: draft.yearsExperience ? Number(draft.yearsExperience) : undefined,
        consultationFee: draft.consultationFee ? Number(draft.consultationFee) : undefined,
        languages: draft.languages.trim() || undefined,
        bio: draft.bio.trim() || undefined,
      });
      setMe(saved);
      setDraft(toDraft(saved));
      flashBanner('Profile saved');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not save profile');
    } finally {
      setSaving(false);
    }
  };

  const handleResubmit = async () => {
    const wasSuspended = me?.status === 'SUSPENDED';
    setSaving(true);
    setError(null);
    try {
      const saved = await doctorProfileApi.resubmit();
      setMe(saved);
      flashBanner(
        wasSuspended ? 'Re-application submitted for admin review' : 'Submitted for admin review',
      );
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not re-submit');
    } finally {
      setSaving(false);
    }
  };

  const rowValidationErrors = useMemo(() => schedule.map(validateScheduleRow), [schedule]);

  const activeDayLabels = useMemo(() => {
    const seen = new Set<number>();
    schedule.forEach((r, idx) => {
      if (!rowValidationErrors[idx]) seen.add(r.dayOfWeek);
    });
    return Array.from(seen)
      .sort((a, b) => a - b)
      .map((d) => DAY_LABELS[d - 1])
      .filter(Boolean);
  }, [schedule, rowValidationErrors]);

  const handleSaveSchedule = async () => {
    setError(null);
    setScheduleError(null);
    setScheduleBanner(null);

    const firstInvalidIdx = rowValidationErrors.findIndex(Boolean);
    if (firstInvalidIdx !== -1) {
      const dayLabel =
        DAY_LABELS[schedule[firstInvalidIdx].dayOfWeek - 1] ?? `Row ${firstInvalidIdx + 1}`;
      const msg = `${dayLabel}: ${rowValidationErrors[firstInvalidIdx]}`;
      setScheduleError(msg);
      setError(msg);
      return;
    }

    setSavingSchedule(true);
    try {
      const payload = schedule.map((r) => ({
        dayOfWeek: r.dayOfWeek,
        startTime: r.startTime,
        endTime: r.endTime,
        slotDurationMinutes: r.slotDurationMinutes,
      }));
      const saved = await doctorProfileApi.replaceSchedule(payload);
      setMe(saved);
      setSchedule(saved.scheduleTemplate ?? []);
      const okMsg =
        (saved.scheduleTemplate?.length ?? 0) > 0
          ? 'Schedule saved — slots regenerated for the next 30 days'
          : 'Schedule cleared — future unbooked slots removed';
      setScheduleBanner(okMsg);
      flashBanner(okMsg);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Could not save schedule';
      setScheduleError(msg);
      setError(msg);
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleSaveLeave = async () => {
    if (!leaveStart || !leaveEnd) {
      setError('Please select both a start date and an end date for the leave');
      return;
    }
    if (leaveEnd < leaveStart) {
      setError('Leave end date cannot be earlier than start date');
      return;
    }
    setSavingLeave(true);
    setError(null);
    try {
      await doctorProfileApi.createLeave({
        startDate: leaveStart,
        endDate: leaveEnd,
        reason: leaveReason.trim() || undefined,
      });
      const updated = await doctorProfileApi.listLeaves();
      setLeaves(updated);
      setLeaveStart('');
      setLeaveEnd('');
      setLeaveReason('');
      flashBanner(
        'Vacation/Leave marked — existing unbooked slots removed & slot creation suppressed for the 30-day window',
      );
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not schedule leave');
    } finally {
      setSavingLeave(false);
    }
  };

  const handleDeleteLeave = async (leaveId: string) => {
    setDeletingLeaveId(leaveId);
    setError(null);
    try {
      await doctorProfileApi.deleteLeave(leaveId);
      const updated = await doctorProfileApi.listLeaves();
      setLeaves(updated);
      flashBanner('Leave removed — 30-day availability slots restored');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not cancel leave');
    } finally {
      setDeletingLeaveId(null);
    }
  };

  const addRow = () => {
    setScheduleError(null);
    setScheduleBanner(null);
    setSchedule((rows) => [
      ...rows,
      { dayOfWeek: 1, startTime: '09:00:00', endTime: '12:00:00', slotDurationMinutes: 30 },
    ]);
  };

  const removeRow = (i: number) => {
    setScheduleError(null);
    setScheduleBanner(null);
    setSchedule((rows) => rows.filter((_, idx) => idx !== i));
  };

  const updateRow = (i: number, patch: Partial<ScheduleTemplate>) => {
    setScheduleError(null);
    setScheduleBanner(null);
    setSchedule((rows) => rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  };

  if (loading) {
    return (
      <EditorialPage className={styles.page}>
        <div className={styles.centerLoad}>
          <Spinner label="Loading your profile…" />
        </div>
      </EditorialPage>
    );
  }

  if (!me || !draft) {
    return (
      <EditorialPage className={styles.page}>
        <Banner tone="danger">{error || 'Profile not found'}</Banner>
      </EditorialPage>
    );
  }

  const todayISO = new Date().toISOString().split('T')[0];

  return (
    <EditorialPage className={styles.page}>
      <div className={styles.splitShell}>
        {/* Left Sticky Identity & Verification Rail */}
        <aside className={styles.profileRail}>
          <div className={styles.backRow}>
            <Button variant="ghost" size="sm" onClick={() => navigate(-1)}>
              <ArrowLeft size={15} aria-hidden="true" />
              Back
            </Button>
          </div>

          <div className={styles.header}>
            <span className={styles.eyebrow}>Clinician settings</span>
            <h1 className={styles.title}>Doctor profile</h1>
            <p className={styles.subtitle}>
              Your credentials, verification status, weekly availability, and leave calendar.
            </p>
          </div>

          <div className={styles.identityBlock}>
            <DoctorPortrait
              id={me.id || me.fullName}
              avatarUrl={me.avatarUrl}
              fullName={me.fullName || 'Doctor'}
              size={64}
            />
            <div>
              <div className={styles.docName}>{me.fullName || 'Doctor'}</div>
              <div className={styles.docSpec}>{me.specialty || 'Specialist'}</div>
            </div>
          </div>

          <StatusCard me={me} onResubmit={handleResubmit} saving={saving} />

          <div className={styles.railFacts}>
            <div className={styles.railFactRow}>
              <span className={styles.railFactLbl}>Registration #</span>
              <span className={styles.railFactVal}>{me.registrationNumber || 'Pending'}</span>
            </div>
            <div className={styles.railFactRow}>
              <span className={styles.railFactLbl}>Consultation Fee</span>
              <span className={styles.railFactVal}>
                {me.consultationFee != null ? `₹${me.consultationFee}` : '—'}
              </span>
            </div>
            <div className={styles.railFactRow}>
              <span className={styles.railFactLbl}>Experience</span>
              <span className={styles.railFactVal}>
                {me.yearsExperience != null ? `${me.yearsExperience} yrs` : '—'}
              </span>
            </div>
            <div className={styles.railFactRow}>
              <span className={styles.railFactLbl}>Active Days</span>
              <span className={styles.railFactVal}>
                {activeDayLabels.length > 0 ? activeDayLabels.join(', ') : 'None'}
              </span>
            </div>
          </div>
        </aside>

        {/* Right Open Hairline-Divided Form Stage */}
        <div className={styles.formStage}>
          {banner && (
            <Banner tone="success" className={styles.bannerGap}>
              {banner}
            </Banner>
          )}
          {error && (
            <Banner tone="danger" className={styles.bannerGap}>
              {error}
            </Banner>
          )}

          <section className={styles.sectionBlock}>
            <h2 className={styles.sectionTitle}>
              <UserCircle2 size={18} className={styles.sectionIcon} aria-hidden="true" />
              About you
            </h2>
            <p className={styles.sectionDesc}>
              Details shown on your public specialist profile and triage recommendations.
            </p>

            <div className={styles.twoCol}>
              <Input
                label="Full name"
                value={draft.fullName}
                onChange={(e) => setField('fullName', e.target.value)}
                disabled={readOnly}
              />
              <Input
                label="Medical registration number"
                value={draft.registrationNumber}
                onChange={(e) => setField('registrationNumber', e.target.value)}
                disabled={readOnly}
              />
            </div>

            <div className={styles.twoCol}>
              <div>
                <label className={styles.fieldLabel}>Specialty</label>
                <Select
                  value={draft.specialty}
                  onChange={(v) => setField('specialty', v)}
                  options={specialtyOptions}
                  disabled={readOnly}
                  placeholder="Select specialty"
                />
              </div>
              <Input
                label="Hospital / clinic name"
                value={draft.hospitalName}
                onChange={(e) => setField('hospitalName', e.target.value)}
                disabled={readOnly}
              />
            </div>

            <div className={styles.twoCol}>
              <Input
                label="Years of experience"
                type="number"
                value={draft.yearsExperience}
                onChange={(e) => setField('yearsExperience', e.target.value)}
                disabled={readOnly}
              />
              <Input
                label="Consultation fee (₹)"
                type="number"
                value={draft.consultationFee}
                onChange={(e) => setField('consultationFee', e.target.value)}
                disabled={readOnly}
              />
            </div>

            <div style={{ marginBottom: 16 }}>
              <Input
                label="Languages spoken (comma separated)"
                value={draft.languages}
                onChange={(e) => setField('languages', e.target.value)}
                disabled={readOnly}
              />
            </div>

            <Textarea
              label="Short bio"
              value={draft.bio}
              onChange={(e) => setField('bio', e.target.value)}
              rows={4}
              disabled={readOnly}
              placeholder="A paragraph about your training, interests and approach to care."
            />

            <div className={styles.cardFooterRight}>
              <Button
                variant="obsidian"
                loading={saving}
                disabled={readOnly}
                onClick={handleSaveProfile}
              >
                <Save size={14} aria-hidden="true" />
                Save profile
              </Button>
            </div>
          </section>

          <section className={styles.sectionBlock}>
            <h2 className={styles.sectionTitle}>
              <Calendar size={18} className={styles.sectionIcon} aria-hidden="true" />
              Weekly availability
            </h2>
            <p className={styles.sectionDesc}>
              Add one row per block of time you see patients. Saving replaces all future open slots
              with slots matching only these days and hours for the next 30 days.
            </p>

            {schedule.length === 0 ? (
              <div className={styles.emptyDash}>
                <strong>You have no availability yet.</strong>
                <br />
                Patients can&apos;t book you until you add at least one weekly block below and save.
              </div>
            ) : (
              <div className={styles.scheduleList}>
                {schedule.map((row, i) => {
                  const rowErr = rowValidationErrors[i];
                  return (
                    <div
                      key={i}
                      className={`${styles.scheduleRow} ${rowErr ? styles.scheduleRowErr : ''}`.trim()}
                    >
                      <div className={styles.scheduleGrid}>
                        <Select
                          value={String(row.dayOfWeek)}
                          onChange={(v) => updateRow(i, { dayOfWeek: Number(v) })}
                          options={DAY_LABELS.map((d, idx) => ({ value: String(idx + 1), label: d }))}
                          disabled={readOnly}
                        />
                        <input
                          type="time"
                          aria-label="Start time"
                          value={row.startTime.slice(0, 5)}
                          disabled={readOnly}
                          onChange={(e) => {
                            if (e.target.value) updateRow(i, { startTime: `${e.target.value}:00` });
                          }}
                          className={styles.nativeInput}
                        />
                        <input
                          type="time"
                          aria-label="End time"
                          value={row.endTime.slice(0, 5)}
                          disabled={readOnly}
                          onChange={(e) => {
                            if (e.target.value) updateRow(i, { endTime: `${e.target.value}:00` });
                          }}
                          className={styles.nativeInput}
                        />
                        <Select
                          value={String(row.slotDurationMinutes)}
                          onChange={(v) => updateRow(i, { slotDurationMinutes: Number(v) })}
                          options={[15, 20, 30, 45, 60].map((n) => ({
                            value: String(n),
                            label: `${n} min`,
                          }))}
                          disabled={readOnly}
                        />
                        <button
                          type="button"
                          onClick={() => removeRow(i)}
                          disabled={readOnly}
                          aria-label="Remove"
                          className={styles.removeIconBtn}
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      </div>
                      {rowErr && <div className={styles.rowErrorText}>{rowErr}</div>}
                    </div>
                  );
                })}
              </div>
            )}

            {schedule.length > 0 && (
              <div className={styles.activeDaysHint}>
                {activeDayLabels.length > 0 ? (
                  <>
                    Patients will only see slots on: <strong>{activeDayLabels.join(', ')}</strong>
                  </>
                ) : (
                  'Fix the invalid time range(s) above before saving.'
                )}
              </div>
            )}

            {scheduleBanner && (
              <Banner tone="success" className={styles.bannerGap}>
                {scheduleBanner}
              </Banner>
            )}
            {scheduleError && (
              <Banner tone="danger" className={styles.bannerGap}>
                {scheduleError}
              </Banner>
            )}

            <div className={styles.cardFooterSplit}>
              <Button variant="secondary" size="sm" disabled={readOnly} onClick={addRow}>
                <Plus size={14} aria-hidden="true" />
                Add weekly block
              </Button>
              <Button
                variant="obsidian"
                size="sm"
                loading={savingSchedule}
                disabled={readOnly}
                onClick={handleSaveSchedule}
              >
                <Save size={14} aria-hidden="true" />
                Save schedule
              </Button>
            </div>
          </section>

          <section className={styles.sectionBlock}>
            <h2 className={styles.sectionTitle}>
              <CalendarClock size={18} className={styles.sectionIcon} aria-hidden="true" />
              Vacation &amp; Leave Calendar
            </h2>
            <p className={styles.sectionDesc}>
              Mark upcoming vacation or leave days. During leave periods, automatic 30-day slot
              generation is suppressed and unbooked slots are immediately marked unavailable.
            </p>

            <div className={styles.leaveFormBand}>
              <div className={styles.leaveFormTitle}>Schedule New Leave / Out of Office</div>
              <div className={styles.leaveGrid}>
                <div>
                  <label className={styles.fieldLabel}>From Date</label>
                  <input
                    type="date"
                    value={leaveStart}
                    min={todayISO}
                    disabled={readOnly || savingLeave}
                    onChange={(e) => setLeaveStart(e.target.value)}
                    className={styles.nativeInput}
                  />
                </div>
                <div>
                  <label className={styles.fieldLabel}>To Date</label>
                  <input
                    type="date"
                    value={leaveEnd}
                    min={leaveStart || todayISO}
                    disabled={readOnly || savingLeave}
                    onChange={(e) => setLeaveEnd(e.target.value)}
                    className={styles.nativeInput}
                  />
                </div>
                <div>
                  <label className={styles.fieldLabel}>Reason / Notes (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g., Annual Leave, Medical Conference"
                    value={leaveReason}
                    disabled={readOnly || savingLeave}
                    onChange={(e) => setLeaveReason(e.target.value)}
                    className={styles.nativeInput}
                  />
                </div>
                <Button
                  variant="obsidian"
                  loading={savingLeave}
                  disabled={readOnly || !leaveStart || !leaveEnd}
                  onClick={handleSaveLeave}
                >
                  <Plus size={14} aria-hidden="true" />
                  Mark Leave
                </Button>
              </div>
            </div>

            <div className={styles.leaveListTitle}>Scheduled Leave Periods ({leaves.length})</div>
            {leaves.length === 0 ? (
              <div className={styles.emptyDash}>
                No leaves scheduled. You are available according to your weekly working hours.
              </div>
            ) : (
              <div className={styles.scheduleList}>
                {leaves.map((l) => (
                  <div key={l.id} className={styles.leaveRow}>
                    <div className={styles.leaveLeft}>
                      <Badge tone="high" mono>
                        ON LEAVE
                      </Badge>
                      <div>
                        <div className={styles.leaveDates}>
                          {l.startDate} → {l.endDate}
                        </div>
                        <div className={styles.leaveReason}>
                          {l.reason || 'Personal / Medical leave'}
                        </div>
                      </div>
                    </div>
                    <Button
                      variant="dangerSoft"
                      size="sm"
                      loading={deletingLeaveId === l.id}
                      disabled={readOnly}
                      onClick={() => handleDeleteLeave(l.id)}
                    >
                      <Trash2 size={13} aria-hidden="true" />
                      Cancel Leave
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </EditorialPage>
  );
};

const StatusCard: React.FC<{ me: DoctorMe; onResubmit: () => void; saving: boolean }> = ({
  me,
  onResubmit,
  saving,
}) => {
  const toneClass =
    me.status === 'APPROVED'
      ? styles.statusLow
      : me.status === 'PENDING'
        ? styles.statusMod
        : styles.statusHigh;

  const icon =
    me.status === 'APPROVED' ? (
      <Shield size={18} aria-hidden="true" />
    ) : me.status === 'PENDING' ? (
      <Clock size={18} aria-hidden="true" />
    ) : (
      <AlertTriangle size={18} aria-hidden="true" />
    );

  const label = {
    PENDING: 'Pending admin review',
    APPROVED: 'Verified — visible to patients',
    REJECTED: 'Changes requested by admin',
    SUSPENDED: 'Account suspended by administrator',
  }[me.status];

  const body = {
    PENDING: 'Your profile is being reviewed. You cannot edit anything until review is complete.',
    APPROVED: 'Your profile is live. You can edit at any time; changes do not require re-review.',
    REJECTED: me.rejectionReason || 'The admin asked for changes. Edit your profile and resubmit.',
    SUSPENDED: me.rejectionReason
      ? `${me.rejectionReason} — Update your profile if needed and re-apply for admin review.`
      : 'Your practitioner account is currently suspended from patient booking. Update your profile if needed and re-apply for admin review.',
  }[me.status];

  return (
    <div className={`${styles.statusCard} ${toneClass}`.trim()}>
      <div>{icon}</div>
      <div>
        <div className={styles.statusTitle}>{label}</div>
        <div className={styles.statusBody}>{body}</div>
        {(me.status === 'REJECTED' || me.status === 'SUSPENDED') && (
          <div className={styles.statusAction}>
            <Button variant="obsidian" size="sm" loading={saving} onClick={onResubmit}>
              <Send size={13} aria-hidden="true" />
              {me.status === 'SUSPENDED' ? 'Re-apply for verification' : 'Submit for review'}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

export default DoctorProfile;
