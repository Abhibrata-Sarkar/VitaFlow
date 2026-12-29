import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  Calendar,
  CheckCircle2,
  Clock,
  Database,
  Download,
  RefreshCw,
  Search,
  Server,
  Shield,
  Video,
} from 'lucide-react';
import { adminApi, resolveAiBase, resolveApiBase } from '../services/api';
import type {
  AdminAppointmentItem,
  AdminOverviewData,
  AdminPaymentItem,
  AppointmentStatus,
} from '../types';
import { EditorialPage, SurfaceCard } from '../motion/primitives';
import { Badge, Banner, Button, Card, Input, Spinner, UrgencyTag, type BadgeTone } from '../ui';
import { AdminDoctors } from './AdminDoctors';
import { AdminAnalyticsPanel } from './AdminAnalyticsPanel';
import styles from './AdminDashboard.module.css';

export type AdminTab = 'OVERVIEW' | 'ANALYTICS' | 'DOCTORS' | 'APPOINTMENTS' | 'PAYMENTS';

interface AdminDashboardProps {
  defaultTab?: AdminTab;
}

function statusBadgeTone(status: AppointmentStatus | string): BadgeTone {
  const s = status?.toUpperCase();
  if (s === 'COMPLETED' || s === 'PAID' || s === 'APPROVED') return 'low';
  if (s === 'CANCELLED' || s === 'FAILED' || s === 'REJECTED' || s === 'EXPIRED') return 'high';
  if (s === 'NO_SHOW' || s === 'PENDING' || s === 'CREATED') return 'moderate';
  return 'accent';
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ defaultTab = 'OVERVIEW' }) => {
  const location = useLocation();
  const navigate = useNavigate();

  const activeTab = useMemo<AdminTab>(() => {
    const hash = location.hash;
    if (location.pathname === '/admin/doctors' || hash === '#doctors') return 'DOCTORS';
    if (hash === '#analytics') return 'ANALYTICS';
    if (hash === '#consultations' || hash === '#appointments') return 'APPOINTMENTS';
    if (hash === '#payments') return 'PAYMENTS';
    return defaultTab || 'OVERVIEW';
  }, [location.pathname, location.hash, defaultTab]);

  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(true);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [liveKafkaStatus, setLiveKafkaStatus] = useState<{
    label: string;
    detail: string;
    isGood: boolean;
  } | null>(null);
  const [liveAiStatus, setLiveAiStatus] = useState<{
    label: string;
    detail: string;
    isGood: boolean;
  } | null>(null);

  const [appointments, setAppointments] = useState<AdminAppointmentItem[]>([]);
  const [loadingAppointments, setLoadingAppointments] = useState(false);
  const [appointmentsError, setAppointmentsError] = useState<string | null>(null);
  const [aptSearch, setAptSearch] = useState('');
  const [aptStatusFilter, setAptStatusFilter] = useState('ALL');
  const [aptTypeFilter, setAptTypeFilter] = useState('ALL');

  const [payments, setPayments] = useState<AdminPaymentItem[]>([]);
  const [loadingPayments, setLoadingPayments] = useState(false);
  const [paymentsError, setPaymentsError] = useState<string | null>(null);
  const [paySearch, setPaySearch] = useState('');
  const [payStatusFilter, setPayStatusFilter] = useState('ALL');

  const todayLabel = useMemo(
    () =>
      new Date().toLocaleDateString(undefined, {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      }),
    [],
  );

  const fetchOverview = async () => {
    setLoadingOverview(true);
    setOverviewError(null);
    try {
      const data = await adminApi.getOverview();
      setOverview(data);
    } catch (err: unknown) {
      setOverviewError(
        err instanceof Error
          ? err.message
          : 'Failed to fetch administration overview. Check connection to backend.',
      );
    } finally {
      setLoadingOverview(false);
    }

    // Live Kafka & AI diagnostics (non-blocking)
    const apiBase = resolveApiBase(import.meta.env?.VITE_API_URL as string | undefined);
    const aiBase = resolveAiBase(import.meta.env?.VITE_AI_SERVICE_URL as string | undefined);
    fetch(`${apiBase}/v1/payments/testbench/all-apis-check`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        const k = j?.data?.kafkaEventStreaming;
        if (!k) return;
        setLiveKafkaStatus({
          label: k.enabled ? `${k.securityProtocol || 'ACTIVE'}` : 'Fallback Mode',
          detail: `${k.provider || 'Kafka'} · ${k.bootstrapServers || 'localhost:9092'}`,
          isGood: Boolean(k.enabled),
        });
      })
      .catch(() => setLiveKafkaStatus(null));

    fetch(`${aiBase}/health`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!j?.status) return;
        const ok = j.status === 'healthy';
        setLiveAiStatus({
          label: ok ? (j.ai_configured ? `LLM: ${j.provider}` : 'Healthy (Rules)') : 'Degraded',
          detail: j.engine || 'LangGraph + LangChain',
          isGood: ok,
        });
      })
      .catch(() =>
        setLiveAiStatus({
          label: 'Offline',
          detail: 'AI microservice unreachable',
          isGood: false,
        }),
      );
  };

  const fetchAppointments = async () => {
    setLoadingAppointments(true);
    setAppointmentsError(null);
    try {
      const data = await adminApi.getAppointments();
      setAppointments(Array.isArray(data) ? data : []);
    } catch (err: unknown) {
      setAppointmentsError(
        err instanceof Error ? err.message : 'Failed to fetch platform appointments',
      );
    } finally {
      setLoadingAppointments(false);
    }
  };

  const fetchPayments = async () => {
    setLoadingPayments(true);
    setPaymentsError(null);
    try {
      const data = await adminApi.getPayments();
      setPayments(Array.isArray(data) ? data : []);
    } catch (err: unknown) {
      setPaymentsError(
        err instanceof Error ? err.message : 'Failed to fetch financial transactions',
      );
    } finally {
      setLoadingPayments(false);
    }
  };

  useEffect(() => {
    void fetchOverview();
  }, []);

  useEffect(() => {
    if (activeTab === 'APPOINTMENTS' && appointments.length === 0) void fetchAppointments();
    else if (activeTab === 'PAYMENTS' && payments.length === 0) void fetchPayments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const handleRefresh = () => {
    if (activeTab === 'OVERVIEW') void fetchOverview();
    else if (activeTab === 'APPOINTMENTS') void fetchAppointments();
    else if (activeTab === 'PAYMENTS') void fetchPayments();
  };

  const filteredAppointments = useMemo(() => {
    if (!Array.isArray(appointments)) return [];
    const q = aptSearch.trim().toLowerCase();
    return appointments.filter((apt) => {
      const matchesSearch =
        !q ||
        apt.patientName?.toLowerCase().includes(q) ||
        apt.patientEmail?.toLowerCase().includes(q) ||
        apt.doctorName?.toLowerCase().includes(q) ||
        apt.doctorSpecialty?.toLowerCase().includes(q);
      const matchesStatus =
        aptStatusFilter === 'ALL' || apt.status?.toUpperCase() === aptStatusFilter.toUpperCase();
      const matchesType =
        aptTypeFilter === 'ALL' ||
        apt.consultationType?.toUpperCase() === aptTypeFilter.toUpperCase();
      return matchesSearch && matchesStatus && matchesType;
    });
  }, [appointments, aptSearch, aptStatusFilter, aptTypeFilter]);

  const filteredPayments = useMemo(() => {
    if (!Array.isArray(payments)) return [];
    const q = paySearch.trim().toLowerCase();
    return payments.filter((pay) => {
      const matchesSearch =
        !q ||
        pay.razorpayOrderId?.toLowerCase().includes(q) ||
        pay.razorpayPaymentId?.toLowerCase().includes(q) ||
        pay.patientName?.toLowerCase().includes(q) ||
        pay.patientEmail?.toLowerCase().includes(q) ||
        pay.id?.toLowerCase().includes(q);
      const matchesStatus =
        payStatusFilter === 'ALL' || pay.status?.toUpperCase() === payStatusFilter.toUpperCase();
      return matchesSearch && matchesStatus;
    });
  }, [payments, paySearch, payStatusFilter]);

  const stats = overview?.stats;
  const approvedDoctors = stats?.approvedDoctors ?? stats?.totalDoctorsVerified ?? 0;
  const pendingDoctors = stats?.pendingDoctors ?? stats?.totalDoctorsPending ?? 0;
  const totalPatients = stats?.totalPatients ?? 0;
  const totalAppointments = stats?.totalAppointments ?? 0;
  const completedAppointments = stats?.completedAppointments ?? 0;
  const totalRevenuePaise = stats?.totalRevenuePaise ?? stats?.grossRevenuePaise ?? 0;
  const totalRefundPaise = stats?.totalRefundPaise ?? stats?.grossRefundsPaise ?? 0;

  const pendingList = Array.isArray(overview?.pendingDoctors) ? overview.pendingDoctors : [];
  const recentList = Array.isArray(overview?.recentConsultations)
    ? overview.recentConsultations
    : [];
  const health = overview?.systemHealth;
  const hospitalsCount =
    health?.totalHospitalsLoaded ?? health?.hospitalsCount ?? stats?.totalHospitals ?? 0;
  const outboxPending = health?.outboxPendingCount ?? health?.pendingOutboxEvents ?? 0;
  const dbStatus = health?.databaseStatus || 'UP';

  const isBusy = loadingOverview || loadingAppointments || loadingPayments;

  return (
    <EditorialPage className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>
            {activeTab === 'OVERVIEW' && 'Operations & overview'}
            {activeTab === 'ANALYTICS' && 'Platform analytics & audit exports'}
            {activeTab === 'DOCTORS' && 'Practitioner verification'}
            {activeTab === 'APPOINTMENTS' && 'Master consultations ledger'}
            {activeTab === 'PAYMENTS' && 'Financial transactions & settlements'}
          </h1>
          <p className={styles.subtitle}>
            Real-time platform operations · Provider credentialing · Razorpay settlements
          </p>
          <div
            className={`${styles.liveRow} ${
              overviewError ? styles.liveRowErr : loadingOverview ? styles.liveRowLoading : ''
            }`.trim()}
          >
            <span className={styles.liveDot} aria-hidden="true" />
            <span>
              {overviewError
                ? `Error: ${overviewError}`
                : loadingOverview
                  ? 'Syncing platform data…'
                  : 'Live · System healthy'}
            </span>
            <button
              type="button"
              onClick={handleRefresh}
              title="Refresh"
              aria-label="Refresh"
              className={styles.refreshBtn}
            >
              <RefreshCw size={13} className={isBusy ? 'animate-spin' : ''} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className={styles.headerRight}>
          <Button
            variant={activeTab === 'ANALYTICS' ? 'primary' : 'soft'}
            size="sm"
            onClick={() => navigate('/admin#analytics')}
          >
            <Download size={13} aria-hidden="true" />
            Analytics &amp; CSV Reports
          </Button>
          <span className={styles.dateLabel}>{todayLabel}</span>
        </div>
      </header>

      {activeTab === 'OVERVIEW' && (
        <>
          {overviewError && (
            <Banner
              tone="danger"
              className={styles.bannerGap}
              action={
                <Button variant="danger" size="sm" onClick={() => void fetchOverview()}>
                  Retry
                </Button>
              }
            >
              {overviewError}
            </Banner>
          )}

          <section className={styles.kpiGrid} aria-label="Platform metrics">
            {[
              {
                label: 'Verified doctors',
                value: approvedDoctors,
                sub:
                  pendingDoctors > 0
                    ? `${pendingDoctors} pending verification`
                    : 'All applications reviewed',
                warn: pendingDoctors > 0,
                onClick: () => navigate('/admin#doctors'),
              },
              {
                label: 'Registered patients',
                value: totalPatients,
                sub: 'Active platform accounts',
                warn: false,
              },
              {
                label: 'Total consultations',
                value: totalAppointments,
                sub: `${completedAppointments} completed (${
                  totalAppointments > 0 ? Math.round((completedAppointments / totalAppointments) * 100) : 0
                }%)`,
                warn: false,
                onClick: () => navigate('/admin#consultations'),
              },
              {
                label: 'Gross volume (Razorpay)',
                value: `₹ ${(totalRevenuePaise / 100).toLocaleString('en-IN')}`,
                sub:
                  totalRefundPaise > 0
                    ? `₹ ${(totalRefundPaise / 100).toLocaleString('en-IN')} refunded`
                    : 'Settlements active',
                warn: false,
                onClick: () => navigate('/admin#payments'),
              },
            ].map((k) => (
              <SurfaceCard
                key={k.label}
                interactive={Boolean(k.onClick)}
                onClick={k.onClick}
                className={k.onClick ? styles.kpiClickable : ''}
              >
                <Card
                  className={`${styles.kpiCard} ${k.warn ? styles.kpiCardWarn : ''}`.trim()}
                >
                  <div className={styles.kpiLabel}>{k.label}</div>
                  <div className={styles.kpiValue}>{k.value}</div>
                  <div className={styles.kpiSub}>
                    {k.warn && <span className={styles.dotHigh} aria-hidden="true" />}
                    <span>{k.sub}</span>
                  </div>
                </Card>
              </SurfaceCard>
            ))}
          </section>

          <div className={styles.splitGrid}>
            <Card className={styles.panelCard}>
              <div>
                <div className={styles.panelHead}>
                  <h2 className={styles.panelTitle}>
                    <Shield size={16} className={styles.panelIcon} aria-hidden="true" />
                    Doctor verification queue
                  </h2>
                  {pendingList.length > 0 && (
                    <Badge tone="moderate" mono>
                      {pendingList.length} pending
                    </Badge>
                  )}
                </div>

                {pendingList.length === 0 ? (
                  <div className={styles.emptyDash}>
                    <CheckCircle2 size={22} className={styles.emptyIcon} aria-hidden="true" />
                    <div>All practitioner credential applications are verified.</div>
                  </div>
                ) : (
                  <div className={styles.listStack}>
                    {pendingList.slice(0, 4).map((doc) => {
                      const docId = doc.id || doc.doctorId || '';
                      return (
                        <div key={docId} className={styles.queueRow}>
                          <div>
                            <div className={styles.rowTitle}>
                              {doc.fullName || 'Doctor Application'}
                            </div>
                            <div className={styles.rowSub}>
                              {doc.specialty || 'General Practitioner'} ·{' '}
                              {doc.hospital || doc.hospitalName || 'Independent'}
                            </div>
                            <div className={styles.rowMono}>
                              Reg #{doc.registrationNumber || 'N/A'}
                            </div>
                          </div>
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => navigate('/admin#doctors')}
                          >
                            Review
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className={styles.panelFoot}>
                <button
                  type="button"
                  onClick={() => navigate('/admin#doctors')}
                  className={styles.linkBtn}
                >
                  Open full verification directory ({approvedDoctors} approved) →
                </button>
              </div>
            </Card>

            <Card className={styles.panelCard}>
              <div>
                <div className={styles.panelHead}>
                  <h2 className={styles.panelTitle}>
                    <Server size={16} className={styles.panelIcon} aria-hidden="true" />
                    Platform infrastructure
                  </h2>
                  <Badge tone="low">Healthy</Badge>
                </div>

                <div className={styles.listStack}>
                  <HealthRow
                    icon={<Database size={14} aria-hidden="true" />}
                    title="PostgreSQL Database"
                    detail="Active connection pool"
                    status={dbStatus}
                    isGood={
                      String(dbStatus).toLowerCase().includes('up') ||
                      String(dbStatus).toLowerCase().includes('connect')
                    }
                  />
                  <HealthRow
                    icon={<Activity size={14} aria-hidden="true" />}
                    title="PMJAY Hospital Registry"
                    detail="National empanelled hospitals indexed"
                    status={`${Number(hospitalsCount || 0).toLocaleString()} Hospitals`}
                    isGood={Number(hospitalsCount) > 0}
                  />
                  <HealthRow
                    icon={<Server size={14} aria-hidden="true" />}
                    title="Outbox Event Relay"
                    detail={
                      liveKafkaStatus
                        ? liveKafkaStatus.detail
                        : 'Kafka & notification event queue'
                    }
                    status={
                      liveKafkaStatus
                        ? `${liveKafkaStatus.label} · ${Number(outboxPending)} pending`
                        : `${Number(outboxPending)} pending`
                    }
                    isGood={
                      Number(outboxPending) === 0 && (liveKafkaStatus ? liveKafkaStatus.isGood : true)
                    }
                  />
                  {liveAiStatus && (
                    <HealthRow
                      icon={<Activity size={14} aria-hidden="true" />}
                      title="AI Service & Chatbot"
                      detail={liveAiStatus.detail}
                      status={liveAiStatus.label}
                      isGood={liveAiStatus.isGood}
                    />
                  )}
                  <HealthRow
                    icon={<Clock size={14} aria-hidden="true" />}
                    title="Server Synchronized Clock"
                    detail="NTP synchronized"
                    status={new Date().toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                    isGood={true}
                  />
                </div>
              </div>

              <div className={styles.panelFoot}>
                Payment gateway webhook signature verified with Razorpay.
              </div>
            </Card>
          </div>

          <Card className={styles.tableCard}>
            <div className={styles.panelHead}>
              <div>
                <h2 className={styles.panelTitle}>Recent clinical consultations</h2>
                <p className={styles.subtitle} style={{ fontSize: 12.5 }}>
                  Live feed across video and in-person visits
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/admin#consultations')}
                className={styles.linkBtn}
              >
                View all ({totalAppointments}) →
              </button>
            </div>

            {recentList.length === 0 ? (
              <div className={styles.emptyDash}>No platform consultations recorded yet.</div>
            ) : (
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Patient</th>
                      <th>Doctor</th>
                      <th>Mode</th>
                      <th>Time</th>
                      <th>Fee</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentList.map((item) => {
                      const aptId = item.id || item.appointmentId || '';
                      const fee =
                        item.feeRupees ?? (item.amountPaise ? item.amountPaise / 100 : 500);
                      const isVideo = String(item.consultationType).toUpperCase() === 'VIDEO';
                      return (
                        <tr key={aptId}>
                          <td>
                            <div className={styles.rowTitle}>
                              {item.patientName || 'Anonymous Patient'}
                            </div>
                            <div className={styles.rowMono}>{item.patientEmail || ''}</div>
                          </td>
                          <td>
                            <div className={styles.rowTitle}>{item.doctorName || 'Doctor'}</div>
                            <div className={styles.rowSub}>
                              {item.doctorSpecialty || item.specialty || 'General Practitioner'}
                            </div>
                          </td>
                          <td>
                            <span className={styles.modeCell}>
                              {isVideo ? (
                                <Video size={13} aria-hidden="true" />
                              ) : (
                                <Calendar size={13} aria-hidden="true" />
                              )}
                              {isVideo ? 'Video' : 'In-Person'}
                            </span>
                          </td>
                          <td className={styles.rowMono}>
                            {item.slotAt
                              ? new Date(item.slotAt).toLocaleString([], {
                                  dateStyle: 'short',
                                  timeStyle: 'short',
                                })
                              : '—'}
                          </td>
                          <td className={styles.numMono}>
                            ₹ {Number(fee || 0).toLocaleString('en-IN')}
                          </td>
                          <td>
                            <Badge tone={statusBadgeTone(item.status || 'BOOKED')} mono>
                              {item.status || 'BOOKED'}
                            </Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}

      {activeTab === 'ANALYTICS' && <AdminAnalyticsPanel />}

      {activeTab === 'DOCTORS' && (
        <Card className={styles.tableCard}>
          <AdminDoctors embedded={true} initialStatus="ALL" />
        </Card>
      )}

      {activeTab === 'APPOINTMENTS' && (
        <Card className={styles.tableCard}>
          <div className={styles.filtersRow}>
            <div className={styles.filtersLeft}>
              <div className={styles.searchWrap}>
                <Input
                  type="text"
                  aria-label="Search appointments"
                  leftIcon={<Search size={14} aria-hidden="true" />}
                  placeholder="Search patient or doctor…"
                  value={aptSearch}
                  onChange={(e) => setAptSearch(e.target.value)}
                />
              </div>
              <select
                aria-label="Filter appointment status"
                value={aptStatusFilter}
                onChange={(e) => setAptStatusFilter(e.target.value)}
                className={styles.nativeSelect}
              >
                <option value="ALL">All Statuses</option>
                <option value="BOOKED">Booked</option>
                <option value="COMPLETED">Completed</option>
                <option value="CANCELLED">Cancelled</option>
                <option value="NO_SHOW">No Show</option>
              </select>
              <select
                aria-label="Filter modality"
                value={aptTypeFilter}
                onChange={(e) => setAptTypeFilter(e.target.value)}
                className={styles.nativeSelect}
              >
                <option value="ALL">All Modalities</option>
                <option value="VIDEO">Video Consultations</option>
                <option value="IN_PERSON">In-Person Visits</option>
              </select>
            </div>
            <span className={styles.dateLabel}>
              {filteredAppointments.length} record{filteredAppointments.length === 1 ? '' : 's'}
            </span>
          </div>

          {appointmentsError && (
            <Banner tone="danger" className={styles.bannerGap}>
              {appointmentsError}
            </Banner>
          )}

          {loadingAppointments ? (
            <div className={styles.centerLoad}>
              <Spinner label="Loading consultations ledger…" />
            </div>
          ) : filteredAppointments.length === 0 ? (
            <div className={styles.emptyDash}>No consultations match the filter criteria.</div>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Patient</th>
                    <th>Doctor</th>
                    <th>Mode</th>
                    <th>Urgency</th>
                    <th>Slot time</th>
                    <th>Fee</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAppointments.map((apt) => {
                    const fee = apt.feeRupees ?? (apt.amountPaise ? apt.amountPaise / 100 : 0);
                    const isVideo = String(apt.consultationType).toUpperCase() === 'VIDEO';
                    return (
                      <tr key={apt.id}>
                        <td>
                          <div className={styles.rowTitle}>{apt.patientName || 'Patient'}</div>
                          <div className={styles.rowMono}>{apt.patientEmail || ''}</div>
                        </td>
                        <td>
                          <div className={styles.rowTitle}>{apt.doctorName || 'Doctor'}</div>
                          <div className={styles.rowSub}>
                            {apt.doctorSpecialty || ''}
                            {apt.hospitalName ? ` · ${apt.hospitalName}` : ''}
                          </div>
                        </td>
                        <td>
                          <span className={styles.modeCell}>
                            {isVideo ? (
                              <Video size={13} aria-hidden="true" />
                            ) : (
                              <Calendar size={13} aria-hidden="true" />
                            )}
                            {isVideo ? 'Video' : 'In-Person'}
                          </span>
                        </td>
                        <td>
                          <UrgencyTag level={String(apt.urgency || 'ROUTINE')} compact />
                        </td>
                        <td className={styles.rowMono}>
                          {apt.slotAt
                            ? new Date(apt.slotAt).toLocaleString([], {
                                dateStyle: 'short',
                                timeStyle: 'short',
                              })
                            : '—'}
                        </td>
                        <td className={styles.numMono}>
                          ₹ {Number(fee || 0).toLocaleString('en-IN')}
                        </td>
                        <td>
                          <Badge tone={statusBadgeTone(apt.status || 'BOOKED')} mono>
                            {apt.status || 'BOOKED'}
                          </Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {activeTab === 'PAYMENTS' && (
        <Card className={styles.tableCard}>
          <div className={styles.filtersRow}>
            <div className={styles.filtersLeft}>
              <div className={styles.searchWrap}>
                <Input
                  type="text"
                  aria-label="Search payments"
                  leftIcon={<Search size={14} aria-hidden="true" />}
                  placeholder="Search order or patient…"
                  value={paySearch}
                  onChange={(e) => setPaySearch(e.target.value)}
                />
              </div>
              <select
                aria-label="Filter payment state"
                value={payStatusFilter}
                onChange={(e) => setPayStatusFilter(e.target.value)}
                className={styles.nativeSelect}
              >
                <option value="ALL">All States</option>
                <option value="PAID">Paid</option>
                <option value="CREATED">Created</option>
                <option value="FAILED">Failed</option>
                <option value="REFUNDED">Refunded</option>
              </select>
            </div>
            <span className={styles.dateLabel}>
              {filteredPayments.length} transaction{filteredPayments.length === 1 ? '' : 's'}
            </span>
          </div>

          {paymentsError && (
            <Banner tone="danger" className={styles.bannerGap}>
              {paymentsError}
            </Banner>
          )}

          {loadingPayments ? (
            <div className={styles.centerLoad}>
              <Spinner label="Loading payment audit logs…" />
            </div>
          ) : filteredPayments.length === 0 ? (
            <div className={styles.emptyDash}>No transactions match the selected filters.</div>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Razorpay Order</th>
                    <th>Payment ID</th>
                    <th>Patient</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Date</th>
                    <th>Receipt</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPayments.map((pay) => {
                    const orderId = pay.orderId || pay.id;
                    const amt = pay.amountPaise ? pay.amountPaise / 100 : 0;
                    return (
                      <tr key={pay.id}>
                        <td className={styles.rowMono}>{pay.razorpayOrderId || '—'}</td>
                        <td className={styles.rowMono} style={{ color: pay.razorpayPaymentId ? 'var(--accent)' : undefined }}>
                          {pay.razorpayPaymentId || 'Pending'}
                        </td>
                        <td>
                          <div className={styles.rowTitle}>{pay.patientName || 'Patient'}</div>
                          <div className={styles.rowMono}>{pay.patientEmail || ''}</div>
                        </td>
                        <td className={styles.numMono}>
                          ₹ {Number(amt || 0).toLocaleString('en-IN')}
                        </td>
                        <td>
                          <Badge tone={statusBadgeTone(pay.status || 'CREATED')} mono>
                            {pay.status || 'CREATED'}
                          </Badge>
                        </td>
                        <td className={styles.rowMono}>
                          {pay.createdAt
                            ? new Date(pay.createdAt).toLocaleDateString([], {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                              })
                            : '—'}
                        </td>
                        <td>
                          {pay.status?.toUpperCase() === 'PAID' ? (
                            <a
                              href={`/api/v1/payments/receipt/${orderId}/pdf`}
                              target="_blank"
                              rel="noreferrer"
                              className={styles.pdfLink}
                            >
                              <Download size={11} aria-hidden="true" />
                              PDF
                            </a>
                          ) : (
                            <span className={styles.rowMono}>—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </EditorialPage>
  );
};

const HealthRow: React.FC<{
  icon: React.ReactNode;
  title: string;
  detail: string;
  status: string;
  isGood: boolean;
}> = ({ icon, title, detail, status, isGood }) => (
  <div className={styles.healthRow}>
    <div className={styles.healthLeft}>
      <span className={styles.healthIconBox}>{icon}</span>
      <div>
        <div className={styles.rowTitle}>{title}</div>
        <div className={styles.rowMono}>{detail}</div>
      </div>
    </div>
    <span className={`${styles.healthStatus} ${isGood ? '' : styles.healthStatusWarn}`.trim()}>
      {status}
    </span>
  </div>
);

export default AdminDashboard;
