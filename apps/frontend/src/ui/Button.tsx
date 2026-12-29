import React from 'react';
import { motion, type HTMLMotionProps } from 'motion/react';
import { Loader2 } from 'lucide-react';
import { TACTILE_SPRING } from '../motion/springs';
import styles from './Button.module.css';

export type ButtonVariant =
  | 'primary'
  | 'obsidian'
  | 'ice'
  | 'secondary'
  | 'soft'
  | 'ghost'
  | 'danger'
  | 'dangerSoft';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  iconOnly?: boolean;
  children?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      loading = false,
      fullWidth = false,
      iconOnly = false,
      disabled = false,
      className = '',
      type = 'button',
      children,
      ...props
    },
    ref,
  ) => {
    const isDisabled = disabled || loading;
    const classes = [
      styles.btn,
      styles[variant],
      styles[size],
      fullWidth ? styles.fullWidth : '',
      iconOnly ? styles.iconOnly : '',
      className,
    ]
      .filter(Boolean)
      .join(' ');

    return (
      <motion.button
        ref={ref}
        type={type}
        disabled={isDisabled}
        whileHover={isDisabled ? undefined : { y: -1 }}
        whileTap={isDisabled ? undefined : { scale: 0.975 }}
        transition={TACTILE_SPRING}
        className={classes}
        {...props}
      >
        {loading && <Loader2 size={size === 'sm' ? 14 : 16} className="animate-spin" aria-hidden="true" />}
        {children}
      </motion.button>
    );
  },
);

Button.displayName = 'Button';
