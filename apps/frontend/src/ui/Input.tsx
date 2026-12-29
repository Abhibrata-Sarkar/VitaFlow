import React, { useId } from 'react';
import styles from './Input.module.css';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  labelAction?: React.ReactNode;
  hint?: string;
  error?: string;
  leftIcon?: React.ReactNode;
  rightElement?: React.ReactNode;
  wrapperClassName?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      id,
      label,
      labelAction,
      hint,
      error,
      leftIcon,
      rightElement,
      className = '',
      wrapperClassName = '',
      ...props
    },
    ref,
  ) => {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const classes = [
      styles.input,
      leftIcon ? styles.hasLeft : '',
      rightElement ? styles.hasRight : '',
      error ? styles.hasError : '',
      className,
    ]
      .filter(Boolean)
      .join(' ');

    return (
      <div className={`${styles.field} ${wrapperClassName}`.trim()}>
        {(label || labelAction) && (
          <div className={styles.labelRow}>
            {label && (
              <label htmlFor={inputId} className={styles.label}>
                {label}
              </label>
            )}
            {labelAction}
          </div>
        )}
        <div className={styles.controlWrap}>
          {leftIcon && <span className={styles.iconLeft}>{leftIcon}</span>}
          <input ref={ref} id={inputId} className={classes} aria-invalid={Boolean(error)} {...props} />
          {rightElement && <span className={styles.iconRight}>{rightElement}</span>}
        </div>
        {error ? (
          <span role="alert" className={styles.error}>
            {error}
          </span>
        ) : hint ? (
          <span className={styles.hint}>{hint}</span>
        ) : null}
      </div>
    );
  },
);

Input.displayName = 'Input';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
  error?: string;
  wrapperClassName?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ id, label, hint, error, className = '', wrapperClassName = '', ...props }, ref) => {
    const generatedId = useId();
    const textareaId = id ?? generatedId;
    const classes = [styles.textarea, error ? styles.hasError : '', className]
      .filter(Boolean)
      .join(' ');

    return (
      <div className={`${styles.field} ${wrapperClassName}`.trim()}>
        {label && (
          <label htmlFor={textareaId} className={styles.label}>
            {label}
          </label>
        )}
        <textarea ref={ref} id={textareaId} className={classes} aria-invalid={Boolean(error)} {...props} />
        {error ? (
          <span role="alert" className={styles.error}>
            {error}
          </span>
        ) : hint ? (
          <span className={styles.hint}>{hint}</span>
        ) : null}
      </div>
    );
  },
);

Textarea.displayName = 'Textarea';
