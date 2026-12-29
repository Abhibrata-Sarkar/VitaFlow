import React from 'react';
import { MotionConfig } from 'motion/react';

/**
 * Root motion provider using motion/react.
 * Automatically honors the user's OS `prefers-reduced-motion` preference.
 */
export const MotionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
};
