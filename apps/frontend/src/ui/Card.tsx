import React from 'react';
import styles from './Card.module.css';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  tone?: 'default' | 'subtle' | 'tinted' | 'obsidian' | 'mint' | 'ice' | 'glass';
  padding?: 'none' | 'sm' | 'md' | 'lg';
  elevated?: boolean;
  interactive?: boolean;
}

export const Card: React.FC<CardProps> = ({
  tone = 'default',
  padding = 'md',
  elevated = false,
  interactive = false,
  className = '',
  children,
  ...props
}) => {
  const padClass =
    padding === 'none'
      ? styles.padNone
      : padding === 'sm'
      ? styles.padSm
      : padding === 'lg'
      ? styles.padLg
      : styles.padMd;

  const classes = [
    styles.card,
    tone !== 'default' ? styles[tone] : '',
    elevated ? styles.elevated : '',
    interactive ? styles.interactive : '',
    padClass,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={classes} {...props}>
      {children}
    </div>
  );
};
