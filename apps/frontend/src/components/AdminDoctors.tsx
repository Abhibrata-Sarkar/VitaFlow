import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Ban,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Filter,
  LayoutGrid,
  List,
  Mail,
  Phone,
  RotateCcw,
  Search,
  Shield,
  Star,
  UserCheck,
  X,
} from 'lucide-react';
import { adminDoctorsApi } from '../services/api';
import type { DoctorMe, DoctorStatus } from '../types';
import { DrawerShell, EditorialPage, ModalShell } from '../motion/primitives';
import {
  Badge,
  Banner,
  Button,
  Card,
  EmptyState,
  Input,
  Spinner,
  Textarea,
} from '../ui';
import { DoctorPortrait } from './DoctorPortrait';
import styles from './AdminDoctors.module.css';

export type DoctorFilterStatus = 'ALL' | DoctorStatus;

const STATUS_TABS: { value: DoctorFilterStatus; label: string; icon: React.ReactNode }[] = [
  { value: 'ALL', label: 'All Practitioners', icon: <UserCheck size={13} aria-hidden="true" /> },
  { value: 'APPROVED', label: 'Active Roster', icon: <Shield size={13} aria-hidden="true" /> },
  { value: 'PENDING', label: 'Pending Review', icon: <Clock size={13} aria-hidden="true" /> },
  { value: 'SUSPENDED', label: 'Suspended', icon: <Ban size={13} aria-hidden="true" /> },
  { value: 'REJECTED', label: 'Rejected', icon: <AlertTriangle size={13} aria-hidden="true" /> },
];

