import React, { useMemo, useState } from 'react';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound, Lock, Mail, Zap } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { authApi } from '../services/api';
import { EditorialPage, SlidingTabs } from '../motion/primitives';
import { Banner, Button, Input } from '../ui';
import storyCoastalImg from '../assets/story-coastal.jpg';
import { PasswordStrengthMeter } from './PasswordStrengthMeter';
import { validateStrongPassword } from '../utils/passwordValidator';
import styles from './Auth.module.css';

type ResetMode = 'otp' | 'instant';
type OtpStep = 'email' | 'verify' | 'password';

export const ForgotPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const [mode, setMode] = useState<ResetMode>('otp');
  const [otpStep, setOtpStep] = useState<OtpStep>('email');

  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [doneMessage, setDoneMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const passwordValidation = useMemo(() => {
    if (!password) return { ok: false, message: '' };
    const check = validateStrongPassword(password);
    if (!check.isValid) return { ok: false, message: check.message };
    if (confirmPassword && password !== confirmPassword) {
      return { ok: false, message: 'Passwords do not match.' };
    }
    return { ok: true, message: '' };
  }, [password, confirmPassword]);

  const switchMode = (nextMode: ResetMode) => {
    setMode(nextMode);
    setError(null);
    setPassword('');
    setConfirmPassword('');
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    setError(null);
    try {
      await authApi.requestPasswordOtp(email.trim());
      setOtpStep('verify');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send OTP. Try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otp.trim()) return;
    setLoading(true);
    setError(null);
    try {
      await authApi.verifyPasswordOtp(email.trim(), otp.trim());
      setOtpStep('password');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid or expired OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmOtpReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordValidation.ok || !confirmPassword) return;
    setLoading(true);
    setError(null);
    try {
      await authApi.confirmPasswordOtp(email.trim(), otp.trim(), password);
      await authApi.logout();
      setDoneMessage(
        'Your password has been verified via OTP and updated. You can now sign in with your new password.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update password.');
    } finally {
      setLoading(false);
    }
  };

  const handleInstantReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !passwordValidation.ok || !confirmPassword) return;
    setLoading(true);
    setError(null);
    try {
      await authApi.instantPasswordReset(email.trim(), password);
      await authApi.logout();
      setDoneMessage('Your password has been reset instantly. You can now sign in with your new password.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reset password.');
    } finally {
      setLoading(false);
    }
  };

  const eyeToggle = (
    <button
      type="button"
      onClick={() => setShowPassword((s) => !s)}
      aria-label={showPassword ? 'Hide password' : 'Show password'}
      className={styles.eyeBtn}
    >
      {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
    </button>
  );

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
          <h2 className={styles.visualHeadline}>Back to your care portal in moments.</h2>
          <p className={styles.visualSub}>
            Reset your password securely with a one-time email verification code.
          </p>
        </div>
      </aside>

      <div className={styles.formPanel}>
        <div className={styles.topBar}>
          <Link to="/login" className={styles.backLink}>
            <ArrowLeft size={14} aria-hidden="true" />
            <span>Back to sign in</span>
          </Link>
          <span className={styles.mobileBrand}>
            <span className={styles.brandMark} aria-hidden="true">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                <path
                  d="M2 12h4l3-7 4 14 3-7h6"
                  stroke="currentColor"
                  strokeWidth="2.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <span className={styles.brandWordmark}>vitaflow</span>
          </span>
        </div>

        <div className={styles.formCenter}>
          <div className={styles.formContainer}>
            {doneMessage ? (
              <div>
                <div className={styles.successIconBox} aria-hidden="true">
                  <CheckCircle2 size={22} />
                </div>
                <h1 className={styles.cardTitle}>Password updated</h1>
                <p className={styles.cardLead}>{doneMessage}</p>
                <Button variant="obsidian" fullWidth size="lg" onClick={() => navigate('/login')}>
                  Return to sign in
                </Button>
              </div>
            ) : (
              <>
                <h1 className={styles.cardTitle}>Reset your password</h1>
                <p className={styles.cardLead}>
                  Verify via a 6-digit OTP sent to your registered email, or use Instant Reset.
                </p>

                <div className={styles.modeWrap}>
                  <SlidingTabs
                    layoutId="forgot-mode-tabs"
                    tone="solid"
                    activeId={mode}
                    onChange={switchMode}
                    ariaLabel="Password reset mode"
                    items={[
                      { id: 'otp', label: <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Mail size={13} aria-hidden="true" />Email OTP</span> },
                      { id: 'instant', label: <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Zap size={13} aria-hidden="true" />Instant Reset</span> },
                    ]}
                  />
                </div>

                {error && (
                  <div className={styles.alertSlot}>
                    <Banner tone="danger">{error}</Banner>
                  </div>
                )}

                {mode === 'otp' && otpStep === 'email' && (
                  <form onSubmit={handleSendOtp} className={styles.form}>
                    <Input
                      id="forgot-email-otp"
                      label="Registered email address"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      leftIcon={<Mail size={16} aria-hidden="true" />}
                      disabled={loading}
                    />
                    <Button type="submit" variant="obsidian" fullWidth size="lg" loading={loading} disabled={!email.trim()}>
                      {loading ? 'Sending OTP…' : 'Send 6-digit OTP'}
                    </Button>
                  </form>
                )}

                {mode === 'otp' && otpStep === 'verify' && (
                  <form onSubmit={handleVerifyOtp} className={styles.form}>
                    <p className={styles.subtitle}>
                      If <strong>{email}</strong> is registered, a 6-digit OTP has been sent. Enter it below to verify.
                    </p>
                    <Input
                      id="forgot-otp-code"
                      label="6-digit OTP"
                      type="text"
                      required
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      leftIcon={<KeyRound size={16} aria-hidden="true" />}
                      disabled={loading}
                    />
                    <Button type="submit" variant="obsidian" fullWidth size="lg" loading={loading} disabled={otp.trim().length !== 6}>
                      {loading ? 'Verifying…' : 'Verify OTP'}
                    </Button>
                    <div className={styles.linkRow}>
                      <button
                        type="button"
                        className={styles.inlineMuted}
                        onClick={() => {
                          setOtpStep('email');
                          setOtp('');
                          setError(null);
                        }}
                      >
                        Change email
                      </button>
                      <button
                        type="button"
                        disabled={loading}
                        className={styles.inlineAction}
                        onClick={handleSendOtp}
                      >
                        Resend OTP
                      </button>
                    </div>
                  </form>
                )}

                {mode === 'otp' && otpStep === 'password' && (
                  <form onSubmit={handleConfirmOtpReset} className={styles.form}>
                    <Banner tone="success">OTP verified for {email}. Set your new password below.</Banner>
                    <div>
                      <Input
                        id="otp-new-password"
                        label="New password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        leftIcon={<Lock size={16} aria-hidden="true" />}
                        rightElement={eyeToggle}
                        disabled={loading}
                      />
                      {password && <PasswordStrengthMeter password={password} />}
                    </div>
                    <Input
                      id="otp-confirm-password"
                      label="Confirm new password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      leftIcon={<Lock size={16} aria-hidden="true" />}
                      error={passwordValidation.message || undefined}
                      disabled={loading}
                    />
                    <Button
                      type="submit"
                      variant="obsidian"
                      fullWidth
                      size="lg"
                      loading={loading}
                      disabled={!passwordValidation.ok || !confirmPassword}
                    >
                      {loading ? 'Updating…' : 'Update password'}
                    </Button>
                  </form>
                )}

                {mode === 'instant' && (
                  <form onSubmit={handleInstantReset} className={styles.form}>
                    <Input
                      id="instant-email"
                      label="Registered email address"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      leftIcon={<Mail size={16} aria-hidden="true" />}
                      disabled={loading}
                    />
                    <div>
                      <Input
                        id="instant-new-password"
                        label="New password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        leftIcon={<Lock size={16} aria-hidden="true" />}
                        rightElement={eyeToggle}
                        disabled={loading}
                      />
                      {password && <PasswordStrengthMeter password={password} />}
                    </div>
                    <Input
                      id="instant-confirm-password"
                      label="Confirm new password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      leftIcon={<Lock size={16} aria-hidden="true" />}
                      error={passwordValidation.message || undefined}
                      disabled={loading}
                    />
                    <Button
                      type="submit"
                      variant="obsidian"
                      fullWidth
                      size="lg"
                      loading={loading}
                      disabled={!email.trim() || !passwordValidation.ok || !confirmPassword}
                    >
                      {loading ? 'Updating…' : 'Reset password instantly'}
                    </Button>
                  </form>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </EditorialPage>
  );
};
