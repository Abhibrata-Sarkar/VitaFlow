import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  Activity,
  ArrowUpRight,
  Baby,
  Bone,
  Brain,
  Ear,
  Eye,
  HeartPulse,
  Smile,
  Stethoscope,
  UserRound,
} from 'lucide-react';
import { TACTILE_SPRING } from '../motion/springs';
import styles from './SpecialtyGrid.module.css';

interface SpecialtyEntry {
  name: string;
  tagline: string;
  icon: React.ReactNode;
  tint: string;
  ink: string;
}

const SPECIALTIES: SpecialtyEntry[] = [
  { name: 'General Medicine', tagline: 'Fever, cold, everyday care', icon: <Stethoscope size={20} aria-hidden="true" />, tint: '#E6F0FF', ink: '#1D4ED8' },
  { name: 'Cardiology',       tagline: 'Heart & chest concerns',    icon: <HeartPulse size={20} aria-hidden="true" />, tint: '#FEE7EB', ink: '#E11D48' },
  { name: 'Dermatology',      tagline: 'Skin, hair & allergies',    icon: <Smile size={20} aria-hidden="true" />, tint: '#DCF5F5', ink: '#0F5E63' },
  { name: 'Pediatrics',       tagline: 'Care for children',         icon: <Baby size={20} aria-hidden="true" />, tint: '#FEF3C7', ink: '#B45309' },
  { name: 'Orthopedics',      tagline: 'Bones, joints & injuries',  icon: <Bone size={20} aria-hidden="true" />, tint: '#E7EFF4', ink: '#3F6274' },
  { name: 'Neurology',        tagline: 'Headache & nerve issues',   icon: <Brain size={20} aria-hidden="true" />, tint: '#EDE9FE', ink: '#6D28D9' },
  { name: 'Gynecology',       tagline: "Women's health",            icon: <UserRound size={20} aria-hidden="true" />, tint: '#FCE7F3', ink: '#BE185D' },
  { name: 'ENT',              tagline: 'Ear, nose & throat',        icon: <Ear size={20} aria-hidden="true" />, tint: '#DCFCE7', ink: '#047857' },
  { name: 'Ophthalmology',    tagline: 'Eye care',                  icon: <Eye size={20} aria-hidden="true" />, tint: '#E0F2FE', ink: '#0369A1' },
  { name: 'Psychiatry',       tagline: 'Mental wellbeing',          icon: <Activity size={20} aria-hidden="true" />, tint: '#E0E7FF', ink: '#4338CA' },
];

export const SpecialtyGrid: React.FC = () => {
  const navigate = useNavigate();

  return (
    <section className={styles.section}>
      <div className={styles.header}>
        <span className={styles.eyebrow}>Clinical specialties</span>
        <h2 className={styles.title}>Pick a specialty to find care</h2>
        <p className={styles.subtitle}>
          Browse verified physicians and partner clinics by specialty — tap a card to see open slots.
        </p>
      </div>

      <div className={styles.grid}>
        {SPECIALTIES.map((s, idx) => (
          <motion.button
            key={s.name}
            type="button"
            className={styles.card}
            aria-label={`Find a ${s.name} specialist`}
            onClick={() => navigate(`/doctors?specialty=${encodeURIComponent(s.name)}`)}
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-40px' }}
            transition={{ ...TACTILE_SPRING, delay: idx * 0.03 }}
            whileHover={{ y: -3 }}
            whileTap={{ scale: 0.98 }}
          >
            <div className={styles.topRow}>
              <span
                className={styles.iconCircle}
                style={{ backgroundColor: s.tint, color: s.ink }}
              >
                {s.icon}
              </span>
              <span className={styles.arrowCircle} aria-hidden="true">
                <ArrowUpRight size={14} strokeWidth={2.2} />
              </span>
            </div>
            <span className={styles.name}>{s.name}</span>
            <span className={styles.tagline}>{s.tagline}</span>
          </motion.button>
        ))}
      </div>
    </section>
  );
};

export default SpecialtyGrid;
