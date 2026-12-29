import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  ClipboardCheck,
  Loader2,
  LogIn,
  MapPin,
  Search,
  ShieldCheck,
  Star,
  UserPlus,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { DoctorReview, Hospital } from '../types';
import { publicHospitalsApi, reviewsApi } from '../services/api';
import { EditorialPage, ModalShell } from '../motion/primitives';
import { Badge, Button, UrgencyTag } from '../ui';
import { FADE_FAST, GENTLE_EASE, TACTILE_SPRING } from '../motion/springs';
import heroRunnerImg from '../assets/hero-runner.jpg';
import storyRidgeImg from '../assets/story-ridge.jpg';
import storyCoastalImg from '../assets/story-coastal.jpg';
import BodyMapHero from './BodyMapHero';
import SpecialtyGrid from './SpecialtyGrid';
import styles from './LandingPage.module.css';

interface LandingPageProps {
  onSelectDoctor?: (doctorName: string) => void;
  onBookSpecialty?: (specialtyOrTarget: string) => void;
  onGetCare?: (targetUrl?: string) => void;
  onSignIn?: () => void;
}

const CITY_OPTIONS = [
  'All India',
  'Ahmedabad',
  'Gandhinagar',
  'Mumbai',
  'Delhi',
  'Bengaluru Urban',
  'Pune',
  'Chennai',
];

const PARTNER_NAMES = [
  'Apollo',
  'Lilavati',
  'Kokilaben',
  'Asian Heart',
  'Fortis',
  'Manipal',
  'Max Healthcare',
];

