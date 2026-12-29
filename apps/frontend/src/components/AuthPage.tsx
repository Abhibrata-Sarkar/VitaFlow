import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  FileText,
  Lock,
  Mail,
  Phone,
  Stethoscope,
  User as UserIcon,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { authApi } from '../services/api';
import { COMMON_SPECIALTIES, type Role, type User } from '../types';
import { EditorialPage } from '../motion/primitives';
import { PILL_SPRING } from '../motion/springs';
import { Banner, Button, Input, Select } from '../ui';
import storyCoastalImg from '../assets/story-coastal.jpg';
import storyRidgeImg from '../assets/story-ridge.jpg';
import { PasswordStrengthMeter } from './PasswordStrengthMeter';
import { HospitalAutocomplete } from './HospitalAutocomplete';
import { validateStrongPassword } from '../utils/passwordValidator';
import { validatePhoneNumber } from '../utils/phoneValidator';
import styles from './Auth.module.css';

interface AuthPageProps {
  onLoginSuccess: (user: User, token: string) => void;
  currentUser: User | null;
}

export const AuthPage: React.FC<AuthPageProps> = ({ onLoginSuccess, currentUser }) => {
  const navigate = useNavigate();
  const location = useLocation();

  const isSignupRoute = location.pathname.includes('/signup');
  const [isLogin, setIsLogin] = useState<boolean>(!isSignupRoute);

  useEffect(() => {
    setIsLogin(!location.pathname.includes('/signup'));
  }, [location.pathname]);

  const nextParam = new URLSearchParams(location.search).get('next');
  const landingFor = (role: Role) =>
    nextParam
      ? nextParam
      : role === 'ADMIN'
      ? '/admin/doctors'
      : role === 'PHARMACIST'
      ? '/pharmacy'
      : role === 'DOCTOR'
      ? '/doctor'
      : '/';

  useEffect(() => {
    if (currentUser) {
      navigate(landingFor(currentUser.role));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser, navigate]);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<Role>('PATIENT');
  const [showPassword, setShowPassword] = useState(false);

  const [specialty, setSpecialty] = useState('');
  const [hospitalName, setHospitalName] = useState('');
  const [hospitalId, setHospitalId] = useState<string | undefined>(undefined);
  const [registrationNumber, setRegistrationNumber] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const switchMode = (loginMode: boolean) => {
    setIsLogin(loginMode);
    setError(null);
    setSuccessMsg(null);
    navigate(loginMode ? '/login' : '/signup', { replace: true });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      if (isLogin) {
        const normalizedEmail = email.trim().toLowerCase();
        const data = await authApi.login(normalizedEmail, password);
        authApi.saveAuth(data);
        setSuccessMsg('Authentication successful! Redirecting...');
        setTimeout(() => {
          onLoginSuccess(data.user, data.accessToken);
          navigate(landingFor(data.user.role));
        }, 400);
      } else {
        if (!fullName.trim()) {
          throw new Error('Please provide your full legal name');
        }
        const phoneValidation = validatePhoneNumber(phone);
        if (!phoneValidation.isValid) {
          throw new Error(phoneValidation.message);
        }
        const passwordValidation = validateStrongPassword(password);
        if (!passwordValidation.isValid) {
          throw new Error(passwordValidation.message);
        }
        if (role === 'DOCTOR') {
          if (!specialty.trim()) throw new Error('Please pick a specialty');
          if (!registrationNumber.trim()) throw new Error('Medical registration number is required');
        }

        const normalizedEmail = email.trim().toLowerCase();
        const data = await authApi.register({
          email: normalizedEmail,
          password,
          fullName: fullName.trim(),
          phone: phone.trim() || undefined,
          role,
          specialty: role === 'DOCTOR' ? specialty.trim() : undefined,
          hospitalName: role === 'DOCTOR' ? hospitalName.trim() || undefined : undefined,
          hospitalId: role === 'DOCTOR' ? hospitalId : undefined,
          registrationNumber: role === 'DOCTOR' ? registrationNumber.trim() : undefined,
        });

        authApi.saveAuth(data);
        setSuccessMsg('Account created successfully! Redirecting to dashboard...');
        setTimeout(() => {
          onLoginSuccess(data.user, data.accessToken);
          navigate(landingFor(data.user.role));
        }, 500);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemo = async (demoRole: 'PATIENT' | 'DOCTOR') => {
    setError(null);
    setLoading(true);
    const demoEmail = demoRole === 'DOCTOR' ? 'doctor.shah@pulsecare.com' : 'patient.test@pulsecare.com';
    const demoPass = 'Password123!';

    try {
      const data = await authApi.login(demoEmail, demoPass);
      authApi.saveAuth(data);
      setSuccessMsg(`Welcome, ${data.user.fullName}! Entering demo mode...`);
      setTimeout(() => {
        onLoginSuccess(data.user, data.accessToken);
        navigate(landingFor(demoRole));
      }, 350);
    } catch {
      const fallbackUser: User = {
        id: demoRole === 'DOCTOR' ? 'demo-doctor-uuid' : 'demo-patient-uuid',
        email: demoEmail,
        fullName: demoRole === 'DOCTOR' ? 'Dr. Kavita Shah' : 'Sarah Jenkins',
        role: demoRole,
      };
      onLoginSuccess(fallbackUser, 'mock-jwt-token');
      navigate(landingFor(demoRole));
    } finally {
      setLoading(false);
    }
  };

  return (
    <EditorialPage className={styles.splitPage}>
      {/* Left: Quiet Candid Atmospheric Panel */}
      <aside className={styles.visualPanel} aria-hidden="true">
        <img
          src={isLogin ? storyCoastalImg : storyRidgeImg}
          alt=""
          className={styles.visualImg}
        />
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
          <h2 className={styles.visualHeadline}>
            {isLogin
              ? 'Quiet, structured care whenever you need it.'
              : 'Guided triage before your very first call.'}
          </h2>
          <p className={styles.visualSub}>
            Encrypted visits, clinician-reviewed summaries, and prescriptions organized in one calm place.
          </p>
        </div>
      </aside>

      {/* Right: Breathable Pure-White Form Surface */}
      <div className={styles.formPanel}>
        <div className={styles.topBar}>
          <Link to="/" className={styles.backLink}>
            <ArrowLeft size={14} aria-hidden="true" />
            <span>Back to Home</span>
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
            <div className={styles.brandHeader}>
              <h1 className={styles.title}>
                {isLogin ? 'Sign In to vitaflow' : 'Create an Account'}
              </h1>
              <p className={styles.subtitle}>
                {isLogin
                  ? 'Enter your credentials to access your care portal'
                  : 'Get started with guided symptom triage and consultations'}
              </p>
            </div>

            <div className={styles.modeWrap}>
              <div className={styles.modeTrack}>
                <button
                  type="button"
                  onClick={() => switchMode(true)}
                  className={`${styles.modeBtn} ${isLogin ? styles.modeBtnActive : ''}`.trim()}
                >
                  {isLogin && (
                    <motion.span
                      layoutId="auth-mode-pill"
                      transition={PILL_SPRING}
                      className={styles.modePillBg}
                      aria-hidden="true"
                    />
                  )}
                  <span>Sign In</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchMode(false)}
                  className={`${styles.modeBtn} ${!isLogin ? styles.modeBtnActive : ''}`.trim()}
                >
                  {!isLogin && (
                    <motion.span
                      layoutId="auth-mode-pill"
                      transition={PILL_SPRING}
                      className={styles.modePillBg}
                      aria-hidden="true"
                    />
                  )}
                  <span>Create Account</span>
                </button>
              </div>
            </div>

            {error && (
              <div className={styles.alertSlot}>
                <Banner tone="danger">{error}</Banner>
              </div>
            )}

            {successMsg && (
              <div className={styles.alertSlot}>
                <Banner tone="success">{successMsg}</Banner>
              </div>
            )}

            <form onSubmit={handleSubmit} className={styles.form}>
              {!isLogin && (
                <div>
                  <span className={styles.roleLabel}>I am registering as:</span>
                  <div className={styles.roleGrid}>
                    <button
                      type="button"
                      onClick={() => setRole('PATIENT')}
                      className={`${styles.roleCard} ${role === 'PATIENT' ? styles.roleCardActive : ''}`.trim()}
                    >
                      <UserIcon size={16} className={styles.roleIcon} aria-hidden="true" />
                      <div>
                        <div className={styles.roleTitle}>Patient</div>
                        <div className={styles.roleSub}>Seek medical care</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRole('DOCTOR')}
                      className={`${styles.roleCard} ${role === 'DOCTOR' ? styles.roleCardActive : ''}`.trim()}
                    >
                      <Stethoscope size={16} className={styles.roleIcon} aria-hidden="true" />
                      <div>
                        <div className={styles.roleTitle}>Doctor</div>
                        <div className={styles.roleSub}>Clinical provider</div>
                      </div>
                    </button>
                  </div>
                </div>
              )}

              {!isLogin && (
                <Input
                  id="fullName"
                  label="Full Legal Name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  leftIcon={<UserIcon size={16} aria-hidden="true" />}
                />
              )}

              <Input
                id="email"
                label="Email Address"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                leftIcon={<Mail size={16} aria-hidden="true" />}
              />

              {!isLogin && (
                <Input
                  id="phone"
                  label="Phone Number (Optional)"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  leftIcon={<Phone size={16} aria-hidden="true" />}
                />
              )}

              {!isLogin && role === 'DOCTOR' && (
                <div className={styles.clinicalSection}>
                  <div className={styles.clinicalEyebrow}>Clinical details</div>
                  <Select
                    label="Specialty"
                    value={specialty}
                    onChange={setSpecialty}
                    options={COMMON_SPECIALTIES.map((s) => ({ value: s, label: s }))}
                    placeholder="Select your specialty"
                  />
                  <HospitalAutocomplete
                    id="hospital"
                    value={hospitalName}
                    onChange={(name, pickedId) => {
                      setHospitalName(name);
                      setHospitalId(pickedId);
                    }}
                  />
                  <Input
                    id="registration"
                    label="Medical registration number"
                    type="text"
                    required
                    value={registrationNumber}
                    onChange={(e) => setRegistrationNumber(e.target.value)}
                    leftIcon={<FileText size={16} aria-hidden="true" />}
                  />
                  <p className={styles.clinicalNote}>
                    Doctor accounts are reviewed by an administrator before appearing in patient search.
                  </p>
                </div>
              )}

              <div>
                <Input
                  id="password"
                  label="Password"
                  hint={!isLogin ? 'Min 8 chars with A–Z, a–z, 0–9, and a symbol' : undefined}
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  leftIcon={<Lock size={16} aria-hidden="true" />}
                  labelAction={
                    isLogin ? (
                      <Link to="/auth/forgot-password" className={styles.forgotLink}>
                        Forgot password?
                      </Link>
                    ) : undefined
                  }
                  rightElement={
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className={styles.eyeBtn}
                    >
                      {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                    </button>
                  }
                />
                {!isLogin && <PasswordStrengthMeter password={password} />}
              </div>

              <Button type="submit" variant="obsidian" size="lg" fullWidth loading={loading}>
                {loading
                  ? 'Processing...'
                  : isLogin
                  ? 'Sign In to vitaflow'
                  : 'Create vitaflow Account'}
              </Button>
            </form>

            <p className={styles.switchText}>
              {isLogin ? (
                <>
                  Don&apos;t have an account yet?{' '}
                  <button type="button" onClick={() => switchMode(false)} className={styles.switchLink}>
                    Register now
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <button type="button" onClick={() => switchMode(true)} className={styles.switchLink}>
                    Sign in here
                  </button>
                </>
              )}
            </p>

            <div className={styles.demoSection}>
              <div className={styles.demoLabel}>Quick Demo</div>
              <div className={styles.demoGrid}>
                <Button variant="secondary" size="sm" disabled={loading} onClick={() => handleQuickDemo('PATIENT')}>
                  <UserIcon size={14} aria-hidden="true" />
                  <span>Patient Demo</span>
                </Button>
                <Button variant="secondary" size="sm" disabled={loading} onClick={() => handleQuickDemo('DOCTOR')}>
                  <Stethoscope size={14} aria-hidden="true" />
                  <span>Doctor Demo</span>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </EditorialPage>
  );
};
