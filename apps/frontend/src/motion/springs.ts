import type { Transition, Variants } from 'motion/react';

/**
 * Tactile Clinical Bento motion physics.
 * Snappy, physical spring response with crisp settling and zero wobble.
 */
export const TACTILE_SPRING: Transition = {
  type: 'spring',
  stiffness: 340,
  damping: 32,
  mass: 0.8,
};

export const CALM_SPRING: Transition = {
  type: 'spring',
  stiffness: 340,
  damping: 32,
  mass: 0.8,
};

export const PILL_SPRING: Transition = {
  type: 'spring',
  stiffness: 420,
  damping: 32,
  mass: 0.68,
};

export const DRAWER_SPRING: Transition = {
  type: 'spring',
  stiffness: 360,
  damping: 34,
  mass: 0.8,
};

export const GENTLE_EASE = [0.22, 1, 0.36, 1] as const;

export const FADE_FAST: Transition = {
  duration: 0.16,
  ease: GENTLE_EASE,
};

export const PANEL_TRANSITION: Transition = {
  duration: 0.24,
  ease: GENTLE_EASE,
};

export const editorialPageVariants: Variants = {
  initial: { opacity: 0, y: 10 },
  animate: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.28,
      ease: GENTLE_EASE,
      staggerChildren: 0.04,
      delayChildren: 0.02,
    },
  },
  exit: {
    opacity: 0,
    y: 6,
    transition: { duration: 0.16, ease: GENTLE_EASE },
  },
};

export const staggerListVariants: Variants = {
  initial: {},
  animate: {
    transition: {
      staggerChildren: 0.045,
      delayChildren: 0.02,
    },
  },
};

export const staggerItemVariants: Variants = {
  initial: { opacity: 0, y: 12 },
  animate: {
    opacity: 1,
    y: 0,
    transition: TACTILE_SPRING,
  },
  exit: {
    opacity: 0,
    y: 6,
    transition: { duration: 0.14, ease: GENTLE_EASE },
  },
};

export const modalSurfaceVariants: Variants = {
  initial: { opacity: 0, scale: 0.96, y: 10 },
  animate: { opacity: 1, scale: 1, y: 0, transition: TACTILE_SPRING },
  exit: { opacity: 0, scale: 0.97, y: 6, transition: { duration: 0.14, ease: GENTLE_EASE } },
};
