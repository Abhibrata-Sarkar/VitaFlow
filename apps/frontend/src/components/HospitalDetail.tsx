import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Building2, MapPin, Phone, Stethoscope } from 'lucide-react';
import { EditorialPage, StaggerItem, StaggerList } from '../motion/primitives';
import { Banner, Button, EmptyState, Spinner } from '../ui';
import { DoctorPortrait } from './DoctorPortrait';
import type { Doctor, Hospital } from '../types';
import { doctorsApi, hospitalsApi } from '../services/api';
import styles from './HospitalDetail.module.css';

export const HospitalDetail: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [hospital, setHospital] = useState<Hospital | null>(null);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setError(null);
    Promise.all([hospitalsApi.get(id), doctorsApi.list(undefined, id)])
      .then(([h, docs]) => {
        setHospital(h);
        setDoctors(docs);
      })
      .catch((e) => setError(e?.message || 'Failed to load hospital'))
      .finally(() => setLoading(false));
  }, [id]);

  return (
    <EditorialPage className={styles.page}>
      <div className={styles.backRow}>
        <Button variant="ghost" size="sm" onClick={() => navigate(-1)}>
          <ArrowLeft size={15} aria-hidden="true" />
          <span>Back</span>
        </Button>
      </div>

      {loading && <Spinner label="Loading hospital details…" />}
      {error && <Banner tone="danger">{error}</Banner>}

      {hospital && (
        <>
          <section className={styles.heroCard}>
            <div className={styles.heroHead}>
              <span className={styles.iconBox} aria-hidden="true">
                <Building2 size={22} />
              </span>
              <div>
                <h1 className={styles.title}>{hospital.name}</h1>
                {hospital.address && (
                  <div className={styles.metaLine}>
                    <MapPin size={14} className={styles.metaIcon} aria-hidden="true" />
                    <span>
                      {hospital.address}
                      {[hospital.city, hospital.state, hospital.pincode].filter(Boolean).length > 0 &&
                        `, ${[hospital.city, hospital.state, hospital.pincode].filter(Boolean).join(', ')}`}
                    </span>
                  </div>
                )}
                {hospital.phone && (
                  <div className={styles.metaLine}>
                    <Phone size={14} className={styles.metaIcon} aria-hidden="true" />
                    <span>{hospital.phone}</span>
                  </div>
                )}
              </div>
            </div>

            {hospital.specialties.length > 0 && (
              <div className={styles.chipRow}>
                {hospital.specialties.map((s) => (
                  <span key={s} className={styles.chip}>
                    {s}
                  </span>
                ))}
              </div>
            )}
          </section>

          <h2 className={styles.sectionTitle}>Doctors at this hospital</h2>

          {doctors.length === 0 ? (
            <EmptyState
              icon={<Stethoscope size={20} aria-hidden="true" />}
              title="No doctors onboarded here yet"
              description="Try booking via guided symptom triage to match with the right specialist across partner hospitals."
              action={<Button onClick={() => navigate('/book')}>Start AI Triage</Button>}
            />
          ) : (
            <StaggerList className={styles.grid}>
              {doctors.map((d) => (
                <StaggerItem key={d.id} className={styles.docCard}>
                  <div className={styles.docIdentity}>
                    <DoctorPortrait
                      id={d.id}
                      avatarUrl={d.avatarUrl}
                      fullName={d.fullName}
                      size={44}
                    />
                    <div>
                      <div className={styles.docName}>{d.fullName}</div>
                      <div className={styles.docMeta}>
                        {d.specialty} &middot; ★ {Number(d.rating).toFixed(1)} &middot; {d.openSlotCount} slots
                      </div>
                    </div>
                  </div>
                  <Button size="sm" onClick={() => navigate('/book')}>
                    Book via triage
                  </Button>
                </StaggerItem>
              ))}
            </StaggerList>
          )}
        </>
      )}
    </EditorialPage>
  );
};
