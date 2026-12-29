import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowUpRight,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  Hospital as HospitalIcon,
  Loader2,
  Search,
  ShieldCheck,
  Star,
  Stethoscope,
  X,
} from 'lucide-react';
import { DrawerShell, EditorialPage } from '../motion/primitives';
import { CALM_SPRING, PILL_SPRING } from '../motion/springs';
import { Banner, Button, EmptyState, Spinner } from '../ui';
import { doctorsApi, hospitalsApi } from '../services/api';
import { getEnrichedDoctorProfile } from '../utils/doctorProfileEnrichment';
import { getDoctorPortrait, handleDoctorPortraitError } from '../utils/doctorMedia';
import { DoctorPortrait } from './DoctorPortrait';
import type { Doctor, Hospital, Slot } from '../types';
import styles from './DoctorListingPage.module.css';

const SPECIALTY_FILTERS = [
  'All',
  'General Medicine',
  'Cardiology',
  'Dermatology',
  'Pediatrics',
  'Orthopedics',
  'Neurology',
  'Gynecology',
  'ENT',
  'Ophthalmology',
  'Psychiatry',
];

function formatNextSlot(slotAt?: string): string {
  if (!slotAt) return '';
  const d = new Date(slotAt);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === now.toDateString()) return `Today ${time}`;
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  if (d.toDateString() === tomorrow.toDateString()) return `Tomorrow ${time}`;
  return `${d.toLocaleDateString([], { day: 'numeric', month: 'short' })} ${time}`;
}

