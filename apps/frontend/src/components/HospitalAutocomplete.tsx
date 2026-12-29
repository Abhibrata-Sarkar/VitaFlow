import React, { useEffect, useRef, useState } from 'react';
import { Building2, Loader2 } from 'lucide-react';
import { publicHospitalsApi } from '../services/api';
import type { Hospital } from '../types';
import { Input } from '../ui';
import styles from './HospitalAutocomplete.module.css';

interface HospitalAutocompleteProps {
  value: string;
  onChange: (name: string, hospitalId: string | undefined) => void;
  label?: string;
  id?: string;
}

/**
 * Typeahead backed by the public hospital catalogue (`GET /api/v1/hospitals/public/search`).
 * Preserves free-text fallback when a hospital is not yet listed.
 */
export const HospitalAutocomplete: React.FC<HospitalAutocompleteProps> = ({
  value,
  onChange,
  label = 'Hospital / clinic name (optional)',
  id = 'hospital',
}) => {
  const [suggestions, setSuggestions] = useState<Hospital[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [highlight, setHighlight] = useState<number>(-1);

  const justPickedRef = useRef(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (justPickedRef.current) {
      justPickedRef.current = false;
      return;
    }
    const q = value.trim();
    if (q.length < 2) {
      setSuggestions([]);
      setOpen(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const handle = setTimeout(() => {
      publicHospitalsApi
        .search({ q, limit: 8 })
        .then((list) => {
          if (cancelled) return;
          setSuggestions(list);
          setOpen(list.length > 0);
          setHighlight(-1);
        })
        .catch(() => {
          if (cancelled) return;
          setSuggestions([]);
          setOpen(false);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(handle);
    };
  }, [value]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const pick = (h: Hospital) => {
    justPickedRef.current = true;
    onChange(h.name, h.id);
    setOpen(false);
    setHighlight(-1);
  };

  const handleKeyDown: React.KeyboardEventHandler<HTMLDivElement> = (e) => {
    if (!open || suggestions.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlight((h) => Math.min(h + 1, suggestions.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlight((h) => Math.max(h - 1, 0));
    } else if (e.key === 'Enter' && highlight >= 0) {
      e.preventDefault();
      pick(suggestions[highlight]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div ref={containerRef} className={styles.wrap} onKeyDown={handleKeyDown}>
      <Input
        id={id}
        label={label}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value, undefined)}
        placeholder="Search hospital or type name"
        leftIcon={<Building2 size={16} aria-hidden="true" />}
        rightElement={
          loading ? (
            <Loader2 size={14} className={`animate-spin ${styles.loader}`} aria-hidden="true" />
          ) : undefined
        }
        autoComplete="off"
      />

      {open && suggestions.length > 0 && (
        <ul role="listbox" className={styles.list}>
          {suggestions.map((h, i) => {
            const subtitle = [h.city, h.state].filter(Boolean).join(', ');
            const isHi = i === highlight;
            return (
              <li
                key={h.id}
                role="option"
                aria-selected={isHi}
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(h);
                }}
                onMouseEnter={() => setHighlight(i)}
                className={`${styles.option} ${isHi ? styles.optionActive : ''}`.trim()}
              >
                <div className={styles.name}>{h.name}</div>
                {subtitle && <div className={styles.subtitle}>{subtitle}</div>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
