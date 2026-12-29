import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  Download,
  Save,
  ShieldCheck,
  Trash2,
  UserCircle2,
  X,
} from 'lucide-react';
import type { Gender, PatientProfile as PatientProfileT } from '../types';
import { authApi, complianceApi, profileApi } from '../services/api';
import { validatePhoneNumber } from '../utils/phoneValidator';
import { EditorialPage, ModalShell } from '../motion/primitives';
import { FADE_FAST } from '../motion/springs';
import { Banner, Button, Input, Select, Spinner } from '../ui';
import styles from './PatientProfile.module.css';

const GENDERS: { value: Gender; label: string }[] = [
  { value: 'MALE', label: 'Male' },
  { value: 'FEMALE', label: 'Female' },
  { value: 'OTHER', label: 'Other' },
  { value: 'PREFER_NOT_TO_SAY', label: 'Prefer not to say' },
];

const BLOOD_GROUP_OPTIONS = [
  { value: '', label: 'Not specified' },
  { value: 'A+', label: 'A+' },
  { value: 'A-', label: 'A-' },
  { value: 'B+', label: 'B+' },
  { value: 'B-', label: 'B-' },
  { value: 'AB+', label: 'AB+' },
  { value: 'AB-', label: 'AB-' },
  { value: 'O+', label: 'O+' },
  { value: 'O-', label: 'O-' },
  { value: 'UNKNOWN', label: "Don't know" },
];

