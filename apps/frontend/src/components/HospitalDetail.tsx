import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, MapPin, Phone, Stethoscope } from 'lucide-react';
import { EditorialPage, StaggerItem, StaggerList } from '../motion/primitives';
import { Banner, Button, EmptyState, Spinner } from '../ui';
import storyRidgeImg from '../assets/story-ridge.jpg';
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
  const [heroImgFailed, setHeroImgFailed] = useState(false);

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
      <header className={styles.heroBanner}>
        {!heroImgFailed && (
          <img
            src={storyRidgeImg}
            alt=""
            className={styles.heroImg}
            aria-hidden="true"
            onError={() => setHeroImgFailed(true)}
          />
        )}
        <div className={styles.heroScrim} aria-hidden="true" />

        <div className={styles.heroInner}>
          <button type="button" onClick={() => navigate(-1)} className={styles.heroBackBtn}>
            <ArrowLeft size={14} aria-hidden="true" />
            <span>Back</span>
          </button>

          {hospital && (
            <div className={styles.heroCopy}>
              <span className={styles.heroEyebrow}>Partner facility · PMJAY</span>
              <h1 className={styles.title}>{hospital.name}</h1>
              {hospital.address && (
                <div className={styles.metaLine}>
                  <MapPin size={14} aria-hidden="true" />
                  <span>
                    {hospital.address}
                    {[hospital.city, hospital.state, hospital.pincode].filter(Boolean).length > 0 &&
                      `, ${[hospital.city, hospital.state, hospital.pincode].filter(Boolean).join(', ')}`}
                  </span>
                </div>
              )}
              {hospital.phone && (
                <div className={styles.metaLine}>
                  <Phone size={14} aria-hidden="true" />
                  <span>{hospital.phone}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      {loading && (
        <div className={styles.statePad}>
          <Spinner label="Loading hospital details…" />
        </div>
      )}
      {error && (
        <div className={styles.statePad}>
          <Banner tone="danger">{error}</Banner>
        </div>
      )}

      {hospital && (
        <>
          {hospital.specialties.length > 0 && (
            <section className={styles.deptBand}>
              <span className={styles.bandEyebrow}>Departments &amp; specialties</span>
              <div className={styles.chipRow}>
                {hospital.specialties.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => navigate(`/doctors?specialty=${encodeURIComponent(s)}`)}
                    className={styles.chip}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </section>
          )}

          <section className={styles.doctorsBand}>
            <div className={styles.doctorsHeader}>
              <h2 className={styles.sectionTitle}>Doctors at this hospital</h2>
              <span className={styles.docCount}>
                {doctors.length} physician{doctors.length === 1 ? '' : 's'}
              </span>
            </div>

            {doctors.length === 0 ? (
              <EmptyState
                icon={<Stethoscope size={20} aria-hidden="true" />}
                title="No doctors onboarded here yet"
                description="Try booking via guided symptom triage to match with the right specialist across partner hospitals."
                action={<Button variant="obsidian" onClick={() => navigate('/book')}>Start AI Triage</Button>}
              />
            ) : (
              <StaggerList className={styles.list}>
                {doctors.map((d) => (
                  <StaggerItem key={d.id} className={styles.docRow}>
                    <div className={styles.docIdentity}>
                      <DoctorPortrait
                        id={d.id}
                        avatarUrl={d.avatarUrl}
                        fullName={d.fullName}
                        size={52}
                      />
                      <div>
                        <div className={styles.docName}>{d.fullName}</div>
                        <div className={styles.docMeta}>
                          {d.specialty} &middot; ★ {Number(d.rating).toFixed(1)} &middot;{' '}
                          <span className={styles.mono}>{d.openSlotCount} slots</span>
                        </div>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="obsidian"
                      onClick={() =>
                        navigate(
                          `/book?doctorId=${encodeURIComponent(d.id)}&specialty=${encodeURIComponent(d.specialty)}`,
                        )
                      }
                    >
                      <span>Start AI Triage</span>
                      <ArrowUpRight size={13} aria-hidden="true" />
                    </Button>
                  </StaggerItem>
                ))}
              </StaggerList>
            )}
          </section>
        </>
      )}
    </EditorialPage>
  );
};