export const LandingPage: React.FC<LandingPageProps> = ({
  onBookSpecialty,
  onGetCare,
}) => {
  const navigate = useNavigate();
  const reducedMotion = useReducedMotion();
  const [city, setCity] = useState('Ahmedabad');
  const [searchQuery, setSearchQuery] = useState('');

  const [results, setResults] = useState<Hospital[]>([]);
  const [showResults, setShowResults] = useState(false);
  const [searching, setSearching] = useState(false);
  const [preview, setPreview] = useState<Hospital | null>(null);
  const [reviews, setReviews] = useState<DoctorReview[]>([]);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  const heroRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const parallaxY = useTransform(scrollYProgress, [0, 1], ['0%', '10%']);

  useEffect(() => {
    reviewsApi
      .landing(4)
      .then((data) => {
        if (data && data.length) setReviews(data);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setShowResults(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const q = searchQuery.trim();
    if (!q) {
      setResults([]);
      setShowResults(false);
      setSearching(false);
      return;
    }
    const cityParam = city && city !== 'All India' ? city : undefined;
    setSearching(true);
    debounceRef.current = setTimeout(() => {
      publicHospitalsApi
        .search({ q, city: cityParam, limit: 8 })
        .then((list) => {
          setResults(list);
          setShowResults(true);
        })
        .catch(() => setResults([]))
        .finally(() => setSearching(false));
    }, 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [searchQuery, city]);

  const goToAuth = (mode: 'login' | 'signup', nextPath?: string) => {
    const nextParam = nextPath ? `?next=${encodeURIComponent(nextPath)}` : '';
    navigate(`/${mode}${nextParam}`);
  };

  const scrollToHowItWorks = () => {
    document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' });
  };

  const storyPhotos = [storyRidgeImg, storyCoastalImg];

  return (
    <EditorialPage className={styles.page}>
      {/* ============ FULL-BLEED CANDID ATMOSPHERIC HERO ============ */}
      <section ref={heroRef} className={styles.hero}>
        <div className={styles.heroMediaWrap} aria-hidden="true">
          <motion.img
            src={heroRunnerImg}
            alt=""
            className={styles.heroBgImg}
            style={reducedMotion ? undefined : { y: parallaxY }}
          />
          <div className={styles.heroScrim} />
        </div>

        <div className={styles.heroInner}>
          <motion.div
            className={styles.heroMainBlock}
            initial={reducedMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: GENTLE_EASE }}
          >
            <h1 className={styles.heroTitle}>
              See a doctor before your symptom gets worse
            </h1>

            <div className={styles.heroBtnRow}>
              <button
                type="button"
                onClick={() => onGetCare?.('/book')}
                className={styles.heroWhitePill}
              >
                Check Symptoms
              </button>
              <button
                type="button"
                onClick={() => navigate('/doctors')}
                className={styles.heroGlassPill}
              >
                Explore Doctors
              </button>
            </div>
          </motion.div>

          <motion.div
            className={styles.heroBottomRow}
            initial={reducedMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.12, ease: GENTLE_EASE }}
          >
            <p className={styles.heroSubtitle}>
              VitaFlow turns plain-language symptoms into clear urgency guidance, matching you with verified physicians and keeping your visit summary in one place.
            </p>

            <button
              type="button"
              onClick={scrollToHowItWorks}
              className={styles.heroFloatCard}
            >
              <div className={styles.heroFloatSteps} aria-hidden="true">
                <span>Describe</span>
                <span className={styles.heroFloatDotLine} />
                <span>Assess</span>
                <span className={styles.heroFloatDotLine} />
                <span>Consult</span>
              </div>
              <div className={styles.heroFloatFoot}>
                <div>
                  <div className={styles.heroFloatTitle}>How AI Triage works</div>
                  <div className={styles.heroFloatSub}>See the 3-step care flow</div>
                </div>
                <span className={styles.heroFloatArrow} aria-hidden="true">
                  <ArrowRight size={15} />
                </span>
              </div>
            </button>
          </motion.div>
        </div>
      </section>

      {/* ============ MONOCHROME PARTNER BAR + HOSPITAL LOOKUP ============ */}
      <section className={styles.trustSection}>
        <div className={styles.trustInner}>
          <p className={styles.trustCaption}>
            Connected with verified clinicians and partner hospitals across India
          </p>

          <div className={styles.logoMarqueeWrap} aria-label="Partner hospital network">
            <div className={styles.logoRow}>
              {[...PARTNER_NAMES, ...PARTNER_NAMES].map((name, i) => (
                <span key={`${name}-${i}`} className={styles.logoWord} aria-hidden={i >= PARTNER_NAMES.length}>
                  {name}
                </span>
              ))}
            </div>
          </div>

          <div ref={searchContainerRef} className={styles.searchBlock}>
            <div className={styles.searchBar}>
              <div className={styles.cityCol}>
                <MapPin size={14} className={styles.cityIcon} aria-hidden="true" />
                <select
                  aria-label="Select city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className={styles.citySelect}
                >
                  {CITY_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className={styles.queryCol}>
                <Search size={15} className={styles.queryIcon} aria-hidden="true" />
                <input
                  type="text"
                  placeholder="Apollo, Lilavati, Kokilaben..."
                  aria-label="Search partner hospital"
                  value={searchQuery}
                  onChange={(e) => {
                    const v = e.target.value;
                    setSearchQuery(v);
                    if (!v.trim()) {
                      setShowResults(false);
                      setResults([]);
                    }
                  }}
                  onFocus={() => {
                    if (searchQuery.trim() && results.length) setShowResults(true);
                  }}
                  className={styles.queryInput}
                />
                {searching && (
                  <Loader2 size={14} className={`animate-spin ${styles.spinnerIcon}`} aria-hidden="true" />
                )}
              </div>
            </div>

            <AnimatePresence>
              {showResults && searchQuery.trim() && results.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 6 }}
                  transition={FADE_FAST}
                  className={styles.resultsMenu}
                >
                  {results.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      className={styles.resultItem}
                      onClick={() => {
                        setPreview(h);
                        setShowResults(false);
                      }}
                    >
                      <div className={styles.resultName}>{h.name}</div>
                      <div className={styles.resultMeta}>
                        {[h.city, h.state].filter(Boolean).join(', ') || 'Location unknown'}
                        {h.specialties.length > 0 && (
                          <>
                            {' '}
                            &middot; {h.specialties.length} specialt{h.specialties.length === 1 ? 'y' : 'ies'}
                          </>
                        )}
                      </div>
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>

            {showResults && !searching && results.length === 0 && searchQuery.trim() && (
              <div className={styles.noResults}>
                No hospitals match “{searchQuery}” in {city}.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ============ CALM 3-STEP EDITORIAL SHOWCASE ============ */}
      <section id="how-it-works" className={styles.storySection}>
        <div className={styles.storyInner}>
          <motion.div
            className={styles.storyHeader}
            initial={reducedMotion ? false : { opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.45, ease: GENTLE_EASE }}
          >
            <span className={styles.eyebrow}>How it works</span>
            <h2 className={styles.sectionTitleLarge}>
              From symptoms to care, in three steps
            </h2>
          </motion.div>

          <div className={styles.stepRows}>
            {/* Step 1 */}
            <motion.div
              className={styles.stepRow}
              initial={reducedMotion ? false : { opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-80px' }}
              transition={TACTILE_SPRING}
            >
              <div className={styles.stepVisualStage} aria-hidden="true">
                <div className={styles.previewFloatCard}>
                  <div className={styles.previewCardHead}>
                    <span className={styles.previewTinyLabel}>Step 01 · Intake preview</span>
                    <Badge tone="neutral">Sample</Badge>
                  </div>
                  <p className={styles.previewQuoteText}>
                    “Persistent fever with dry cough and fatigue for the past three days.”
                  </p>
                  <div className={styles.previewTagRow}>
                    <span className={styles.previewChip}>Fever · 101.8°F</span>
                    <span className={styles.previewChip}>Dry cough</span>
                    <span className={styles.previewChip}>3 days</span>
                  </div>
                </div>
              </div>

              <div className={styles.stepCopy}>
                <span className={styles.eyebrow}>01 · Guided intake</span>
                <h3 className={styles.stepTitle}>Describe what’s bothering you in plain words</h3>
                <p className={styles.stepBody}>
                  No medical jargon required. Share your symptoms, duration, and severity once—your clinical intake carries straight through so you never repeat yourself.
                </p>
                <button
                  type="button"
                  onClick={() => onGetCare?.('/book')}
                  className={styles.stepPillBtn}
                >
                  <span>Start AI Triage</span>
                  <ArrowUpRight size={14} aria-hidden="true" />
                </button>
              </div>
            </motion.div>

            {/* Step 2 */}
            <motion.div
              className={`${styles.stepRow} ${styles.stepRowReverse}`}
              initial={reducedMotion ? false : { opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-80px' }}
              transition={TACTILE_SPRING}
            >
              <div className={`${styles.stepVisualStage} ${styles.stepVisualAlt}`} aria-hidden="true">
                <div className={styles.previewFloatCard}>
                  <div className={styles.previewCardHead}>
                    <span className={styles.previewTinyLabel}>Step 02 · Advisory verdict</span>
                    <UrgencyTag level="URGENT" compact />
                  </div>
                  <div className={styles.previewVerdictRows}>
                    <div className={styles.previewRow}>
                      <span className={styles.previewRowLabel}>Recommended path</span>
                      <span className={styles.previewRowVal}>Same-day review</span>
                    </div>
                    <div className={styles.previewRow}>
                      <span className={styles.previewRowLabel}>Matched specialty</span>
                      <span className={styles.previewRowVal}>General Medicine</span>
                    </div>
                    <div className={styles.previewRow}>
                      <span className={styles.previewRowLabel}>Oversight</span>
                      <span className={styles.previewRowVal}>Licensed physician</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className={styles.stepCopy}>
                <span className={styles.eyebrow}>02 · Advisory triage</span>
                <h3 className={styles.stepTitle}>Clear urgency guidance before you choose a doctor</h3>
                <p className={styles.stepBody}>
                  AI triage flags whether you need routine care, same-day review, or urgent evaluation, and narrows the directory to verified specialists suited to your concern.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/doctors')}
                  className={`${styles.stepPillBtn} ${styles.stepPillSecondary}`}
                >
                  <span>Explore Doctors</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
              </div>
            </motion.div>

            {/* Step 3 */}
            <motion.div
              className={styles.stepRow}
              initial={reducedMotion ? false : { opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-80px' }}
              transition={TACTILE_SPRING}
            >
              <div className={`${styles.stepVisualStage} ${styles.stepVisualThird}`} aria-hidden="true">
                <div className={styles.previewFloatCard}>
                  <div className={styles.previewCardHead}>
                    <span className={styles.previewTinyLabel}>Step 03 · After your visit</span>
                    <Badge tone="online" dot>
                      Archived
                    </Badge>
                  </div>
                  <div className={styles.previewVerdictRows}>
                    <div className={styles.previewRow}>
                      <span className={styles.previewRowLabel}>Consultation notes</span>
                      <span className={styles.previewRowVal}>Structured summary</span>
                    </div>
                    <div className={styles.previewRow}>
                      <span className={styles.previewRowLabel}>Digital prescription</span>
                      <span className={styles.previewRowVal}>Signed PDF</span>
                    </div>
                    <div className={styles.previewRow}>
                      <span className={styles.previewRowLabel}>Pharmacy fulfillment</span>
                      <span className={styles.previewRowVal}>Integrated store</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className={styles.stepCopy}>
                <span className={styles.eyebrow}>03 · Consult &amp; records</span>
                <h3 className={styles.stepTitle}>Meet privately, then leave with a clear record</h3>
                <p className={styles.stepBody}>
                  After triage, select a real open slot for a video or in-person visit. Completed summaries, signed prescriptions, and follow-up plans stay neatly archived for you.
                </p>
                <button
                  type="button"
                  onClick={() => onGetCare?.('/book')}
                  className={styles.stepPillBtn}
                >
                  <span>Begin Triage &amp; Booking</span>
                  <ArrowUpRight size={14} aria-hidden="true" />
                </button>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ============ OPEN EDGE-TO-EDGE BODY MAP & SPECIALTIES ============ */}
      <section className={styles.discoveryBand}>
        <div className={styles.discoveryInner}>
          <div className={styles.discoveryHeader}>
            <span className={styles.eyebrow}>Optional symptom guide</span>
            <h2 className={styles.sectionTitleLarge}>Point to where it hurts</h2>
          </div>
          <BodyMapHero
            onStartTriage={(hotspotId) => {
              const target = `/book?hotspot=${encodeURIComponent(hotspotId)}`;
              try {
                sessionStorage.setItem('pulsecare_pending_hotspot', hotspotId);
              } catch {
                // ignore
              }
              if (onBookSpecialty) onBookSpecialty(target);
              else if (onGetCare) onGetCare(target);
              else navigate(target);
            }}
            onCustomTriage={(cause) => {
              const target = cause ? `/book?complaint=${encodeURIComponent(cause)}` : '/book';
              try {
                if (cause) sessionStorage.setItem('pulsecare_pending_complaint', cause);
              } catch {
                // ignore
              }
              if (onGetCare) onGetCare(target);
              else navigate(target);
            }}
          />
        </div>
      </section>

      <section id="specialties" className={styles.specialtiesBand}>
        <SpecialtyGrid />
      </section>

      {/* ============ CANDID PHOTOGRAPHIC STORY / REVIEW CARDS ============ */}
      <section id="patient-stories" className={styles.storiesSection}>
        <div className={styles.storiesInner}>
          <div className={styles.storiesHead}>
            <div>
              <span className={styles.eyebrow}>
                {reviews.length > 0 ? 'Verified patient feedback' : 'Designed for calm care'}
              </span>
              <h2 className={styles.sectionTitleLarge}>
                {reviews.length > 0 ? 'Patients who feel heard' : 'Clarity before every visit'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/doctors')}
              className={styles.stepPillBtn}
            >
              <span>Browse Doctors</span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>

          {reviews.length > 0 ? (
            <div className={styles.storiesGrid}>
              {reviews.slice(0, 4).map((rev, idx) => (
                <article key={rev.id} className={styles.storyPhotoCard}>
                  <img
                    src={storyPhotos[idx % storyPhotos.length]}
                    alt=""
                    className={styles.storyCardImg}
                  />
                  <div className={styles.storyCardScrim} aria-hidden="true" />
                  <div className={styles.storyCardContent}>
                    <div className={styles.previewTagRow} aria-label={`${rev.rating} out of 5 stars`}>
                      {[...Array(5)].map((_, i) => (
                        <Star
                          key={i}
                          size={13}
                          color={i < rev.rating ? '#FCD34D' : 'rgba(255,255,255,0.3)'}
                          fill={i < rev.rating ? '#FCD34D' : 'transparent'}
                          aria-hidden="true"
                        />
                      ))}
                    </div>
                    <p className={styles.storyQuote}>
                      “{rev.comment || 'Clear clinical guidance and prompt follow-up.'}”
                    </p>
                    <div className={styles.storyMeta}>
                      <span>
                        {rev.isAnonymous ? 'Verified patient' : rev.patientName || 'Verified patient'}
                      </span>
                      <span>
                        {rev.doctorName ?? 'Consulting physician'}
                        {rev.doctorSpecialty ? ` · ${rev.doctorSpecialty}` : ''}
                      </span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className={styles.storiesGrid}>
              <article className={styles.storyPhotoCard}>
                <img src={storyRidgeImg} alt="" className={styles.storyCardImg} />
                <div className={styles.storyCardScrim} aria-hidden="true" />
                <div className={styles.storyCardContent}>
                  <p className={styles.storyQuote}>
                    “Structured intake before the call means every minute with your physician focuses on care.”
                  </p>
                  <div className={styles.storyMeta}>
                    <span>Guided AI Triage · Advisory only</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onGetCare?.('/book')}
                    className={styles.storyInlineLink}
                  >
                    <span>Start AI Triage</span>
                    <ArrowUpRight size={13} aria-hidden="true" />
                  </button>
                </div>
              </article>

              <article className={styles.storyPhotoCard}>
                <img src={storyCoastalImg} alt="" className={styles.storyCardImg} />
                <div className={styles.storyCardScrim} aria-hidden="true" />
                <div className={styles.storyCardContent}>
                  <p className={styles.storyQuote}>
                    “Visit summaries, signed prescriptions, and follow-up plans stay organized long after the call ends.”
                  </p>
                  <div className={styles.storyMeta}>
                    <span>Encrypted Records &amp; Verified Pharmacy</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/store')}
                    className={styles.storyInlineLink}
                  >
                    <span>Visit Pharmacy Store</span>
                    <ArrowUpRight size={13} aria-hidden="true" />
                  </button>
                </div>
              </article>
            </div>
          )}
        </div>
      </section>

      {/* ============ HOSPITAL PREVIEW MODAL ============ */}
      <ModalShell open={Boolean(preview)} onClose={() => setPreview(null)} maxWidth={540} ariaLabel="Hospital details">
        {preview && (
          <div className={styles.modalBody}>
            <div className={styles.modalHeader}>
              <div className={styles.modalTitleWrap}>
                <span className={styles.modalIconBox} aria-hidden="true">
                  <Building2 size={18} />
                </span>
                <div>
                  <h2 className={styles.modalTitle}>{preview.name}</h2>
                  <div className={styles.modalLocation}>
                    <MapPin size={12} aria-hidden="true" />
                    <span>{[preview.city, preview.state].filter(Boolean).join(', ') || 'Location unknown'}</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setPreview(null)}
                className={styles.modalCloseBtn}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            {preview.address && (
              <p className={styles.resultMeta}>
                {preview.address}
                {preview.pincode ? ` — ${preview.pincode}` : ''}
              </p>
            )}

            <div>
              <div className={styles.previewSectionLabel}>
                Available specialties ({preview.specialties.length})
              </div>
              {preview.specialties.length === 0 ? (
                <div className={styles.modalEmptySpec}>
                  <p>
                    Specialty details are not published for this hospital in the directory. You can still match with a doctor through guided symptom triage after signing in.
                  </p>
                </div>
              ) : (
                <div className={styles.specList}>
                  {preview.specialties.map((s) => (
                    <span key={s} className={styles.specTag}>
                      {s}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className={styles.modalCtaBox}>
              <div className={styles.modalCtaTitle}>Sign in to start triage at this hospital</div>
              <p className={styles.modalCtaText}>
                Create or sign in to your account to run AI triage and book an open slot.
              </p>
              <div className={styles.modalCtaRow}>
                <Button variant="secondary" size="sm" onClick={() => goToAuth('login', `/hospitals/${preview.id}`)}>
                  <LogIn size={14} aria-hidden="true" />
                  <span>Log in</span>
                </Button>
                <Button variant="obsidian" size="sm" onClick={() => goToAuth('signup', `/hospitals/${preview.id}`)}>
                  <UserPlus size={14} aria-hidden="true" />
                  <span>Sign up</span>
                </Button>
              </div>
            </div>
          </div>
        )}
      </ModalShell>

      {/* ============ MINIMAL FOOTER ============ */}
      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <div className={styles.footerGrid}>
            <div>
              <div className={styles.footerBrandRow}>
                <span className={styles.footerLogoDot} aria-hidden="true">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M2 12h4l3-7 4 14 3-7h6"
                      stroke="currentColor"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
                <span className={styles.footerBrand}>vitaflow</span>
              </div>
              <p className={styles.footerTagline}>
                Calm, guided telehealth triage, video consultations, and verified prescription care.
              </p>
            </div>

            <div>
              <div className={styles.footerHeading}>For patients</div>
              <div className={styles.footerLinks}>
                <button type="button" className={styles.footerLinkBtn} onClick={() => onGetCare?.('/book')}>
                  Start AI Triage
                </button>
                <button type="button" className={styles.footerLinkBtn} onClick={() => navigate('/doctors')}>
                  Explore Doctors
                </button>
                <button type="button" className={styles.footerLinkBtn} onClick={() => navigate('/store')}>
                  Pharmacy Store
                </button>
                <button type="button" className={styles.footerLinkBtn} onClick={() => onGetCare?.('/appointments')}>
                  My Visits
                </button>
              </div>
            </div>

            <div>
              <div className={styles.footerHeading}>Platform</div>
              <div className={styles.footerLinks}>
                <button type="button" className={styles.footerLinkBtn} onClick={scrollToHowItWorks}>
                  How it works
                </button>
                <button
                  type="button"
                  className={styles.footerLinkBtn}
                  onClick={() => document.getElementById('specialties')?.scrollIntoView({ behavior: 'smooth' })}
                >
                  Specialties
                </button>
                <button
                  type="button"
                  className={styles.footerLinkBtn}
                  onClick={() => onGetCare?.('/patient/records')}
                >
                  Medical Records
                </button>
              </div>
            </div>

            <div>
              <div className={styles.footerHeading}>Clinical governance</div>
              <div className={styles.footerLinks}>
                <span>Advisory AI only</span>
                <span>Clinician-verified care</span>
                <span>Encrypted records</span>
                <span>Emergency: 108 / 112</span>
              </div>
            </div>
          </div>

          <div className={styles.footerBottom}>
            <span>&copy; 2026 VitaFlow Health. All rights reserved.</span>
            <span className={styles.footerShield}>
              <ShieldCheck size={13} aria-hidden="true" />
              <ClipboardCheck size={13} aria-hidden="true" />
              Advisory AI &middot; Reviewed by licensed physicians
            </span>
          </div>
        </div>
      </footer>
    </EditorialPage>
  );
};