export const DoctorListingPage: React.FC = () => {
  const navigate = useNavigate();
  const reducedMotion = useReducedMotion();
  const [searchParams, setSearchParams] = useSearchParams();

  const currentSpecialty = searchParams.get('specialty') || '';
  const currentHospitalId = searchParams.get('hospitalId') || '';
  const currentDoctorId = searchParams.get('doctorId') || '';
  const initialQ = searchParams.get('q') || '';

  const [searchQuery, setSearchQuery] = useState(initialQ);
  const [onlineOnly, setOnlineOnly] = useState(false);

  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loadingDoctors, setLoadingDoctors] = useState(false);
  const [doctorsError, setDoctorsError] = useState<string | null>(null);

  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [loadingHospitals, setLoadingHospitals] = useState(false);
  const [hospitalSearchQuery, setHospitalSearchQuery] = useState('');
  const [hospitalDropdownOpen, setHospitalDropdownOpen] = useState(false);
  const [hospitalInputFocused, setHospitalInputFocused] = useState(false);
  const hospitalBoxRef = useRef<HTMLDivElement | null>(null);

  const [selectedDoctor, setSelectedDoctor] = useState<Doctor | null>(null);
  const [doctorSlots, setDoctorSlots] = useState<Slot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);

  useEffect(() => {
    setSearchQuery(searchParams.get('q') || '');
  }, [searchParams]);

  useEffect(() => {
    setHospitalSearchQuery('');
    setHospitalDropdownOpen(false);
    setLoadingDoctors(true);
    setDoctorsError(null);

    doctorsApi
      .list(currentSpecialty || undefined, currentHospitalId || undefined)
      .then((docs) => setDoctors(Array.isArray(docs) ? docs : []))
      .catch((err) => setDoctorsError(err?.message || 'Could not load doctors right now'))
      .finally(() => setLoadingDoctors(false));

    setLoadingHospitals(true);
    hospitalsApi
      .search({ specialty: currentSpecialty || undefined, limit: 30 })
      .then((hList) => setHospitals(Array.isArray(hList) ? hList : []))
      .catch(() => setHospitals([]))
      .finally(() => setLoadingHospitals(false));
  }, [currentSpecialty, currentHospitalId]);

  const loadSlots = (docId: string) => {
    setLoadingSlots(true);
    doctorsApi
      .slots(docId)
      .then((slots) => setDoctorSlots(Array.isArray(slots) ? slots : []))
      .catch(() => setDoctorSlots([]))
      .finally(() => setLoadingSlots(false));
  };

  useEffect(() => {
    if (currentDoctorId) {
      doctorsApi
        .get(currentDoctorId)
        .then((doc) => {
          setSelectedDoctor(doc);
          loadSlots(doc.id);
        })
        .catch(() => {});
    }
  }, [currentDoctorId]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams(searchParams);
    if (searchQuery.trim()) params.set('q', searchQuery.trim());
    else params.delete('q');
    setSearchParams(params);
  };

  const handleSelectSpecialty = (specialty: string) => {
    const params = new URLSearchParams(searchParams);
    params.delete('hospitalId');
    params.delete('doctorId');
    if (specialty === 'All' || !specialty) params.delete('specialty');
    else params.set('specialty', specialty);
    setSearchParams(params);
  };

  const handleSelectHospital = (hospitalId: string) => {
    const params = new URLSearchParams(searchParams);
    if (hospitalId) params.set('hospitalId', hospitalId);
    else params.delete('hospitalId');
    setSearchParams(params);
    setHospitalDropdownOpen(false);
    setHospitalInputFocused(false);
    setHospitalSearchQuery('');
  };

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (hospitalBoxRef.current && !hospitalBoxRef.current.contains(e.target as Node)) {
        setHospitalDropdownOpen(false);
        setHospitalInputFocused(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const handleOpenDoctorProfile = (doc: Doctor) => {
    setSelectedDoctor(doc);
    loadSlots(doc.id);
    const params = new URLSearchParams(searchParams);
    params.set('doctorId', doc.id);
    setSearchParams(params);
  };

  const handleCloseDoctorProfile = () => {
    setSelectedDoctor(null);
    setDoctorSlots([]);
    const params = new URLSearchParams(searchParams);
    params.delete('doctorId');
    setSearchParams(params);
  };

  const handleStartTriageWithDoctor = (doc: Doctor) => {
    navigate(`/book?doctorId=${encodeURIComponent(doc.id)}&specialty=${encodeURIComponent(doc.specialty)}`);
  };

  const displayedDoctors = useMemo(() => {
    let list = doctors;
    if (onlineOnly) {
      list = list.filter((d) => (d.openSlotCount ?? d.nextSlots?.length ?? 0) > 0);
    }
    const q = searchQuery.toLowerCase().trim();
    if (!q) return list;
    return list.filter(
      (d) =>
        d.fullName?.toLowerCase().includes(q) ||
        d.hospital?.toLowerCase().includes(q) ||
        d.specialty?.toLowerCase().includes(q),
    );
  }, [doctors, searchQuery, onlineOnly]);

  const availableHospitals = useMemo(() => {
    const map = new Map<string, { id: string; name: string; city?: string }>();
    hospitals.forEach((h) => {
      if (h.id && h.name) map.set(h.id, { id: h.id, name: h.name, city: h.city });
    });
    doctors.forEach((d) => {
      if (d.hospitalId && d.hospital && !map.has(d.hospitalId)) {
        map.set(d.hospitalId, { id: d.hospitalId, name: d.hospital });
      }
    });
    return Array.from(map.values());
  }, [hospitals, doctors]);

  const selectedHospitalName = useMemo(() => {
    if (!currentHospitalId) return null;
    return availableHospitals.find((h) => h.id === currentHospitalId)?.name ?? 'Selected Hospital';
  }, [availableHospitals, currentHospitalId]);

  const filteredHospitals = useMemo(() => {
    const q = hospitalSearchQuery.trim().toLowerCase();
    if (!q) return availableHospitals;
    return availableHospitals.filter(
      (h) => h.name.toLowerCase().includes(q) || (h.city && h.city.toLowerCase().includes(q)),
    );
  }, [availableHospitals, hospitalSearchQuery]);

  const activeSpecialtyLabel = currentSpecialty || 'All';

  const onlineCount = useMemo(
    () => doctors.filter((d) => (d.openSlotCount ?? d.nextSlots?.length ?? 0) > 0).length,
    [doctors],
  );

  return (
    <EditorialPage className={styles.page}>
      {/* ================= 1. MINIMAL EDITORIAL INTRO ================= */}
      <header className={styles.intro}>
        <div>
          <h1 className={styles.title}>
            {currentSpecialty ? `${currentSpecialty} specialists` : 'Specialists, ready when you are'}
          </h1>
          <p className={styles.subtitle}>
            {loadingDoctors
              ? 'Loading verified physicians…'
              : `${displayedDoctors.length} verified physician${displayedDoctors.length === 1 ? '' : 's'} · ${onlineCount} online now`}
          </p>
        </div>
      </header>

      {/* ================= 2. STICKY FROSTED COMMAND STRIP ================= */}
      <div className={styles.stickyControls}>
        <div className={styles.commandDock}>
          <form onSubmit={handleSearchSubmit} className={styles.searchGroup}>
            <Search size={15} className={styles.searchIcon} aria-hidden="true" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search doctor or hospital..."
              aria-label="Search Doctor"
              className={styles.searchInput}
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                className={styles.clearBtn}
                onClick={() => setSearchQuery('')}
              >
                <X size={13} aria-hidden="true" />
              </button>
            )}
          </form>

          <span className={styles.dockDivider} aria-hidden="true" />

          <button
            type="button"
            onClick={() => setOnlineOnly((prev) => !prev)}
            aria-pressed={onlineOnly}
            className={`${styles.onlinePill} ${onlineOnly ? styles.onlinePillActive : ''}`.trim()}
          >
            <span className={styles.onlineDot} aria-hidden="true" />
            <span>Online</span>
          </button>

          <span className={styles.dockDivider} aria-hidden="true" />

          <div
            ref={hospitalBoxRef}
            className={styles.hospitalWrap}
            onMouseEnter={() => {
              if (!loadingHospitals && availableHospitals.length > 0) setHospitalDropdownOpen(true);
            }}
            onMouseLeave={() => {
              if (!hospitalInputFocused) setHospitalDropdownOpen(false);
            }}
          >
            <div className={styles.hospitalTrigger}>
              <HospitalIcon size={14} className={styles.hospitalIcon} aria-hidden="true" />
              <input
                type="text"
                value={hospitalSearchQuery}
                onFocus={() => {
                  setHospitalInputFocused(true);
                  if (!loadingHospitals && availableHospitals.length > 0) setHospitalDropdownOpen(true);
                }}
                onBlur={() => setHospitalInputFocused(false)}
                onChange={(e) => {
                  setHospitalSearchQuery(e.target.value);
                  setHospitalDropdownOpen(true);
                }}
                placeholder={
                  loadingHospitals
                    ? 'Loading…'
                    : availableHospitals.length === 0
                    ? 'All hospitals'
                    : selectedHospitalName || 'All hospitals'
                }
                disabled={loadingHospitals || availableHospitals.length === 0}
                aria-label="Filter by hospital"
                className={styles.hospitalInput}
              />
              {loadingHospitals ? (
                <Loader2 size={13} className={`animate-spin ${styles.hospitalIcon}`} aria-hidden="true" />
              ) : hospitalSearchQuery || currentHospitalId ? (
                <button
                  type="button"
                  aria-label="Clear hospital filter"
                  className={styles.clearBtn}
                  onClick={() => {
                    setHospitalSearchQuery('');
                    if (currentHospitalId) handleSelectHospital('');
                  }}
                >
                  <X size={13} aria-hidden="true" />
                </button>
              ) : (
                <ChevronDown
                  size={14}
                  aria-hidden="true"
                  className={`${styles.chevron} ${hospitalDropdownOpen ? styles.chevronOpen : ''}`.trim()}
                />
              )}
            </div>

            {hospitalDropdownOpen && availableHospitals.length > 0 && (
              <div className={styles.hospitalMenu}>
                {!hospitalSearchQuery.trim() && (
                  <button
                    type="button"
                    onClick={() => handleSelectHospital('')}
                    className={`${styles.hospitalOption} ${!currentHospitalId ? styles.hospitalOptionActive : ''}`.trim()}
                  >
                    <span>All Hospitals ({availableHospitals.length})</span>
                    {!currentHospitalId && <CheckCircle2 size={13} aria-hidden="true" />}
                  </button>
                )}
                {filteredHospitals.length === 0 ? (
                  <div className={styles.hospitalEmpty}>No matching hospitals</div>
                ) : (
                  filteredHospitals.map((h) => {
                    const isSelected = currentHospitalId === h.id;
                    return (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => handleSelectHospital(h.id)}
                        className={`${styles.hospitalOption} ${isSelected ? styles.hospitalOptionActive : ''}`.trim()}
                      >
                        <span className={styles.hospitalOptionLabel}>
                          <Building2 size={13} aria-hidden="true" />
                          <span>
                            {h.name}
                            {h.city ? ` (${h.city})` : ''}
                          </span>
                        </span>
                        {isSelected && <CheckCircle2 size={13} aria-hidden="true" />}
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>

        {/* Sleek Horizontal Specialty Pills */}
        <div className={styles.pillsRow} role="tablist" aria-label="Filter by specialty">
          {SPECIALTY_FILTERS.map((spec) => {
            const active = activeSpecialtyLabel === spec;
            return (
              <button
                key={spec}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelectSpecialty(spec)}
                className={`${styles.filterPill} ${active ? styles.filterPillActive : ''}`.trim()}
              >
                {active && (
                  <motion.span
                    layoutId="doc-specialty-pill"
                    transition={PILL_SPRING}
                    className={styles.filterPillBg}
                    aria-hidden="true"
                  />
                )}
                <span>{spec}</span>
              </button>
            );
          })}
        </div>
      </div>

      {doctorsError && (
        <div className={styles.alertSlot}>
          <Banner tone="danger">{doctorsError}</Banner>
        </div>
      )}

      {/* ================= 3. SCULPTURAL PORTRAIT GALLERY GRID ================= */}
      {loadingDoctors ? (
        <div className={styles.loadingState}>
          <Spinner label={currentSpecialty ? `Finding ${currentSpecialty} doctors…` : 'Loading verified specialists…'} />
        </div>
      ) : displayedDoctors.length === 0 ? (
        <EmptyState
          icon={<Stethoscope size={22} aria-hidden="true" />}
          title="No specialists match these filters"
          description="Try switching to All specialties, turning off Online, or clearing the hospital filter."
          action={
            <Button
              size="sm"
              variant="obsidian"
              onClick={() => {
                setOnlineOnly(false);
                setSearchQuery('');
                setSearchParams(new URLSearchParams());
              }}
            >
              Reset filters
            </Button>
          }
        />
      ) : (
        <div className={styles.galleryGrid}>
          {displayedDoctors.map((doc) => {
            const openSlots = doc.openSlotCount ?? doc.nextSlots?.length ?? 0;
            const isOnline = openSlots > 0;
            const feeDisplay =
              doc.consultationFee != null ? `₹${Number(doc.consultationFee).toFixed(0)}` : '₹500';
            const ratingDisplay = doc.rating != null ? Number(doc.rating).toFixed(1) : '5.0';
            const nextSlotText = formatNextSlot(doc.nextSlots?.[0]?.slotAt);
            const portraitUrl = getDoctorPortrait(doc);

            return (
              <motion.article
                key={doc.id}
                className={styles.lookbookCard}
                onClick={() => handleOpenDoctorProfile(doc)}
                whileHover={reducedMotion ? undefined : { y: -4 }}
                transition={CALM_SPRING}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleOpenDoctorProfile(doc);
                  }
                }}
                aria-label={`View profile for ${doc.fullName}`}
              >
                {/* Top Visual Studio Portrait Stage */}
                <div className={styles.visualStage}>
                  <img
                    src={portraitUrl}
                    alt={doc.fullName}
                    className={styles.portraitImg}
                    loading="lazy"
                    onError={handleDoctorPortraitError(doc)}
                  />

                  {/* Max 2 Minimal Floating Frosted Corner Pills */}
                  {isOnline && (
                    <span className={styles.pillTopLeft}>
                      <span className={styles.pillGreenDot} aria-hidden="true" />
                      Online
                    </span>
                  )}
                  <span className={styles.pillTopRight}>
                    <Star size={11} fill="#F59E0B" color="#F59E0B" aria-hidden="true" />
                    <span>{ratingDisplay}</span>
                  </span>
                </div>

                {/* Calm Typographic Footer */}
                <div className={styles.cardBody}>
                  <h2 className={styles.docName}>{doc.fullName}</h2>
                  <p className={styles.docSub}>
                    {doc.specialty} · {doc.hospital}
                  </p>

                  <div className={styles.cardFooter}>
                    <div className={styles.feeBlock}>
                      <span className={styles.feeVal}>{feeDisplay}</span>
                      {nextSlotText && <span className={styles.nextSlotMeta}>{nextSlotText}</span>}
                    </div>
                    <span className={styles.arrowCircle} aria-hidden="true">
                      <ArrowUpRight size={16} strokeWidth={2.3} />
                    </span>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}

      {/* ================= 4. CANDID EDITORIAL PROFILE SLIDE-OVER ================= */}
      <DrawerShell
        open={Boolean(selectedDoctor)}
        onClose={handleCloseDoctorProfile}
        width={470}
        ariaLabel="Doctor profile"
      >
        {selectedDoctor && (() => {
          const enriched = getEnrichedDoctorProfile(selectedDoctor);
          return (
            <div className={styles.drawerInner}>
              <div className={styles.drawerHero}>
                <div className={styles.drawerHeroTop}>
                  <DoctorPortrait
                    id={selectedDoctor.id}
                    fullName={selectedDoctor.fullName}
                    avatarUrl={selectedDoctor.avatarUrl}
                    size={64}
                  />
                  <button
                    type="button"
                    aria-label="Close profile"
                    onClick={handleCloseDoctorProfile}
                    className={styles.drawerClose}
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                </div>

                <div>
                  <h2 className={styles.drawerName}>{selectedDoctor.fullName}</h2>
                  <p className={styles.drawerSpec}>
                    {selectedDoctor.specialty} · {enriched.hospital}
                  </p>
                </div>

                <div className={styles.drawerMetaLine}>
                  <span>★ {selectedDoctor.rating != null ? Number(selectedDoctor.rating).toFixed(1) : '5.0'}</span>
                  <span>·</span>
                  <span>{selectedDoctor.yearsExperience != null ? `${selectedDoctor.yearsExperience} yrs exp` : 'Licensed'}</span>
                  <span>·</span>
                  <span>₹{selectedDoctor.consultationFee != null ? Number(selectedDoctor.consultationFee).toFixed(0) : '500'}</span>
                </div>
              </div>

              <div className={styles.drawerBody}>
                <section className={styles.drawerSection}>
                  <div className={styles.drawerLabel}>About</div>
                  <p className={styles.drawerText}>{enriched.about}</p>
                </section>

                <section className={styles.drawerSection}>
                  <div className={styles.drawerLabel}>Areas of care</div>
                  <div className={styles.focusTagWrap}>
                    {enriched.areasOfCare.map((tag) => (
                      <span key={tag} className={styles.focusTag}>
                        {tag}
                      </span>
                    ))}
                  </div>
                </section>

                <section className={styles.drawerSection}>
                  <div className={styles.drawerLabel}>Practice snapshot</div>
                  <div className={styles.snapshotRows}>
                    <div className={styles.snapshotRow}>
                      <span className={styles.snapshotKey}>Hospital / Clinic</span>
                      <span className={styles.snapshotVal}>{enriched.hospital}</span>
                    </div>
                    <div className={styles.snapshotRow}>
                      <span className={styles.snapshotKey}>Consultation formats</span>
                      <span className={styles.snapshotVal}>{enriched.formats}</span>
                    </div>
                    <div className={styles.snapshotRow}>
                      <span className={styles.snapshotKey}>Languages spoken</span>
                      <span className={styles.snapshotVal}>{enriched.languages}</span>
                    </div>
                    <div className={styles.snapshotRow}>
                      <span className={styles.snapshotKey}>Verification</span>
                      <span className={styles.snapshotVerified}>
                        <ShieldCheck size={13} aria-hidden="true" />
                        {enriched.verification}
                      </span>
                    </div>
                  </div>
                </section>

                <section className={styles.drawerSection}>
                  <div className={styles.drawerLabel}>How your visit works</div>
                  <p className={styles.drawerGuide}>{enriched.visitNote}</p>
                </section>

                <section className={styles.drawerSection}>
                  <div className={styles.drawerLabel}>
                    <Clock size={12} aria-hidden="true" />
                    <span>Next open windows</span>
                  </div>
                  {loadingSlots ? (
                    <Spinner label="Checking schedule…" />
                  ) : doctorSlots.length === 0 ? (
                    <p className={styles.drawerMuted}>
                      No open windows today. Start triage to inspect upcoming dates during booking.
                    </p>
                  ) : (
                    <>
                      <div className={styles.drawerSlotsWrap}>
                        {doctorSlots.slice(0, 6).map((s) => (
                          <span key={s.id} className={styles.drawerSlotPill}>
                            {new Date(s.slotAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        ))}
                      </div>
                      <p className={styles.drawerMuted}>
                        Exact slot selection happens right after AI triage.
                      </p>
                    </>
                  )}
                </section>
              </div>

              <div className={styles.drawerFoot}>
                <Button
                  fullWidth
                  size="lg"
                  variant="obsidian"
                  onClick={() => handleStartTriageWithDoctor(selectedDoctor)}
                >
                  <Calendar size={15} aria-hidden="true" />
                  <span>Start Triage with {selectedDoctor.fullName.replace(/,.*$/, '')}</span>
                  <ArrowUpRight size={14} strokeWidth={2.4} aria-hidden="true" />
                </Button>
              </div>
            </div>
          );
        })()}
      </DrawerShell>
    </EditorialPage>
  );
};

export default DoctorListingPage;
