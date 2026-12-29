import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowUpRight, Building2, MapPin, Search } from 'lucide-react';
import { EditorialPage } from '../motion/primitives';
import { CALM_SPRING } from '../motion/springs';
import { Banner, EmptyState, Input, Select, Spinner } from '../ui';
import type { Hospital } from '../types';
import { hospitalsApi } from '../services/api';
import styles from './Hospitals.module.css';

const HOSPITAL_STAGE_GRADIENTS = [
  'linear-gradient(145deg, #E2ECF5 0%, #CBDCEB 100%)',
  'linear-gradient(145deg, #E1EFEF 0%, #C8E0E0 100%)',
  'linear-gradient(145deg, #E9EEF4 0%, #D3DCE7 100%)',
  'linear-gradient(145deg, #E4EBF4 0%, #C9D8EA 100%)',
];

function hospitalCode(name: string): string {
  const words = name
    .replace(/[^a-zA-Z\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 1 && !/^(the|of|and|hospital|centre|center)$/i.test(w));
  if (words.length === 0) return 'HF';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export const Hospitals: React.FC = () => {
  const navigate = useNavigate();
  const reducedMotion = useReducedMotion();
  const [searchParams] = useSearchParams();

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [state, setState] = useState(searchParams.get('state') || '');
  const [city, setCity] = useState(searchParams.get('city') || '');
  const [specialty, setSpecialty] = useState(searchParams.get('specialty') || '');

  const [states, setStates] = useState<string[]>([]);
  const [cities, setCities] = useState<string[]>([]);
  const [results, setResults] = useState<Hospital[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [initial, setInitial] = useState(true);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    hospitalsApi.states().then(setStates).catch(() => {});
  }, []);

  useEffect(() => {
    hospitalsApi
      .cities(state || undefined)
      .then((list) => {
        setCities(list);
        if (city && !list.includes(city)) setCity('');
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setLoading(true);
      setError(null);
      setInitial(false);
      hospitalsApi
        .search({ q, state, city, specialty, limit: 25 })
        .then(setResults)
        .catch((e) => setError(e?.message || 'Search failed'))
        .finally(() => setLoading(false));
    }, 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [q, state, city, specialty]);

  const hasFilters = useMemo(
    () => Boolean(q || state || city || specialty),
    [q, state, city, specialty],
  );

  return (
    <EditorialPage className={styles.page}>
      <header className={styles.header}>
        <span className={styles.eyebrow}>Facility directory</span>
        <h1 className={styles.title}>Browse hospitals</h1>
        <p className={styles.subtitle}>
          Search across 30,000+ hospitals from the government PMJAY directory.
        </p>
      </header>

      <div className={styles.stickyDock}>
        <div className={styles.filters}>
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Hospital name (e.g. Apollo, Lilavati)"
            leftIcon={<Search size={15} aria-hidden="true" />}
            aria-label="Hospital name"
          />
          <Select
            value={state}
            options={[{ value: '', label: 'All states' }, ...states.map((s) => ({ value: s, label: s }))]}
            onChange={setState}
            searchable
            placeholder="All states"
          />
          <Select
            value={city}
            options={[{ value: '', label: 'All cities' }, ...cities.map((c) => ({ value: c, label: c }))]}
            onChange={setCity}
            disabled={!cities.length}
            searchable
            placeholder={cities.length ? 'All cities' : 'Pick a state first'}
          />
          <Input
            value={specialty}
            onChange={(e) => setSpecialty(e.target.value)}
            placeholder="Specialty (e.g. Cardiology)"
            aria-label="Specialty"
          />
        </div>
      </div>

      {error && (
        <div className={styles.alertSlot}>
          <Banner tone="danger">{error}</Banner>
        </div>
      )}

      {loading && (
        <div className={styles.statePad}>
          <Spinner label="Searching hospitals…" />
        </div>
      )}

      {!loading && !initial && results.length === 0 && (
        <div className={styles.statePad}>
          <EmptyState
            icon={<Building2 size={20} aria-hidden="true" />}
            title="No hospitals match these filters"
            description="Try a different name, loosen the state or city, or clear the specialty filter."
          />
        </div>
      )}

      {results.length > 0 && (
        <section className={styles.resultsBand}>
          <div className={styles.countLine}>
            Showing {results.length}
            {hasFilters ? ' matching' : ''} hospital{results.length === 1 ? '' : 's'}
          </div>
          <div className={styles.galleryGrid}>
            {results.map((h, idx) => {
              const code = hospitalCode(h.name);
              const bg = HOSPITAL_STAGE_GRADIENTS[idx % HOSPITAL_STAGE_GRADIENTS.length];
              return (
                <motion.article
                  key={h.id}
                  whileHover={reducedMotion ? undefined : { y: -4 }}
                  transition={CALM_SPRING}
                  onClick={() => navigate(`/hospitals/${h.id}`)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      navigate(`/hospitals/${h.id}`);
                    }
                  }}
                  aria-label={`View doctors at ${h.name}`}
                  className={styles.lookbookTile}
                >
                  <div className={styles.visualStage} style={{ background: bg }}>
                    <span className={styles.stageBackdrop} aria-hidden="true">
                      {code}
                    </span>
                    <span className={styles.stageIcon} aria-hidden="true">
                      <Building2 size={22} strokeWidth={1.8} />
                    </span>
                    <span className={styles.stagePill}>PMJAY</span>
                  </div>

                  <div className={styles.tileBody}>
                    <h2 className={styles.tileTitle}>{h.name}</h2>
                    <div className={styles.location}>
                      <MapPin size={13} className={styles.locIcon} aria-hidden="true" />
                      <span>
                        {[h.city, h.state].filter(Boolean).join(', ') || 'Location unknown'}
                      </span>
                    </div>

                    <div className={styles.tileFooter}>
                      <span className={styles.specSummary}>
                        {h.specialties.length > 0
                          ? `${h.specialties.slice(0, 2).join(' · ')}${h.specialties.length > 2 ? ` +${h.specialties.length - 2}` : ''}`
                          : 'Multi-specialty facility'}
                      </span>
                      <span className={styles.arrowCircle} aria-hidden="true">
                        <ArrowUpRight size={15} strokeWidth={2.3} />
                      </span>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>
        </section>
      )}
    </EditorialPage>
  );
};
