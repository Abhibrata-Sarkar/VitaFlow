import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react';
import { AlertTriangle, ArrowRight, Search } from 'lucide-react';
import { Button } from '../ui';
import { GENTLE_EASE } from '../motion/springs';
import styles from './BodyMapHero.module.css';

export type HotspotId =
  | 'head' | 'mental' | 'chest' | 'abdomen' | 'joints' | 'skin' | 'reproductive'
  | 'knee' | 'ankle'
  | 'neck_back' | 'upper_back' | 'lower_back' | 'hips_back' | 'calf';

export interface Hotspot {
  id: HotspotId;
  view: 'front' | 'back';
  label: string;
  specialties: string[];
  commonConditions: string[];
  triageHint: string;
  /** Position in a 420x640 virtual viewBox (matches both anatomy images at 2:3). */
  x: number;
  y: number;
  /** Mental-health hotspot shows a soft halo. */
  glow?: boolean;
}

const HOTSPOTS: Hotspot[] = [
  // FRONT
  { id: 'head',         view: 'front', label: 'Head & neurological',    specialties: ['Neurology', 'ENT'],                     commonConditions: ['Migraine', 'Dizziness', 'Sinus pain'],               triageHint: 'Headaches, dizziness, hearing or sinus trouble.',          x: 210, y: 60  },
  { id: 'mental',       view: 'front', label: 'Mental health',          specialties: ['Psychiatry', 'Psychology'],             commonConditions: ['Anxiety', 'Low mood', 'Sleep issues'],               triageHint: 'Mood, anxiety, sleep, focus — talk to someone trained.',   x: 232, y: 42, glow: true },
  { id: 'chest',        view: 'front', label: 'Chest & heart',          specialties: ['Cardiology', 'Pulmonology'],            commonConditions: ['Chest pain', 'Palpitations', 'Shortness of breath'], triageHint: 'Pressure, breathlessness or irregular heartbeat.',         x: 213, y: 150 },
  { id: 'abdomen',      view: 'front', label: 'Stomach & digestion',    specialties: ['Gastroenterology', 'General Medicine'], commonConditions: ['Acidity', 'Abdominal pain', 'Nausea'],               triageHint: 'Belly pain, reflux, bowel changes, nausea.',               x: 210, y: 232 },
  { id: 'joints',       view: 'front', label: 'Bones & joints',         specialties: ['Orthopedics', 'Rheumatology'],          commonConditions: ['Joint pain', 'Back strain', 'Fractures'],            triageHint: 'Joints, bones, stiffness, old injuries flaring up.',       x: 300, y: 128 },
  { id: 'skin',         view: 'front', label: 'Skin & allergies',       specialties: ['Dermatology'],                          commonConditions: ['Rash', 'Acne', 'Itching'],                           triageHint: 'Rashes, acne, itching, or anything that’s changed.',       x: 330, y: 270 },
  { id: 'reproductive', view: 'front', label: 'Reproductive & urinary', specialties: ['Gynecology', 'Urology'],                commonConditions: ['Routine check-up', 'Infections', 'Pain'],            triageHint: 'Pelvic, urinary, or reproductive health.',                 x: 210, y: 310 },
  { id: 'knee',         view: 'front', label: 'Knees',                  specialties: ['Orthopedics', 'Sports Medicine'],       commonConditions: ['Knee pain', 'Ligament sprain', 'Meniscus tear'],     triageHint: 'Knee pain, swelling, instability, old sports injuries.',   x: 180, y: 440 },
  { id: 'ankle',        view: 'front', label: 'Ankles & feet',          specialties: ['Orthopedics', 'Podiatry'],              commonConditions: ['Ankle sprain', 'Plantar fasciitis', 'Fracture'],     triageHint: 'Twisted ankle, foot pain, standing or walking issues.',    x: 240, y: 598 },
  // BACK
  { id: 'neck_back',    view: 'back',  label: 'Neck & upper spine',     specialties: ['Orthopedics', 'Neurology'],             commonConditions: ['Neck stiffness', 'Tension headache', 'Pinched nerve'], triageHint: 'Stiffness, cricks, nerve pain from the neck.',           x: 210, y: 100 },
  { id: 'upper_back',   view: 'back',  label: 'Upper back & shoulders', specialties: ['Orthopedics', 'Physiotherapy'],         commonConditions: ['Muscle knots', 'Posture pain', 'Frozen shoulder'],   triageHint: 'Tight shoulders, desk posture, blade pain.',               x: 210, y: 170 },
  { id: 'lower_back',   view: 'back',  label: 'Lower back & spine',     specialties: ['Orthopedics', 'Neurology'],             commonConditions: ['Lower back pain', 'Sciatica', 'Disc issues'],        triageHint: 'Lumbar pain, sciatica, nerve pain down the legs.',         x: 210, y: 258 },
  { id: 'hips_back',    view: 'back',  label: 'Hips & glutes',          specialties: ['Orthopedics', 'Physiotherapy'],         commonConditions: ['Hip pain', 'Piriformis', 'Stiffness'],               triageHint: 'Hip joint, glute strain, mobility issues.',                x: 210, y: 310 },
  { id: 'calf',         view: 'back',  label: 'Calves & hamstrings',    specialties: ['Orthopedics', 'Physiotherapy'],         commonConditions: ['Muscle strain', 'Cramps', 'Hamstring pull'],         triageHint: 'Calf or hamstring strain, cramps, back-of-leg pain.',      x: 240, y: 495 },
];

