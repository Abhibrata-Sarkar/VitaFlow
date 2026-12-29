import React, { useEffect, useState } from 'react';
import {
  getDoctorPortrait,
  getDoctorPortraitFallback,
  type DoctorMediaInput,
} from '../utils/doctorMedia';

export interface DoctorPortraitProps extends DoctorMediaInput {
  size?: number;
  className?: string;
  alt?: string;
}

/**
 * Circular studio physician portrait with deterministic gender-matched photo
 * resolution and automatic local src/assets/ fallback on load error.
 */
export const DoctorPortrait: React.FC<DoctorPortraitProps> = ({
  id,
  name,
  fullName,
  avatarUrl,
  size = 44,
  className = '',
  alt,
}) => {
  const doctor = { id, name, fullName, avatarUrl };
  const resolved = getDoctorPortrait(doctor);
  const [src, setSrc] = useState(resolved);

  useEffect(() => {
    setSrc(resolved);
  }, [resolved]);

  const displayName = alt || fullName || name || 'Doctor';

  return (
    <span
      className={className}
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        overflow: 'hidden',
        display: 'inline-flex',
        flexShrink: 0,
        backgroundColor: '#E5ECF3',
        border: '2px solid #FFFFFF',
        boxShadow: '0 3px 10px rgba(15, 23, 42, 0.08)',
      }}
    >
      <img
        src={src}
        alt={displayName}
        loading="lazy"
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          objectPosition: 'center top',
          display: 'block',
        }}
        onError={() => {
          const fallback = getDoctorPortraitFallback(doctor);
          if (src !== fallback) setSrc(fallback);
        }}
      />
    </span>
  );
};