export const PatientProfile: React.FC = () => {
  const navigate = useNavigate();
  const [profile, setProfile] = useState<PatientProfileT | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedBanner, setSavedBanner] = useState(false);

  const [exporting, setExporting] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');

  useEffect(() => {
    setLoading(true);
    profileApi
      .get()
      .then(setProfile)
      .catch((e) => setError(e?.message || 'Failed to load profile'))
      .finally(() => setLoading(false));
  }, []);

  const set = <K extends keyof PatientProfileT>(k: K, v: PatientProfileT[K]) =>
    setProfile((p) => (p ? { ...p, [k]: v } : p));

  const handleSave = async () => {
    if (!profile) return;
    const phoneCheck = validatePhoneNumber(profile.phone);
    if (!phoneCheck.isValid) {
      setError(phoneCheck.message);
      return;
    }
    const emergencyPhoneCheck = validatePhoneNumber(profile.emergencyContactPhone);
    if (!emergencyPhoneCheck.isValid) {
      setError(`Emergency contact: ${emergencyPhoneCheck.message}`);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const saved = await profileApi.update({
        fullName: profile.fullName,
        phone: profile.phone,
        dateOfBirth: profile.dateOfBirth,
        gender: profile.gender,
        addressStreet: profile.addressStreet,
        addressCity: profile.addressCity,
        addressState: profile.addressState,
        addressPincode: profile.addressPincode,
        emergencyContactName: profile.emergencyContactName,
        emergencyContactPhone: profile.emergencyContactPhone,
        bloodGroup: profile.bloodGroup,
        allergies: profile.allergies,
        conditions: profile.conditions,
      });
      setProfile(saved);
      setSavedBanner(true);
      setTimeout(() => setSavedBanner(false), 2500);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not save profile');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await complianceApi.exportData();
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : 'Failed to export health records');
    } finally {
      setExporting(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmation.trim().toUpperCase() !== 'DELETE') return;
    setDeleting(true);
    try {
      await complianceApi.deleteAccount();
      authApi.logout();
      window.location.href = '/';
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : 'Failed to process account deletion');
      setDeleting(false);
    }
  };

  return (
    <EditorialPage className={styles.page}>
      <div className={styles.splitShell}>
        <aside className={styles.profileRail}>
          <div className={styles.backRow}>
            <Button variant="ghost" size="sm" onClick={() => navigate(-1)}>
              <ArrowLeft size={15} aria-hidden="true" />
              <span>Back</span>
            </Button>
          </div>

          <header className={styles.header}>
            <span className={styles.eyebrow}>Account &amp; health details</span>
            <h1 className={styles.title}>My profile</h1>
            <p className={styles.subtitle}>
              Keeping your profile accurate helps physicians tailor care and reach your emergency contact if needed.
            </p>
          </header>

          {profile && (
            <div className={styles.railIdentity}>
              <div className={styles.railName}>{profile.fullName || 'VitaFlow Patient'}</div>
              <div className={styles.railEmail}>{profile.email}</div>
              {(profile.bloodGroup || profile.addressCity) && (
                <div className={styles.railMeta}>
                  {profile.bloodGroup && <span>Blood group · {profile.bloodGroup}</span>}
                  {profile.addressCity && <span>{profile.addressCity}</span>}
                </div>
              )}
            </div>
          )}
        </aside>

        <main className={styles.formStage}>
          {loading && <Spinner label="Loading profile…" />}

          {error && (
            <div className={styles.alertSlot}>
              <Banner tone="danger">{error}</Banner>
            </div>
          )}

          <AnimatePresence>
            {savedBanner && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={FADE_FAST}
                className={styles.alertSlot}
              >
                <Banner tone="success">Profile saved</Banner>
              </motion.div>
            )}
          </AnimatePresence>

          {profile && (
            <>
          <section className={styles.card}>
            <div className={`${styles.sectionHeading} ${styles.sectionHeadingFirst}`}>
              <UserCircle2 size={17} aria-hidden="true" />
              <span>Identity</span>
            </div>
            <div className={styles.row}>
              <Input
                label="Full name"
                value={profile.fullName ?? ''}
                onChange={(e) => set('fullName', e.target.value)}
              />
              <Input
                label="Email (read-only)"
                value={profile.email}
                onChange={() => {}}
                disabled
              />
            </div>
            <div className={styles.row}>
              <Input
                label="Phone number"
                value={profile.phone ?? ''}
                onChange={(e) => set('phone', e.target.value)}
              />
              <Input
                label="Date of birth"
                type="date"
                value={profile.dateOfBirth ?? ''}
                onChange={(e) => set('dateOfBirth', e.target.value || undefined)}
              />
            </div>
            <div className={styles.row}>
              <Select
                label="Gender"
                value={profile.gender ?? ''}
                options={[{ value: '', label: 'Select gender' }, ...GENDERS]}
                onChange={(val) => set('gender', (val || undefined) as Gender | undefined)}
              />
              <div />
            </div>

            <div className={styles.sectionHeading}>Address</div>
            <div className={styles.singleRow}>
              <Input
                label="Street address"
                value={profile.addressStreet ?? ''}
                onChange={(e) => set('addressStreet', e.target.value)}
              />
            </div>
            <div className={styles.row}>
              <Input
                label="City"
                value={profile.addressCity ?? ''}
                onChange={(e) => set('addressCity', e.target.value)}
              />
              <Input
                label="State"
                value={profile.addressState ?? ''}
                onChange={(e) => set('addressState', e.target.value)}
              />
            </div>
            <div className={styles.row}>
              <Input
                label="Pincode"
                value={profile.addressPincode ?? ''}
                onChange={(e) => set('addressPincode', e.target.value)}
              />
              <div />
            </div>

            <div className={styles.sectionHeading}>Emergency contact</div>
            <div className={styles.row}>
              <Input
                label="Emergency contact name"
                value={profile.emergencyContactName ?? ''}
                onChange={(e) => set('emergencyContactName', e.target.value)}
              />
              <Input
                label="Emergency contact phone"
                value={profile.emergencyContactPhone ?? ''}
                onChange={(e) => set('emergencyContactPhone', e.target.value)}
              />
            </div>

            <div className={styles.sectionHeading}>Health information</div>
            <div className={styles.row}>
              <Select
                label="Blood group"
                value={profile.bloodGroup ?? ''}
                options={BLOOD_GROUP_OPTIONS}
                onChange={(val) => set('bloodGroup', val || undefined)}
              />
              <div />
            </div>
            <div className={styles.row}>
              <Input
                label="Allergies"
                placeholder="e.g. Penicillin, nuts, pollen"
                value={profile.allergies ?? ''}
                onChange={(e) => set('allergies', e.target.value)}
              />
              <Input
                label="Ongoing conditions"
                placeholder="e.g. Diabetes, Hypertension"
                value={profile.conditions ?? ''}
                onChange={(e) => set('conditions', e.target.value)}
              />
            </div>

            <div className={styles.saveRow}>
              <Button variant="obsidian" loading={saving} onClick={handleSave}>
                <Save size={15} aria-hidden="true" />
                <span>{saving ? 'Saving…' : 'Save changes'}</span>
              </Button>
            </div>
          </section>

          <section className={styles.card}>
            <div className={styles.complianceHead}>
              <ShieldCheck size={19} className={styles.complianceIcon} aria-hidden="true" />
              <h2 className={styles.complianceTitle}>Privacy &amp; Health Data Compliance</h2>
            </div>
            <p className={styles.complianceLead}>
              Manage your personal data under HIPAA / GDPR safeguards. Export your complete health record bundle or permanently close your online account.
            </p>

            <div className={styles.complianceGrid}>
              <div className={styles.complianceTile}>
                <div>
                  <div className={styles.tileTitle}>Export Health Data</div>
                  <p className={styles.tileText}>
                    Download a JSON archive containing your consultations, triage notes, prescriptions, attachments, and profile details.
                  </p>
                </div>
                <Button variant="obsidian" fullWidth loading={exporting} onClick={handleExport}>
                  <Download size={14} aria-hidden="true" />
                  <span>{exporting ? 'Preparing Export…' : 'Export My Records (JSON)'}</span>
                </Button>
              </div>

              <div className={`${styles.complianceTile} ${styles.complianceTileDanger}`}>
                <div>
                  <div className={`${styles.tileTitle} ${styles.tileTitleDanger}`}>Delete Account</div>
                  <p className={styles.tileText}>
                    Permanently destroy your login credentials and personal contact details. Historical clinical records remain securely archived per retention laws.
                  </p>
                </div>
                <Button fullWidth variant="danger" onClick={() => setShowDeleteModal(true)}>
                  <Trash2 size={14} aria-hidden="true" />
                  <span>Delete Account…</span>
                </Button>
              </div>
            </div>
          </section>

          <ModalShell
            open={showDeleteModal}
            onClose={() => {
              setShowDeleteModal(false);
              setDeleteConfirmation('');
            }}
            maxWidth={480}
            ariaLabel="Confirm Account Closure and Data Scrub"
          >
            <div className={styles.modalBody}>
              <div className={styles.modalHead}>
                <span className={styles.dangerCircle} aria-hidden="true">
                  <AlertTriangle size={20} />
                </span>
                <button
                  type="button"
                  aria-label="Close dialog"
                  className={styles.modalClose}
                  onClick={() => {
                    setShowDeleteModal(false);
                    setDeleteConfirmation('');
                  }}
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>

              <h3 className={styles.modalTitle}>Confirm Account Closure &amp; Data Scrub</h3>
              <p className={styles.modalText}>
                Are you sure you want to delete your VitaFlow user account?
              </p>

              <Banner tone="danger" title="Notice on Hospital Medical Records">
                <ul className={styles.noticeList}>
                  <li>Your login password, sessions, and personal contact PII are permanently erased.</li>
                  <li>Any future or pending appointments are cancelled and time slots released.</li>
                  <li>
                    <strong>Historical clinical records</strong> (consultations, diagnoses, prescriptions) remain archived to satisfy retention laws.
                  </li>
                </ul>
              </Banner>

              <Input
                label="Type DELETE below to confirm"
                value={deleteConfirmation}
                onChange={(e) => setDeleteConfirmation(e.target.value)}
                placeholder="Type DELETE"
              />

              <div className={styles.modalActions}>
                <Button
                  variant="secondary"
                  disabled={deleting}
                  onClick={() => {
                    setShowDeleteModal(false);
                    setDeleteConfirmation('');
                  }}
                >
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  loading={deleting}
                  disabled={deleteConfirmation.trim().toUpperCase() !== 'DELETE'}
                  onClick={handleDeleteAccount}
                >
                  {deleting ? 'Deleting…' : 'Permanently Delete'}
                </Button>
              </div>
            </div>
          </ModalShell>
        </>
      )}
        </main>
      </div>
    </EditorialPage>
  );
};