const SYSTEMIC_SUGGESTIONS = [
  'Feeling tired a lot',
  'Fever and chills',
  'Trouble sleeping',
  'Dizzy or off-balance',
  'Rash or itching',
  'Upset stomach',
];

const VB_W = 420;
const VB_H = 640;

export interface BodyMapHeroProps {
  onStartTriage: (hotspotId: HotspotId) => void;
  onCustomTriage?: (causeDescription?: string) => void;
  frontImage?: string;
  backImage?: string;
  hotspots?: Hotspot[];
  className?: string;
  style?: React.CSSProperties;
}

export default function BodyMapHero({
  onStartTriage,
  onCustomTriage,
  frontImage = '/anatomy-front.png',
  backImage = '/anatomy-back.png',
  hotspots = HOTSPOTS,
  className = '',
  style,
}: BodyMapHeroProps) {
  const reduced = useReducedMotion();
  const sectionRef = useRef<HTMLElement>(null);
  const inView = useInView(sectionRef, { margin: '-15% 0px', once: true });
  const [activeIdx, setActiveIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [customCause, setCustomCause] = useState('');
  const resumeTimer = useRef<number | null>(null);

  const [isWide, setIsWide] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 968 : true,
  );

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 968px)');
    const sync = () => setIsWide(mq.matches);
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (reduced || paused) return;
    const cadence = isWide ? 3400 : 4600;
    const id = window.setInterval(() => {
      setActiveIdx((i) => (i + 1) % hotspots.length);
    }, cadence);
    return () => window.clearInterval(id);
  }, [reduced, paused, isWide, hotspots.length]);

  useEffect(() => {
    return () => {
      if (resumeTimer.current) window.clearTimeout(resumeTimer.current);
    };
  }, []);

  const scheduleResume = useCallback(() => {
    if (resumeTimer.current) window.clearTimeout(resumeTimer.current);
    resumeTimer.current = window.setTimeout(() => setPaused(false), 6000);
  }, []);

  const select = useCallback(
    (i: number) => {
      setActiveIdx(i);
      setPaused(true);
      scheduleResume();
    },
    [scheduleResume],
  );

  const onKey = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIdx((i) => (i + 1) % hotspots.length);
        setPaused(true);
        scheduleResume();
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIdx((i) => (i - 1 + hotspots.length) % hotspots.length);
        setPaused(true);
        scheduleResume();
      }
    },
    [hotspots.length, scheduleResume],
  );

  const handleCustomSubmit = (e?: React.FormEvent, customText?: string) => {
    if (e) e.preventDefault();
    const textToSubmit = (customText !== undefined ? customText : customCause).trim();
    try {
      if (textToSubmit) {
        sessionStorage.setItem('pulsecare_pending_complaint', textToSubmit);
      }
    } catch {
      // sessionStorage may be unavailable
    }
    if (onCustomTriage) {
      onCustomTriage(textToSubmit);
    } else {
      onStartTriage('head');
    }
  };

  const active = hotspots[activeIdx];
  const front = useMemo(() => hotspots.filter((h) => h.view === 'front'), [hotspots]);
  const back = useMemo(() => hotspots.filter((h) => h.view === 'back'), [hotspots]);

  return (
    <section ref={sectionRef} className={`${styles.section} ${className}`.trim()} style={style}>
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={inView ? { opacity: 1, y: 0 } : {}}
        transition={{ duration: 0.4, ease: GENTLE_EASE }}
        className={styles.card}
      >
        {/* LEFT: Anatomy figures */}
        <div className={styles.leftCol}>
          <div className={styles.eyebrow}>Where does it hurt?</div>
          <h2 className={styles.heading}>Tap where you feel it. We’ll guide the rest.</h2>
          <p className={styles.lead}>
            Select a region on the front or back view to pre-fill your clinical intake with the most relevant specialty.
          </p>

          <div
            onPointerEnter={() => setPaused(true)}
            onPointerLeave={scheduleResume}
            className={styles.figuresRow}
          >
            <FigureCol
              src={frontImage}
              label="Front"
              viewActive={active.view === 'front'}
              hotspots={front}
              allHotspots={hotspots}
              activeIdx={activeIdx}
              onSelect={select}
              onKey={onKey}
              inView={inView}
              reduced={Boolean(reduced)}
              dotSize={isWide ? 14 : 16}
            />
            <FigureCol
              src={backImage}
              label="Back"
              viewActive={active.view === 'back'}
              hotspots={back}
              allHotspots={hotspots}
              activeIdx={activeIdx}
              onSelect={select}
              onKey={onKey}
              inView={inView}
              reduced={Boolean(reduced)}
              dotSize={isWide ? 14 : 16}
            />
          </div>
        </div>

        {/* RIGHT: Selected region readout */}
        <aside className={styles.detailPanel}>
          <AnimatePresence mode="wait">
            <motion.div
              key={active.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: GENTLE_EASE }}
            >
              <div className={styles.eyebrow}>Selected region</div>
              <h3 className={styles.regionTitle}>{active.label}</h3>
              <p className={styles.regionHint}>{active.triageHint}</p>

              <div className={styles.pillRow}>
                {active.specialties.map((s) => (
                  <span key={s} className={styles.specPill}>
                    {s}
                  </span>
                ))}
              </div>

              <div className={styles.concernsLabel}>Common concerns</div>
              <ul className={styles.concernsList}>
                {active.commonConditions.map((c) => (
                  <li key={c} className={styles.concernItem}>
                    <span className={styles.concernBullet} aria-hidden="true" />
                    <span>{c}</span>
                  </li>
                ))}
              </ul>

              <Button
                onClick={() => {
                  try {
                    sessionStorage.setItem('pulsecare_pending_hotspot', active.id);
                  } catch {
                    // ignore
                  }
                  onStartTriage(active.id);
                }}
              >
                <span>Start triage</span>
                <ArrowRight size={15} aria-hidden="true" />
              </Button>

              <div className={styles.emergencyRow}>
                <AlertTriangle size={14} className={styles.emergencyIcon} aria-hidden="true" />
                <span>
                  Severe symptoms?{' '}
                  <a href="#emergency" className={styles.emergencyLink}>
                    Seek emergency care (108 / 112)
                  </a>
                </span>
              </div>
            </motion.div>
          </AnimatePresence>

          <div className={styles.kbdHint}>
            <kbd className={styles.kbd}>← →</kbd>
            <span>Cycle regions</span>
          </div>
        </aside>

        {/* BOTTOM: Systemic / non-localized complaint fallback */}
        <div className={styles.fallbackSection}>
          <div>
            <h3 className={styles.fallbackTitle}>Can’t pinpoint it on the figure?</h3>
            <p className={styles.fallbackSub}>
              Describe what you’re feeling in plain words — we’ll route you to the right care.
            </p>
          </div>

          <form onSubmit={handleCustomSubmit} className={styles.fallbackForm}>
            <div className={styles.searchShell}>
              <Search size={15} className={styles.searchIcon} aria-hidden="true" />
              <input
                type="text"
                value={customCause}
                onChange={(e) => setCustomCause(e.target.value)}
                placeholder="e.g. Tired all week, persistent cough, trouble sleeping…"
                aria-label="Describe your symptom"
                className={styles.searchInput}
              />
            </div>
            <Button type="submit">
              <span>Start triage</span>
              <ArrowRight size={15} aria-hidden="true" />
            </Button>
          </form>

          <div className={styles.chipRow}>
            <span className={styles.chipHint}>Common starts:</span>
            {SYSTEMIC_SUGGESTIONS.map((sug) => (
              <button
                key={sug}
                type="button"
                onClick={() => {
                  setCustomCause(sug);
                  handleCustomSubmit(undefined, sug);
                }}
                className={styles.suggestionChip}
              >
                {sug}
              </button>
            ))}
          </div>
        </div>
      </motion.div>
    </section>
  );
}

