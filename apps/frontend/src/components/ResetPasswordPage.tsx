import React, { useMemo, useState } from 'react';
import { AlertCircle, ArrowLeft, CheckCircle2, Eye, EyeOff, Lock } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { authApi } from '../services/api';
import { EditorialPage } from '../motion/primitives';
import { Banner, Button, Input } from '../ui';
import storyCoastalImg from '../assets/story-coastal.jpg';
import { PasswordStrengthMeter } from './PasswordStrengthMeter';
import { validateStrongPassword } from '../utils/passwordValidator';
import styles from './Auth.module.css';

export const ResetPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);

  const validation = useMemo(() => {
    if (!password) return { ok: false, message: '' };
    const passCheck = validateStrongPassword(password);
    if (!passCheck.isValid) return { ok: false, message: passCheck.message };
    if (confirmPassword && password !== confirmPassword) {
      return { ok: false, message: 'Passwords do not match.' };
    }
    return { ok: true, message: '' };
  }, [password, confirmPassword]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validation.ok || !confirmPassword) return;
    setStatus('loading');
    setError(null);
    try {
      await authApi.confirmPasswordReset(token, password);
      await authApi.logout();
      setStatus('done');
    } catch (err) {
      setStatus('error');
      setError(err instanceof Error ? err.message : 'That link is no longer valid. Request a new one.');
    }
  };

  return (
    <EditorialPage className={styles.splitPage}>
      <aside className={styles.visualPanel} aria-hidden="true">
        <img src={storyCoastalImg} alt="" className={styles.visualImg} />
        <div className={styles.visualScrim} />
        <Link to="/" className={styles.visualBrand} tabIndex={-1}>
          <span className={styles.visualBrandMark}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <path
                d="M2 12h4l3-7 4 14 3-7h6"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className={styles.visualWordmark}>vitaflow</span>
        </Link>
        <div className={styles.visualCopy}>
          <h2 className={styles.visualHeadline}>Keep your health record private and secure.</h2>
          <p className={styles.visualSub}>
            Choose a strong password to protect your consultations and prescriptions.
          </p>
        </div>
      </aside>

      <div className={styles.formPanel}>
        <div className={styles.topBar}>
          <Link to="/login" className={styles.backLink}>
            <ArrowLeft size={14} aria-hidden="true" />
            <span>Back to sign in</span>
          </Link>
        </div>

        <div className={styles.formCenter}>
          <div className={styles.formContainer}>
            {!token ? (
              <div>
                <div className={styles.dangerIconBox} aria-hidden="true">
                  <AlertCircle size={22} />
                </div>
                <h1 className={styles.cardTitle}>Reset link missing</h1>
                <p className={styles.cardLead}>
                  The reset link is incomplete. Request a new one from the sign-in page.
                </p>
                <Button variant="obsidian" fullWidth size="lg" onClick={() => navigate('/auth/forgot-password')}>
                  Request a new link
                </Button>
              </div>
            ) : status === 'done' ? (
              <div>
                <div className={styles.successIconBox} aria-hidden="true">
                  <CheckCircle2 size={22} />
                </div>
                <h1 className={styles.cardTitle}>Password updated</h1>
                <p className={styles.cardLead}>
                  You can now sign in with your new password. Any other devices that were signed in have been logged out.
                </p>
                <Button variant="obsidian" fullWidth size="lg" onClick={() => navigate('/login')}>
                  Go to sign in
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className={styles.form}>
                <div>
                  <h1 className={styles.cardTitle}>Choose a new password</h1>
                  <p className={styles.cardLead}>
                    Pick something at least 8 characters long. You’ll be signed in with it right after.
                  </p>
                </div>

                <div>
                  <Input
                    id="new-password"
                    label="New password (min 8 chars, A-Z, a-z, 0-9, symbol)"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    leftIcon={<Lock size={16} aria-hidden="true" />}
                    rightElement={
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className={styles.eyeBtn}
                      >
                        {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                      </button>
                    }
                    disabled={status === 'loading'}
                  />
                  <PasswordStrengthMeter password={password} />
                </div>

                <Input
                  id="confirm-password"
                  label="Confirm new password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  leftIcon={<Lock size={16} aria-hidden="true" />}
                  error={!validation.ok && validation.message ? validation.message : undefined}
                  disabled={status === 'loading'}
                />

                {status === 'error' && error && <Banner tone="danger">{error}</Banner>}

                <Button
                  type="submit"
                  variant="obsidian"
                  fullWidth
                  size="lg"
                  loading={status === 'loading'}
                  disabled={!validation.ok || !confirmPassword}
                >
                  {status === 'loading' ? 'Updating…' : 'Update password'}
                </Button>
              </form>
            )}
          </div>
        </div>
      </div>
    </EditorialPage>
  );
};

export default ResetPasswordPage;
