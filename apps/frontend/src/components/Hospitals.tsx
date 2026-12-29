import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Building2, MapPin, Search } from 'lucide-react';
import { EditorialPage, StaggerItem, StaggerList } from '../motion/primitives';
import { Banner, Button, EmptyState, Input, Select, Spinner } from '../ui';
import type { Hospital } from '../types';
import { hospitalsApi } from '../services/api';
import styles from './Hospitals.module.css';

export const Hospitals: React.FC = () => {
  const navigate = useNavigate();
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

  const hasFilters = useMemo(() => Boolean(q || state || city || specialty), [q, state, city, specialty]);

  return (
    <EditorialPage className={styles.page}>
      <header className={styles.header}>
        <span className={styles.eyebrow}>Facility directory</span>
        <h1 className={styles.title}>Browse hospitals</h1>
        <p className={styles.subtitle}>
          Search across 30,000+ hospitals from the government PMJAY directory.
        </p>
      </header>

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

      {error && (
        <div className={styles.alertSlot}>
          <Banner tone="danger">{error}</Banner>
        </div>
      )}

      {loading && <Spinner label="Searching hospitals…" />}

      {!loading && !initial && results.length === 0 && (
        <EmptyState
          icon={<Building2 size={20} aria-hidden="true" />}
          title="No hospitals match these filters"
          description="Try a different name, loosen the state or city, or clear the specialty filter."
        />
      )}

      {results.length > 0 && (
        <>
          <div className={styles.countLine}>
            Showing {results.length}
            {hasFilters ? ' matching' : ''} hospital{results.length === 1 ? '' : 's'}
          </div>
          <StaggerList className={styles.grid}>
            {results.map((h) => (
              <StaggerItem key={h.id} className={styles.card}>
                <div>
                  <h2 className={styles.cardTitle}>{h.name}</h2>
                  <div className={styles.location}>
                    <MapPin size={14} className={styles.locIcon} aria-hidden="true" />
                    <span>{[h.city, h.state].filter(Boolean).join(', ') || 'Location unknown'}</span>
                  </div>
                  {h.specialties.length > 0 && (
                    <div className={styles.chipRow}>
                      {h.specialties.slice(0, 4).map((s) => (
                        <span key={s} className={styles.chip}>
                          {s}
                        </span>
                      ))}
                      {h.specialties.length > 4 && (
                        <span className={styles.moreChip}>+{h.specialties.length - 4} more</span>
                      )}
                    </div>
                  )}
                </div>

                <div className={styles.cardFoot}>
                  <span className={styles.tag}>PMJAY Empanelled</span>
                  <Button size="sm" variant="secondary" onClick={() => navigate(`/hospitals/${h.id}`)}>
                    <span>View doctors</span>
                    <ArrowRight size={13} aria-hidden="true" />
                  </Button>
                </div>
              </StaggerItem>
            ))}
          </StaggerList>
        </>
      )}
    </EditorialPage>
  );
};