const DAYS_OF_WEEK = [
  '',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

export interface AdminDoctorsProps {
  embedded?: boolean;
  initialStatus?: DoctorFilterStatus;
}

export const AdminDoctors: React.FC<AdminDoctorsProps> = ({
  embedded = false,
  initialStatus = 'ALL',
}) => {
  const navigate = useNavigate();
  const [tab, setTab] = useState<DoctorFilterStatus>(initialStatus);
  const [doctors, setDoctors] = useState<DoctorMe[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [specialtyFilter, setSpecialtyFilter] = useState('ALL');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('table');

  const [selected, setSelected] = useState<DoctorMe | null>(null);
  const [actionModal, setActionModal] = useState<{
    type: 'SUSPEND' | 'REJECT';
    doctor: DoctorMe;
  } | null>(null);
  const [actionReason, setActionReason] = useState('');
  const [acting, setActing] = useState(false);

  const fetchDoctors = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await adminDoctorsApi.list('ALL');
      setDoctors(Array.isArray(data) ? data : []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load practitioners');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchDoctors();
  }, []);

  const counts = useMemo(() => {
    const res: Record<string, number> = {
      ALL: doctors.length,
      APPROVED: 0,
      PENDING: 0,
      SUSPENDED: 0,
      REJECTED: 0,
    };
    doctors.forEach((d) => {
      if (res[d.status] !== undefined) res[d.status] += 1;
    });
    return res;
  }, [doctors]);

  const availableSpecialties = useMemo(() => {
    const set = new Set<string>();
    doctors.forEach((d) => {
      if (d.specialty) set.add(d.specialty.trim());
    });
    return Array.from(set).sort();
  }, [doctors]);

  const filteredDoctors = useMemo(() => {
    return doctors.filter((d) => {
      if (tab !== 'ALL' && d.status !== tab) return false;
      if (specialtyFilter !== 'ALL' && d.specialty !== specialtyFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matches =
          d.fullName?.toLowerCase().includes(q) ||
          d.specialty?.toLowerCase().includes(q) ||
          d.hospital?.toLowerCase().includes(q) ||
          d.registrationNumber?.toLowerCase().includes(q) ||
          d.email?.toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [doctors, tab, specialtyFilter, searchQuery]);

  const handleApprove = async (id: string) => {
    setActing(true);
    setError(null);
    try {
      const updated = await adminDoctorsApi.approve(id);
      setDoctors((prev) => prev.map((d) => (d.id === id ? { ...d, ...updated } : d)));
      setSelected((prev) => (prev?.id === id ? { ...prev, ...updated } : prev));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not approve doctor');
    } finally {
      setActing(false);
    }
  };

  const handleReinstate = async (id: string) => {
    setActing(true);
    setError(null);
    try {
      const updated = await adminDoctorsApi.reinstate(id);
      setDoctors((prev) => prev.map((d) => (d.id === id ? { ...d, ...updated } : d)));
      setSelected((prev) => (prev?.id === id ? { ...prev, ...updated } : prev));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not reinstate doctor');
    } finally {
      setActing(false);
    }
  };

  const handleConfirmActionModal = async () => {
    if (!actionModal || !actionReason.trim()) return;
    setActing(true);
    setError(null);
    try {
      const { type, doctor } = actionModal;
      const updated =
        type === 'SUSPEND'
          ? await adminDoctorsApi.suspend(doctor.id, actionReason.trim())
          : await adminDoctorsApi.reject(doctor.id, actionReason.trim());
      setDoctors((prev) => prev.map((d) => (d.id === doctor.id ? { ...d, ...updated } : d)));
      setSelected((prev) => (prev?.id === doctor.id ? { ...prev, ...updated } : prev));
      setActionModal(null);
      setActionReason('');
    } catch (e: unknown) {
      setError(
        e instanceof Error
          ? e.message
          : `Could not ${actionModal.type.toLowerCase()} doctor`,
      );
    } finally {
      setActing(false);
    }
  };

  const renderStatus = (status: DoctorStatus) => {
    switch (status) {
      case 'APPROVED':
        return <Badge tone="low">Active</Badge>;
      case 'PENDING':
        return (
          <Badge tone="moderate" icon={<Clock size={11} aria-hidden="true" />}>
            Pending Review
          </Badge>
        );
      case 'SUSPENDED':
        return (
          <Badge tone="high" icon={<Ban size={11} aria-hidden="true" />}>
            Suspended
          </Badge>
        );
      case 'REJECTED':
        return (
          <Badge tone="high" icon={<X size={11} aria-hidden="true" />}>
            Rejected
          </Badge>
        );
      default:
        return null;
    }
  };

  const content = (
    <div>
      {!embedded && (
        <header className={styles.pageHeader}>
          <h1 className={styles.title}>Practitioner Directory &amp; Roster</h1>
          <p className={styles.subtitle}>
            Comprehensive medical staff directory, clinical credential review, and practice
            governance.
          </p>
        </header>
      )}

      <div className={styles.topBar}>
        <div className={styles.statusPills} role="tablist" aria-label="Doctor status filter">
          {STATUS_TABS.map((t) => {
            const active = tab === t.value;
            return (
              <button
                key={t.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.value)}
                className={`${styles.statusBtn} ${active ? styles.statusBtnActive : ''}`.trim()}
              >
                {t.icon}
                <span>{t.label}</span>
                <span className={styles.statusCount}>{counts[t.value] || 0}</span>
              </button>
            );
          })}
        </div>

        <div className={styles.viewToggle} role="group" aria-label="View mode">
          <button
            type="button"
            onClick={() => setViewMode('table')}
            title="Table View"
            aria-label="Table view"
            className={`${styles.toggleBtn} ${viewMode === 'table' ? styles.toggleBtnActive : ''}`.trim()}
          >
            <List size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            title="Grid Cards View"
            aria-label="Grid view"
            className={`${styles.toggleBtn} ${viewMode === 'grid' ? styles.toggleBtnActive : ''}`.trim()}
          >
            <LayoutGrid size={15} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className={styles.filterBar}>
        <div className={styles.searchWrap}>
          <Input
            type="text"
            aria-label="Search practitioners"
            leftIcon={<Search size={14} aria-hidden="true" />}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search name, email, specialty, hospital, or registration #…"
          />
        </div>

        <div className={styles.specSelectWrap}>
          <Filter size={14} aria-hidden="true" />
          <select
            aria-label="Filter by specialty"
            value={specialtyFilter}
            onChange={(e) => setSpecialtyFilter(e.target.value)}
            className={styles.nativeSelect}
          >
            <option value="ALL">All Specialties ({availableSpecialties.length})</option>
            {availableSpecialties.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        {(searchQuery || specialtyFilter !== 'ALL') && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearchQuery('');
              setSpecialtyFilter('ALL');
            }}
          >
            <RotateCcw size={12} aria-hidden="true" />
            Clear filters
          </Button>
        )}
      </div>

      {error && (
        <Banner tone="danger" className={styles.bannerGap}>
          {error}
        </Banner>
      )}

      {loading ? (
        <div className={styles.centerLoad}>
          <Spinner label="Loading practitioner directory…" />
        </div>
      ) : filteredDoctors.length === 0 ? (
        <EmptyState
          title="No matching doctors"
          description="No doctors match the selected filters or query."
        />
      ) : viewMode === 'table' ? (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Doctor</th>
                <th>Specialty &amp; Hospital</th>
                <th>Credentials</th>
                <th>Rating &amp; Volume</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredDoctors.map((d) => (
                <tr key={d.id}>
                  <td>
                    <div className={styles.docCell}>
                      <DoctorPortrait id={d.id} avatarUrl={d.avatarUrl} fullName={d.fullName} size={36} />
                      <div>
                        <div className={styles.docName}>{d.fullName}</div>
                        <div className={styles.docSub}>
                          {d.email || d.phone || 'No direct contact'}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div className={styles.specialty}>{d.specialty}</div>
                    <div className={styles.docSub}>{d.hospital || '—'}</div>
                  </td>
                  <td>
                    <div className={styles.mono}>{d.registrationNumber || 'Pending reg'}</div>
                    <div className={styles.docSub}>
                      {d.yearsExperience != null ? `${d.yearsExperience} yrs exp` : '—'} ·{' '}
                      {d.consultationFee != null ? `₹${d.consultationFee}` : '—'}
                    </div>
                  </td>
                  <td>
                    <span className={styles.ratingRow}>
                      <Star size={12} fill="#B45309" color="#B45309" aria-hidden="true" />
                      {d.rating != null ? Number(d.rating).toFixed(1) : '5.0'}
                      <span className={styles.docSub}>({d.reviewCount || 0})</span>
                    </span>
                    <div className={styles.docSub}>
                      {d.completedConsultations != null
                        ? `${d.completedConsultations} completed (${d.totalAppointments || 0} booked)`
                        : 'Active provider'}
                    </div>
                  </td>
                  <td>{renderStatus(d.status)}</td>
                  <td style={{ textAlign: 'right' }}>
                    <div className={styles.rowActions}>
                      <Button variant="secondary" size="sm" onClick={() => setSelected(d)}>
                        Inspect
                      </Button>
                      {d.status === 'APPROVED' && (
                        <Button
                          variant="dangerSoft"
                          size="sm"
                          onClick={() => setActionModal({ type: 'SUSPEND', doctor: d })}
                        >
                          <Ban size={12} aria-hidden="true" />
                          Suspend
                        </Button>
                      )}
                      {d.status === 'SUSPENDED' && (
                        <Button
                          variant="soft"
                          size="sm"
                          disabled={acting}
                          onClick={() => handleReinstate(d.id)}
                        >
                          <CheckCircle2 size={12} aria-hidden="true" />
                          Reinstate
                        </Button>
                      )}
                      {d.status === 'PENDING' && (
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={acting}
                          onClick={() => handleApprove(d.id)}
                        >
                          <CheckCircle2 size={12} aria-hidden="true" />
                          Approve
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className={styles.cardsGrid}>
          {filteredDoctors.map((d) => (
            <Card key={d.id} className={styles.docCard}>
              <div>
                <div className={styles.docCardHead}>
                  <div className={styles.docCell}>
                    <DoctorPortrait id={d.id} avatarUrl={d.avatarUrl} fullName={d.fullName} size={40} />
                    <div>
                      <div className={styles.docName}>{d.fullName}</div>
                      <div className={styles.specialty} style={{ fontSize: 12.5 }}>
                        {d.specialty}
                      </div>
                    </div>
                  </div>
                  {renderStatus(d.status)}
                </div>

                <div className={styles.docSub} style={{ marginBottom: 12 }}>
                  <div>{d.hospital || 'Private Clinical Practice'}</div>
                  {d.registrationNumber && (
                    <div className={styles.mono}>Reg: {d.registrationNumber}</div>
                  )}
                </div>

                <div className={styles.docCardFacts}>
                  <div>
                    <div className={styles.factLabel}>Rating</div>
                    <div className={styles.factValue}>
                      ★ {d.rating != null ? Number(d.rating).toFixed(1) : '5.0'} ({d.reviewCount || 0})
                    </div>
                  </div>
                  <div>
                    <div className={styles.factLabel}>Consultation Fee</div>
                    <div className={styles.factValue}>
                      {d.consultationFee != null ? `₹${d.consultationFee}` : '—'}
                    </div>
                  </div>
                </div>
              </div>

              <div className={styles.docCardActions}>
                <Button variant="secondary" size="sm" onClick={() => setSelected(d)}>
                  Details
                </Button>
                {d.status === 'APPROVED' && (
                  <Button
                    variant="dangerSoft"
                    size="sm"
                    onClick={() => setActionModal({ type: 'SUSPEND', doctor: d })}
                  >
                    Suspend
                  </Button>
                )}
                {d.status === 'SUSPENDED' && (
                  <Button
                    variant="soft"
                    size="sm"
                    disabled={acting}
                    onClick={() => handleReinstate(d.id)}
                  >
                    Reinstate
                  </Button>
                )}
                {d.status === 'PENDING' && (
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={acting}
                    onClick={() => handleApprove(d.id)}
                  >
                    Approve
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Inspection Drawer */}
      <DrawerShell
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        width={500}
        ariaLabel="Practitioner details"
      >
        {selected && (
          <>
            <div className={styles.drawerHead}>
              <div className={styles.docCell}>
                <DoctorPortrait id={selected.id} avatarUrl={selected.avatarUrl} fullName={selected.fullName} size={48} />
                <div>
                  <h2 className={styles.drawerTitle}>{selected.fullName}</h2>
                  <div className={styles.specialty} style={{ fontSize: 13 }}>
                    {selected.specialty}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close"
                className={styles.closeBtn}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className={styles.drawerBody}>
              <div>{renderStatus(selected.status)}</div>

              {selected.rejectionReason &&
                (selected.status === 'REJECTED' || selected.status === 'SUSPENDED') && (
                  <Banner
                    tone="danger"
                    title={
                      selected.status === 'SUSPENDED'
                        ? 'Suspension Reason & Notice'
                        : 'Previous Rejection Reason'
                    }
                  >
                    {selected.rejectionReason}
                  </Banner>
                )}

              <DetailRow
                icon={<FileText size={13} aria-hidden="true" />}
                label="Medical Registration #"
                value={selected.registrationNumber || 'Pending verification'}
                mono
              />
              <DetailRow
                icon={<Mail size={13} aria-hidden="true" />}
                label="Email Address"
                value={selected.email || '—'}
              />
              <DetailRow
                icon={<Phone size={13} aria-hidden="true" />}
                label="Phone Number"
                value={selected.phone || '—'}
              />
              <DetailRow label="Affiliated Hospital" value={selected.hospital || '—'} />
              <DetailRow
                label="Consultation Fee"
                value={selected.consultationFee != null ? `₹ ${selected.consultationFee}` : '—'}
              />
              <DetailRow
                label="Experience & Languages"
                value={`${selected.yearsExperience != null ? `${selected.yearsExperience} years` : '—'}${
                  selected.languages ? ` · ${selected.languages}` : ''
                }`}
              />
              {selected.bio && <DetailRow label="Professional Biography" value={selected.bio} />}

              <div className={styles.statsBox}>
                <div>
                  <div className={styles.factLabel}>Patient Rating</div>
                  <div className={styles.factValue}>
                    ★ {selected.rating != null ? Number(selected.rating).toFixed(1) : '5.0'} (
                    {selected.reviewCount || 0})
                  </div>
                </div>
                <div>
                  <div className={styles.factLabel}>Consultations</div>
                  <div className={styles.factValue}>
                    {selected.completedConsultations || 0} completed
                  </div>
                </div>
              </div>

              {selected.scheduleTemplate && selected.scheduleTemplate.length > 0 && (
                <div>
                  <div className={styles.detailLabel} style={{ marginBottom: 8 }}>
                    <Calendar size={13} aria-hidden="true" />
                    Weekly Availability Roster
                  </div>
                  <div className={styles.rosterBox}>
                    {selected.scheduleTemplate.map((tmpl, idx) => (
                      <div key={tmpl.id || idx} className={styles.rosterRow}>
                        <span style={{ fontWeight: 600 }}>
                          {DAYS_OF_WEEK[tmpl.dayOfWeek] || `Day ${tmpl.dayOfWeek}`}
                        </span>
                        <span className={styles.mono} style={{ color: 'var(--accent)' }}>
                          {tmpl.startTime?.slice(0, 5)} – {tmpl.endTime?.slice(0, 5)} (
                          {tmpl.slotDurationMinutes}m)
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className={styles.drawerFooter}>
              {selected.status === 'PENDING' && (
                <>
                  <Button
                    variant="primary"
                    loading={acting}
                    onClick={() => handleApprove(selected.id)}
                  >
                    <CheckCircle2 size={14} aria-hidden="true" />
                    Approve Doctor
                  </Button>
                  <Button
                    variant="dangerSoft"
                    disabled={acting}
                    onClick={() => setActionModal({ type: 'REJECT', doctor: selected })}
                  >
                    <X size={14} aria-hidden="true" />
                    Reject
                  </Button>
                </>
              )}
              {selected.status === 'APPROVED' && (
                <>
                  <Button
                    variant="soft"
                    onClick={() => {
                      setSelected(null);
                      navigate('/admin#consultations');
                    }}
                  >
                    View Consultations
                  </Button>
                  <Button
                    variant="dangerSoft"
                    disabled={acting}
                    onClick={() => setActionModal({ type: 'SUSPEND', doctor: selected })}
                  >
                    <Ban size={14} aria-hidden="true" />
                    Suspend Doctor
                  </Button>
                </>
              )}
              {selected.status === 'SUSPENDED' && (
                <Button
                  variant="primary"
                  loading={acting}
                  onClick={() => handleReinstate(selected.id)}
                >
                  <CheckCircle2 size={14} aria-hidden="true" />
                  Reinstate to Active Practice
                </Button>
              )}
              {selected.status === 'REJECTED' && (
                <Button
                  variant="primary"
                  loading={acting}
                  onClick={() => handleApprove(selected.id)}
                >
                  <RotateCcw size={14} aria-hidden="true" />
                  Re-evaluate &amp; Approve
                </Button>
              )}
            </div>
          </>
        )}
      </DrawerShell>

      {/* Suspension / Rejection Reason Modal */}
      <ModalShell
        open={Boolean(actionModal)}
        onClose={() => {
          if (!acting) {
            setActionModal(null);
            setActionReason('');
          }
        }}
        maxWidth={480}
        zIndex={1100}
        ariaLabel={
          actionModal?.type === 'SUSPEND'
            ? 'Suspend doctor account'
            : 'Reject practitioner submission'
        }
      >
        {actionModal && (
          <div className={styles.modalBody}>
            <div className={styles.modalHead}>
              <h3 className={styles.modalTitle}>
                {actionModal.type === 'SUSPEND'
                  ? 'Suspend Doctor Account'
                  : 'Reject Practitioner Submission'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setActionModal(null);
                  setActionReason('');
                }}
                aria-label="Close"
                className={styles.closeBtn}
              >
                <X size={17} aria-hidden="true" />
              </button>
            </div>

            <p className={styles.modalSub}>
              {actionModal.type === 'SUSPEND'
                ? `Suspending ${actionModal.doctor.fullName} will immediately hide their profile and disable patient bookings across all specialties.`
                : `Specify the reason for rejecting ${actionModal.doctor.fullName}'s application. This feedback is shown to the doctor so they can rectify and resubmit.`}
            </p>

            <Textarea
              label="Reason / Clinical Audit Note"
              value={actionReason}
              onChange={(e) => setActionReason(e.target.value)}
              rows={3}
              placeholder={
                actionModal.type === 'SUSPEND'
                  ? 'e.g. License verification audit in progress…'
                  : 'e.g. Medical registration certificate is unreadable or expired…'
              }
            />

            <div className={styles.modalActions}>
              <Button
                variant="secondary"
                disabled={acting}
                onClick={() => {
                  setActionModal(null);
                  setActionReason('');
                }}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                loading={acting}
                disabled={!actionReason.trim()}
                onClick={handleConfirmActionModal}
              >
                {actionModal.type === 'SUSPEND' ? 'Confirm Suspension' : 'Confirm Rejection'}
              </Button>
            </div>
          </div>
        )}
      </ModalShell>
    </div>
  );

  if (embedded) return content;

  return <EditorialPage className={styles.standalonePage}>{content}</EditorialPage>;
};

const DetailRow: React.FC<{
  label: string;
  value: string;
  icon?: React.ReactNode;
  mono?: boolean;
}> = ({ label, value, icon, mono }) => (
  <div className={styles.detailRow}>
    <div className={styles.detailLabel}>
      {icon}
      <span>{label}</span>
    </div>
    <div className={`${styles.detailVal} ${mono ? styles.mono : ''}`.trim()}>{value}</div>
  </div>
);

export default AdminDoctors;