interface FigureColProps {
  src: string;
  label: string;
  viewActive: boolean;
  hotspots: Hotspot[];
  allHotspots: Hotspot[];
  activeIdx: number;
  onSelect: (i: number) => void;
  onKey: (e: React.KeyboardEvent) => void;
  inView: boolean;
  reduced: boolean;
  dotSize: number;
}

function FigureCol({
  src,
  label,
  viewActive,
  hotspots,
  allHotspots,
  activeIdx,
  onSelect,
  onKey,
  inView,
  reduced,
  dotSize,
}: FigureColProps) {
  return (
    <div className={styles.figureCol}>
      <img
        src={src}
        alt={`Anatomical ${label.toLowerCase()} view`}
        className={styles.figureImg}
      />

      {hotspots.map((h) => {
        const i = allHotspots.indexOf(h);
        const isActive = i === activeIdx;
        return (
          <motion.button
            key={h.id}
            type="button"
            aria-label={h.label}
            title={h.label}
            onClick={() => onSelect(i)}
            onPointerEnter={() => onSelect(i)}
            onKeyDown={onKey}
            initial={{ opacity: 0, scale: 0.75 }}
            animate={inView ? { opacity: 1, scale: isActive ? 1.15 : 1 } : {}}
            transition={{ duration: 0.25, delay: reduced ? 0 : 0.25 + i * 0.04, ease: GENTLE_EASE }}
            className={styles.hotspotBtn}
            style={{
              left: `calc(${(h.x / VB_W) * 100}% - ${dotSize / 2}px)`,
              top: `calc(${(h.y / VB_H) * 100}% - ${dotSize / 2}px)`,
              width: dotSize,
              height: dotSize,
            }}
          >
            {h.glow && !reduced && <span aria-hidden="true" className={styles.hotspotGlow} />}
            {isActive && !reduced && <span aria-hidden="true" className={styles.hotspotRing} />}
            <span
              className={`${styles.hotspotDot} ${isActive ? styles.hotspotDotActive : ''}`.trim()}
            />
          </motion.button>
        );
      })}

      <div className={styles.viewTagWrap}>
        <span className={`${styles.viewTag} ${viewActive ? styles.viewTagActive : ''}`.trim()}>
          {label}
        </span>
      </div>
    </div>
  );
}
