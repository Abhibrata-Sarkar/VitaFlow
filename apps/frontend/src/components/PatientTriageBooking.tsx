import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  CreditCard,
  FileText,
  Lock,
  MapPin,
  Star,
  Stethoscope,
  Tag,
  Trash2,
  Upload,
  Video,
  Zap,
} from 'lucide-react';
import type { User } from '../types';
import {
  COMMON_SYMPTOMS,
  DURATION_OPTIONS,
  TEST_COUPONS,
  formatSlot,
  friendlyUrgency,
  normalizeSlotTime,
  painWord,
  useTriageBookingFlow,
  type UploadCategory,
} from '../hooks/useTriageBookingFlow';
import {
  AiStatusPill,
  EditorialPage,
  ExpandPanel,
  SlidingTabs,
} from '../motion/primitives';
import { CALM_SPRING, FADE_FAST } from '../motion/springs';
import {
  Banner,
  Button,
  Checkbox,
  Spinner,
  Textarea,
  UrgencyTag,
} from '../ui';
import { DoctorPortrait } from './DoctorPortrait';
import { AppointmentConfirmedView } from './AppointmentConfirmedView';
import { CouponFeedbackModal } from './CouponFeedbackModal';
import styles from './PatientTriageBooking.module.css';

interface PatientTriageBookingProps {
  currentUser: User | null;
}

const RAIL_STEPS = [
  { num: '01', label: 'Symptoms', hint: 'Complaint, timeline & flags' },
  { num: '02', label: 'AI Triage', hint: 'Urgency & specialist match' },
  { num: '03', label: 'Doctor & Slot', hint: 'Live schedule & 10-min hold' },
  { num: '04', label: 'Checkout', hint: 'Fee breakdown & confirmation' },
] as const;

const ASSESSING_MESSAGES = [
  'Analyzing symptom timeline…',
  'Screening safety indicators…',
  'Matching the right specialist…',
];

const UPLOAD_CATEGORY_TABS: Array<{ id: UploadCategory; label: string }> = [
  { id: 'SYMPTOM_IMAGE', label: 'Photo' },
  { id: 'PRIOR_PRESCRIPTION', label: 'Prescription' },
  { id: 'LAB_REPORT', label: 'Lab report' },
];

const RAIL_SPRING = { type: 'spring' as const, stiffness: 340, damping: 32, mass: 0.8 };

export const PatientTriageBooking: React.FC<PatientTriageBookingProps> = ({ currentUser }) => {
  const flow = useTriageBookingFlow(currentUser);
  const reducedMotion = useReducedMotion();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [assessMsgIdx, setAssessMsgIdx] = useState(0);

  useEffect(() => {
    if (!flow.assessing) {
      setAssessMsgIdx(0);
      return;
    }
    const timer = window.setInterval(() => {
      setAssessMsgIdx((idx) => (idx + 1) % ASSESSING_MESSAGES.length);
    }, 1600);
    return () => window.clearInterval(timer);
  }, [flow.assessing]);

  if (flow.confirmed) {
    return (
      <AppointmentConfirmedView
        confirmed={flow.confirmed}
        paymentInfo={flow.paymentInfo}
        currentUser={currentUser}
        patientPhone={flow.patientPhone}
        selectedDoctor={flow.selectedDoctor}
        assessment={flow.assessment}
        uploadedAttachments={flow.attachments}
        appliedCoupon={
          flow.appliedCoupon
            ? {
                code: flow.appliedCoupon.code,
                discountRupees: flow.discountPaise / 100,
                discountLabel: flow.appliedCoupon.badge,
              }
            : null
        }
        onReset={flow.resetFlow}
      />
    );
  }

  // Derive 4-step live progression index from real booking flow state
  const activeRailIndex =
    flow.step === 1
      ? 0
      : flow.step === 2
        ? 1
        : flow.selectedSlotId
          ? 3
          : 2;

  const durationLabel =
    DURATION_OPTIONS.find((opt) => opt.d === flow.durationDays)?.l ||
    `${flow.durationDays}d`;

  const subQuestions = [
    <div key="q0" className={styles.questionInner}>
      <div className={styles.kicker}>About you · 1 of 6</div>
      <h1 className={styles.heading}>What&apos;s bothering you?</h1>
      <p className={styles.subheading}>In your own words — a sentence is plenty.</p>
      <Textarea
        aria-label="Describe your main symptom or concern"
        value={flow.chiefComplaint}
        onChange={(e) => {
          flow.setChiefComplaint(e.target.value);
          flow.setComplaintError(false);
        }}
        placeholder="e.g. I've had a bad headache and felt dizzy since yesterday"
        rows={5}
        error={flow.complaintError ? 'Please describe your symptoms to continue.' : undefined}
      />
    </div>,

    <div key="q1" className={styles.questionInner}>
      <div className={styles.kicker}>Symptoms · 2 of 6</div>
      <h1 className={styles.heading}>Anything specific you&apos;re noticing?</h1>
      <p className={styles.subheading}>Tap any that apply — or skip if none fit.</p>
      <div className={styles.symptomGrid}>
        {COMMON_SYMPTOMS.map((symptom) => {
          const active = flow.selectedSymptoms.includes(symptom);
          return (
            <motion.button
              key={symptom}
              type="button"
              whileTap={reducedMotion ? undefined : { scale: 0.97 }}
              transition={RAIL_SPRING}
              aria-pressed={active}
              onClick={() => flow.toggleSymptom(symptom)}
              className={`${styles.symptomChip} ${active ? styles.symptomChipActive : ''}`.trim()}
            >
              {active && <Check size={14} strokeWidth={2.5} aria-hidden="true" />}
              <span>{symptom}</span>
            </motion.button>
          );
        })}
      </div>
    </div>,

    <div key="q2" className={styles.questionInner}>
      <div className={styles.kicker}>Timeline · 3 of 6</div>
      <h1 className={styles.heading}>How long has this been going on?</h1>
      <p className={styles.subheading}>An estimate is completely fine.</p>
      <div className={styles.durationList}>
        {DURATION_OPTIONS.map((opt) => {
          const active = flow.durationDays === opt.d;
          return (
            <motion.button
              key={opt.d}
              type="button"
              whileTap={reducedMotion ? undefined : { scale: 0.99 }}
              transition={RAIL_SPRING}
              aria-pressed={active}
              onClick={() => flow.setDurationDays(opt.d)}
              className={`${styles.durationRow} ${active ? styles.durationRowActive : ''}`.trim()}
            >
              <span className={styles.durationLabel}>{opt.l}</span>
              <span className={styles.durationHint}>{opt.hint}</span>
              <span className={styles.durationCheck} aria-hidden="true">
                {active && <Check size={14} strokeWidth={2.6} />}
              </span>
            </motion.button>
          );
        })}
      </div>
    </div>,

    <div key="q3" className={styles.questionInner}>
      <div className={styles.kicker}>Discomfort · 4 of 6</div>
      <h1 className={styles.heading}>How much does it hurt?</h1>
      <p className={styles.subheading}>0 is none, 10 is the worst pain you can imagine.</p>
      <div className={styles.painReadout}>
        <div>
          <span className={styles.painNumber}>{flow.painLevel}</span>
          <span className={styles.painScaleMax}>/ 10</span>
        </div>
        <UrgencyTag
          level={flow.painLevel >= 8 ? 'EMERGENCY' : flow.painLevel >= 5 ? 'URGENT' : 'ROUTINE'}
          compact
        />
      </div>
      <input
        type="range"
        min={0}
        max={10}
        aria-label="Pain level from 0 to 10"
        value={flow.painLevel}
        onChange={(e) => flow.setPainLevel(Number(e.target.value))}
        className={styles.painSlider}
      />
      <div className={styles.painScaleLabels}>
        <span>0 · None</span>
        <span>{painWord(flow.painLevel)}</span>
        <span>10 · Unbearable</span>
      </div>
    </div>,

    <div key="q4" className={styles.questionInner}>
      <div className={styles.kicker}>Safety · 5 of 6</div>
      <h1 className={styles.heading}>Any of these right now?</h1>
      <p className={styles.subheading}>
        Helps us prioritize whether you need to be seen immediately.
      </p>
      <div className={styles.redFlagList}>
        {[
          {
            checked: flow.fever,
            set: flow.setFever,
            label: 'Fever or chills',
            desc: 'Elevated temperature, shivering, or night sweats',
          },
          {
            checked: flow.chestPain,
            set: flow.setChestPain,
            label: 'Chest tightness, pain, or pressure',
            desc: 'Squeezing sensation or radiating discomfort',
          },
          {
            checked: flow.shortnessOfBreath,
            set: flow.setShortnessOfBreath,
            label: 'Trouble catching your breath',
            desc: 'Shortness of breath at rest or light exertion',
          },
        ].map((item) => (
          <div
            key={item.label}
            className={`${styles.redFlagRow} ${item.checked ? styles.redFlagRowActive : ''}`.trim()}
          >
            <Checkbox
              checked={item.checked}
              onChange={item.set}
              label={item.label}
              description={item.desc}
            />
          </div>
        ))}
      </div>
      {(flow.chestPain || flow.shortnessOfBreath) && (
        <Banner tone="warning" className={styles.redFlagBanner}>
          If symptoms feel sudden or severe, please call <strong>108 / 112</strong> or go to the
          nearest emergency room rather than waiting for an online slot.
        </Banner>
      )}
    </div>,

    <div key="q5" className={styles.questionInner}>
      <div className={flow.isShortcut ? styles.kickerAccent : styles.kicker}>
        {flow.isShortcut
          ? flow.effectiveSpecialty
            ? `Fast lane · ${flow.effectiveSpecialty}`
            : 'Fast lane · Optional records'
          : 'Optional · 6 of 6'}
      </div>
      <h1 className={styles.heading}>Have a photo or report to share?</h1>
      <p className={styles.subheading}>
        A rash photo, lab report, or previous prescription helps the doctor prepare.
      </p>

      <div className={styles.uploadTabsWrap}>
        <SlidingTabs
          items={UPLOAD_CATEGORY_TABS}
          activeId={flow.uploadCategory}
          onChange={flow.setUploadCategory}
          layoutId="triage-upload-category"
          ariaLabel="Document category"
        />
      </div>

      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/*,application/pdf"
        className={styles.hiddenInput}
        onChange={(e) => flow.handleFileUpload(e.target.files)}
      />

      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        disabled={flow.uploading}
        className={styles.dropZone}
      >
        {flow.uploading ? (
          <Spinner size={20} label="Uploading document…" />
        ) : (
          <>
            <Upload size={22} aria-hidden="true" />
            <span className={styles.dropZoneTitle}>Tap to choose file</span>
            <span className={styles.dropZoneHint}>JPG, PNG, or PDF up to 10 MB</span>
          </>
        )}
      </button>

      {flow.uploadError && (
        <Banner tone="danger" className={styles.errorBannerGap}>
          {flow.uploadError}
        </Banner>
      )}

      {flow.attachments.length > 0 && (
        <div className={styles.attachmentList}>
          {flow.attachments.map((att) => (
            <div key={att.id} className={styles.attachmentRow}>
              <span className={styles.attachmentName}>
                <FileText size={15} aria-hidden="true" />
                <span>{att.fileName}</span>
              </span>
              <button
                type="button"
                onClick={() => flow.removeAttachment(att.id)}
                aria-label={`Remove ${att.fileName}`}
                className={styles.iconRemoveBtn}
              >
                <Trash2 size={15} aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>,
  ];

  const hasLiveSnapshot = Boolean(
    flow.chiefComplaint.trim() ||
      flow.selectedSymptoms.length > 0 ||
      flow.assessment ||
      flow.selectedDoctor ||
      flow.selectedSlot,
  );

  return (
    <EditorialPage className={styles.page}>
      <CouponFeedbackModal
        successData={flow.couponSuccessModal}
        errorData={flow.couponErrorModal}
        onClose={flow.closeCouponModals}
        onSelectCoupon={(code) => {
          flow.closeCouponModals();
          flow.handleApplyCoupon(code);
        }}
      />

      <div className={styles.splitShell}>
        {/* ==================== LEFT STICKY CONTEXT RAIL ==================== */}
        <aside className={styles.contextRail} aria-label="Guided triage progress">
          <div className={styles.railTop}>
            <span className={styles.railEyebrow}>
              {flow.isShortcut
                ? `VitaFlow · Fast Lane`
                : 'VitaFlow · Guided Care'}
            </span>
            <h2 className={styles.railTitle}>
              {flow.step === 1
                ? 'Tell us what you are feeling'
                : flow.step === 2
                  ? 'Clinical advisory ready'
                  : 'Match & reserve your visit'}
            </h2>
          </div>

          <ol className={styles.railSteps}>
            {RAIL_STEPS.map((s, idx) => {
              const isActive = idx === activeRailIndex;
              const isDone = idx < activeRailIndex;
              return (
                <li
                  key={s.num}
                  className={`${styles.railStepItem} ${
                    isActive
                      ? styles.railStepActive
                      : isDone
                        ? styles.railStepDone
                        : ''
                  }`.trim()}
                  aria-current={isActive ? 'step' : undefined}
                >
                  <div className={styles.railNodeCol} aria-hidden="true">
                    <span className={styles.railNode}>
                      {isDone ? <Check size={12} strokeWidth={3} /> : s.num}
                    </span>
                    {idx < RAIL_STEPS.length - 1 && (
                      <span
                        className={`${styles.railSpine} ${
                          isDone ? styles.railSpineDone : ''
                        }`.trim()}
                      />
                    )}
                  </div>
                  <div className={styles.railStepText}>
                    <div className={styles.railStepLabelRow}>
                      <span className={styles.railStepLabel}>{s.label}</span>
                      {idx === 0 && flow.step === 1 && !flow.isShortcut && (
                        <span className={styles.railSubCount}>{flow.subStep + 1} / 6</span>
                      )}
                    </div>
                    <span className={styles.railStepHint}>{s.hint}</span>
                    {idx === 0 && flow.step === 1 && !flow.isShortcut && (
                      <div className={styles.railProgressTrack} aria-hidden="true">
                        <motion.div
                          className={styles.railProgressFill}
                          initial={false}
                          animate={{ scaleX: (flow.subStep + 1) / 6 }}
                          transition={RAIL_SPRING}
                        />
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>

          {hasLiveSnapshot && (
            <div className={styles.snapshotBlock}>
              <span className={styles.snapshotEyebrow}>Live summary</span>

              {flow.chiefComplaint.trim() && (
                <p className={styles.snapshotQuote}>
                  &ldquo;{flow.chiefComplaint.trim()}&rdquo;
                </p>
              )}

              {flow.selectedSymptoms.length > 0 && (
                <div className={styles.snapshotChips}>
                  {flow.selectedSymptoms.slice(0, 5).map((sym) => (
                    <span key={sym} className={styles.snapshotChip}>
                      {sym}
                    </span>
                  ))}
                  {flow.selectedSymptoms.length > 5 && (
                    <span className={styles.snapshotChip}>
                      +{flow.selectedSymptoms.length - 5}
                    </span>
                  )}
                </div>
              )}

              {(flow.step >= 2 || flow.subStep >= 2) && (
                <div className={styles.snapshotMeta}>
                  <span>{durationLabel}</span>
                  <span>·</span>
                  <span>Pain {flow.painLevel}/10</span>
                  {flow.attachments.length > 0 && (
                    <>
                      <span>·</span>
                      <span>
                        {flow.attachments.length} file{flow.attachments.length === 1 ? '' : 's'}
                      </span>
                    </>
                  )}
                </div>
              )}

              {flow.selectedDoctor && (
                <div className={styles.snapshotDoctor}>
                  <DoctorPortrait
                    id={flow.selectedDoctor.id}
                    avatarUrl={flow.selectedDoctor.avatarUrl}
                    fullName={flow.selectedDoctor.fullName}
                    size={38}
                  />
                  <div className={styles.snapshotDoctorMeta}>
                    <span className={styles.snapshotDocName}>
                      {flow.selectedDoctor.fullName}
                    </span>
                    <span className={styles.snapshotDocSub}>
                      {flow.selectedSlot
                        ? formatSlot(flow.selectedSlot.slotAt)
                        : flow.selectedDoctor.specialty}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          <p className={styles.railGovernance}>
            AI triage output is advisory, not a formal diagnosis. A licensed physician always
            reviews your brief before diagnosis or treatment. (DR-15)
          </p>
        </aside>

        {/* ==================== RIGHT OPEN INTERACTIVE STAGE ==================== */}
        <main className={styles.stageMain}>
          {/* -------------------- STEP 1: GUIDED INTAKE -------------------- */}
          {flow.step === 1 && (
            <div className={styles.flowContainer}>
              <div className={styles.questionStage}>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={`sub-${flow.subStep}`}
                    initial={reducedMotion ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
                    transition={FADE_FAST}
                  >
                    {subQuestions[flow.subStep]}
                  </motion.div>
                </AnimatePresence>
              </div>

              {flow.assessing && (
                <div className={styles.aiAssessingWrap}>
                  <AiStatusPill label={ASSESSING_MESSAGES[assessMsgIdx]} active />
                  <p className={styles.aiAssessingNote}>
                    Building an advisory clinical summary for your physician to review.
                  </p>
                </div>
              )}

              {flow.triageError && (
                <Banner tone="danger" className={styles.errorBannerGap}>
                  {flow.triageError}
                </Banner>
              )}

              <div className={styles.stageActions}>
                {flow.isShortcut ? (
                  <Button variant="ghost" onClick={() => flow.navigate(-1)}>
                    <ArrowLeft size={15} aria-hidden="true" />
                    Back to doctor listing
                  </Button>
                ) : (
                  <Button
                    variant="secondary"
                    disabled={flow.subStep === 0 || flow.assessing}
                    onClick={() => flow.setSubStep((s) => Math.max(0, s - 1))}
                  >
                    <ArrowLeft size={15} aria-hidden="true" />
                    Back
                  </Button>
                )}

                {flow.isShortcut ? (
                  <Button variant="obsidian" onClick={() => flow.setStep(3)}>
                    {flow.attachments.length > 0
                      ? 'Continue to slot selection'
                      : 'Skip & pick slot'}
                    <ArrowRight size={15} aria-hidden="true" />
                  </Button>
                ) : flow.subStep < 5 ? (
                  <Button
                    variant="obsidian"
                    onClick={() => flow.setSubStep((s) => Math.min(5, s + 1))}
                  >
                    Next
                    <ArrowRight size={15} aria-hidden="true" />
                  </Button>
                ) : (
                  <Button
                    variant="obsidian"
                    loading={flow.assessing}
                    onClick={flow.handleAssess}
                  >
                    {flow.assessing ? 'Reviewing…' : 'Get recommendation'}
                    {!flow.assessing && <ArrowRight size={15} aria-hidden="true" />}
                  </Button>
                )}
              </div>
            </div>
          )}

          {/* -------------------- STEP 2: AI TRIAGE SUMMARY -------------------- */}
          {flow.step === 2 && flow.assessment && (
            <motion.div
              initial={reducedMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={CALM_SPRING}
              className={styles.flowContainer}
            >
              <div className={styles.reviewMeta}>
                <UrgencyTag level={flow.assessment.urgency} />
                {flow.assessment.aiPowered && (
                  <span className={styles.confidenceTag}>
                    AI assessed
                    {flow.assessment.confidence != null
                      ? ` · ${Math.round(flow.assessment.confidence * 100)}% confidence`
                      : ''}
                  </span>
                )}
              </div>

              <h1 className={styles.heading}>
                {friendlyUrgency(flow.assessment.urgency).label}
              </h1>
              <p className={styles.reviewLead}>
                {friendlyUrgency(flow.assessment.urgency).message}
              </p>

              <div className={styles.specialtyBand}>
                <span className={styles.specialtyIcon} aria-hidden="true">
                  <Stethoscope size={19} />
                </span>
                <div>
                  <span className={styles.specialtyLabel}>Recommended specialty</span>
                  <span className={styles.specialtyName}>
                    {flow.assessment.suggestedSpecialty}
                  </span>
                </div>
              </div>

              {flow.assessment.rationale && (
                <section className={styles.openSection}>
                  <h2 className={styles.sectionLabel}>Clinical reasoning</h2>
                  <p className={styles.rationaleText}>{flow.assessment.rationale}</p>
                </section>
              )}

              {flow.assessment.redFlags && flow.assessment.redFlags.length > 0 && (
                <section
                  className={`${styles.signalStrip} ${
                    flow.assessment.urgency === 'EMERGENCY' ? styles.signalStripHigh : ''
                  }`.trim()}
                >
                  <h2 className={styles.signalTitle}>
                    <AlertTriangle size={15} aria-hidden="true" />
                    Signals we noticed
                  </h2>
                  <ul className={styles.signalList}>
                    {flow.assessment.redFlags.map((flag, i) => (
                      <li key={i}>{flag}</li>
                    ))}
                  </ul>
                </section>
              )}

              {flow.assessment.recommendedActions &&
                flow.assessment.recommendedActions.length > 0 && (
                  <section className={styles.openSection}>
                    <h2 className={styles.sectionLabel}>What to do next</h2>
                    <ul className={styles.signalList}>
                      {flow.assessment.recommendedActions.map((action, i) => (
                        <li key={i}>{action}</li>
                      ))}
                    </ul>
                  </section>
                )}

              {flow.assessment.urgency === 'EMERGENCY' && (
                <Banner
                  tone="danger"
                  title="Immediate medical attention advised"
                  className={styles.errorBannerGap}
                >
                  Call <strong>108 / 112</strong> now if you cannot travel safely, or head to the
                  nearest emergency room.
                </Banner>
              )}

              <section className={styles.openSection}>
                <h2 className={styles.sectionLabel}>What you told us</h2>
                <p className={styles.recapText}>
                  You told us: &ldquo;{flow.assessment.chiefComplaint}.&rdquo;
                  {flow.assessment.symptoms.length > 0 && (
                    <> You mentioned {flow.assessment.symptoms.join(', ').toLowerCase()}.</>
                  )}{' '}
                  Pain {flow.assessment.painLevel}/10, going on for {flow.assessment.durationDays}{' '}
                  day{flow.assessment.durationDays === 1 ? '' : 's'}.
                  {(flow.assessment.chestPain || flow.assessment.shortnessOfBreath) && (
                    <> You also flagged chest or breathing trouble.</>
                  )}
                </p>
              </section>

              <div className={styles.stageActions}>
                <Button
                  variant="secondary"
                  onClick={() => {
                    flow.setStep(1);
                    flow.setSubStep(5);
                  }}
                >
                  <ArrowLeft size={15} aria-hidden="true" />
                  Back
                </Button>
                <Button variant="obsidian" onClick={() => flow.setStep(3)}>
                  Pick doctor &amp; payment
                  <ArrowRight size={15} aria-hidden="true" />
                </Button>
              </div>

              <p className={styles.advisoryFoot}>
                This is advisory, not a diagnosis. A doctor always reviews before any treatment.
                (DR-15)
              </p>
            </motion.div>
          )}

          {/* -------------------- STEP 3 & 4: DOCTOR, SLOTS & CHECKOUT -------------------- */}
          {flow.step === 3 && (flow.assessment || flow.isShortcut) && (
            <form onSubmit={flow.handleLivePaymentBooking} className={styles.checkoutForm}>
              {flow.isShortcut ? (
                <header className={styles.checkoutHeader}>
                  <div className={styles.shortcutBar}>
                    <Button variant="ghost" size="sm" onClick={() => flow.navigate(-1)}>
                      <ArrowLeft size={14} aria-hidden="true" />
                      Back to doctor listing
                    </Button>
                    <Button
                      variant="soft"
                      size="sm"
                      onClick={() => {
                        flow.setStep(1);
                        flow.setSubStep(5);
                      }}
                    >
                      <Upload size={13} aria-hidden="true" />
                      {flow.attachments.length > 0
                        ? `Edit shared reports (${flow.attachments.length})`
                        : 'Attach photo or report'}
                    </Button>
                  </div>
                  <div className={styles.kickerAccent}>
                    Fast lane · {flow.effectiveSpecialty}
                  </div>
                  <h1 className={styles.heading}>Pick your doctor, time &amp; checkout</h1>
                  <p className={styles.subheading}>
                    You skipped the symptom check because you already know what you need.{' '}
                    <a href="/book" className={styles.shortcutLink}>
                      Answer symptom questions instead
                    </a>
                  </p>

                  <Banner tone="warning" className={styles.shortcutBanner}>
                    If this feels urgent — chest pain, trouble breathing, heavy bleeding, or
                    confusion — call <strong>108</strong> now, or{' '}
                    <a href="/book" className={styles.shortcutLink}>
                      run a quick symptom check
                    </a>{' '}
                    first.
                  </Banner>

                  <div className={styles.shortcutIntakeWrap}>
                    <Textarea
                      id="shortcut-intake"
                      label={`One quick thing — why are you seeing a ${flow.effectiveSpecialty} today?`}
                      value={flow.shortcutIntake}
                      onChange={(e) => {
                        flow.setShortcutIntake(e.target.value);
                        if (flow.shortcutIntakeError && e.target.value.trim()) {
                          flow.setShortcutIntakeError(false);
                        }
                      }}
                      placeholder="A sentence is plenty — e.g. 'Chest tightness after exercise for the past week.'"
                      rows={3}
                      error={
                        flow.shortcutIntakeError
                          ? 'The doctor needs at least a short sentence to prep for your visit.'
                          : undefined
                      }
                    />
                  </div>
                </header>
              ) : (
                <header className={styles.checkoutHeader}>
                  <div className={styles.kicker}>Specialist match &amp; reservation</div>
                  <h1 className={styles.heading}>Pick your doctor, time &amp; checkout</h1>
                  <p className={styles.subheading}>
                    Select your specialist, reserve a slot with a 10-minute lock, and confirm your
                    visit.
                  </p>
                </header>
              )}

              <div className={styles.checkoutSplit}>
                {/* ---- Selection Stream (Open Hairline Sections) ---- */}
                <div className={styles.selectionStream}>
                  <section className={styles.streamSection}>
                    <div className={styles.streamHeader}>
                      <h2 className={styles.panelTitle}>Consultation mode</h2>
                    </div>
                    <SlidingTabs
                      items={[
                        {
                          id: 'VIDEO' as const,
                          label: (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                              <Video size={14} aria-hidden="true" /> Video call
                            </span>
                          ),
                        },
                        {
                          id: 'IN_PERSON' as const,
                          label: (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                              <MapPin size={14} aria-hidden="true" /> In person
                            </span>
                          ),
                        },
                      ]}
                      activeId={flow.consultationType}
                      onChange={flow.setConsultationType}
                      layoutId="booking-consultation-mode"
                      ariaLabel="Consultation mode"
                    />
                  </section>

                  <section className={styles.streamSection}>
                    <div className={styles.streamHeader}>
                      <h2 className={styles.panelTitle}>
                        Specialists in {flow.effectiveSpecialty}
                      </h2>
                      {flow.doctors.length > 0 && (
                        <span className={styles.panelHint}>{flow.doctors.length} available</span>
                      )}
                    </div>

                    {flow.doctorsLoading && (
                      <div className={styles.centerSpinner}>
                        <Spinner label="Loading specialists…" />
                      </div>
                    )}

                    {flow.doctorsError && <Banner tone="danger">{flow.doctorsError}</Banner>}

                    {!flow.doctorsLoading && !flow.doctorsError && flow.doctors.length === 0 && (
                      <div className={styles.emptyInline}>No doctors available right now.</div>
                    )}

                    <div className={styles.doctorRows}>
                      {flow.doctors.map((doc) => {
                        const selected = flow.selectedDoctorId === doc.id;
                        const expanded = flow.expandedDoctorId === doc.id;
                        const hasExtra = Boolean(
                          doc.bio ||
                            doc.yearsExperience ||
                            doc.consultationFee ||
                            doc.languages ||
                            (doc.reviewCount ?? 0) > 0,
                        );
                        const shortName = doc.fullName.replace(/,.*$/, '').trim();

                        return (
                          <div
                            key={doc.id}
                            className={`${styles.doctorRowItem} ${
                              selected ? styles.doctorRowSelected : ''
                            }`.trim()}
                          >
                            <button
                              type="button"
                              onClick={() => flow.setSelectedDoctorId(doc.id)}
                              className={styles.doctorSelectBtn}
                              aria-pressed={selected}
                            >
                              <span className={styles.doctorIdentity}>
                                <DoctorPortrait
                                  id={doc.id}
                                  avatarUrl={doc.avatarUrl}
                                  fullName={doc.fullName}
                                  size={48}
                                />
                                <span className={styles.doctorInfo}>
                                  <span className={styles.doctorName}>{doc.fullName}</span>
                                  <span className={styles.doctorSub}>
                                    {doc.specialty} · {doc.hospital}
                                  </span>
                                </span>
                              </span>
                              <span className={styles.doctorStats}>
                                <span className={styles.doctorRating}>
                                  <Star size={12} fill="currentColor" aria-hidden="true" />
                                  {Number(doc.rating).toFixed(1)}
                                </span>
                                <span className={styles.doctorSlotsCount}>
                                  {selected
                                    ? flow.slotsLoading
                                      ? '…'
                                      : `${flow.availableSlots.length} open`
                                    : `${doc.openSlotCount} open`}{' '}
                                  slots
                                </span>
                              </span>
                            </button>

                            {hasExtra && (
                              <div className={styles.doctorMoreRow}>
                                <button
                                  type="button"
                                  aria-expanded={expanded}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    flow.setExpandedDoctorId(expanded ? '' : doc.id);
                                  }}
                                  className={styles.doctorMoreBtn}
                                >
                                  {expanded ? (
                                    <>
                                      <ChevronUp size={13} aria-hidden="true" /> Less
                                    </>
                                  ) : (
                                    <>
                                      <ChevronDown size={13} aria-hidden="true" /> More about{' '}
                                      {shortName}
                                    </>
                                  )}
                                </button>
                              </div>
                            )}

                            <ExpandPanel open={expanded && hasExtra}>
                              <div className={styles.doctorDetails}>
                                <div className={styles.doctorFacts}>
                                  {doc.yearsExperience != null && (
                                    <span>
                                      <strong>{doc.yearsExperience}</strong> yrs experience
                                    </span>
                                  )}
                                  {doc.languages && (
                                    <span>
                                      Speaks <strong>{doc.languages}</strong>
                                    </span>
                                  )}
                                  {doc.consultationFee != null && (
                                    <span>
                                      Consultation ₹
                                      <strong>{Number(doc.consultationFee).toFixed(0)}</strong>
                                    </span>
                                  )}
                                  {(doc.reviewCount ?? 0) > 0 && (
                                    <span>
                                      <strong>{doc.reviewCount}</strong> patient reviews
                                    </span>
                                  )}
                                </div>
                                {doc.bio && <p className={styles.doctorBio}>{doc.bio}</p>}
                              </div>
                            </ExpandPanel>
                          </div>
                        );
                      })}
                    </div>
                  </section>

                  <section className={styles.streamSection}>
                    <div className={styles.streamHeader}>
                      <h2 className={styles.panelTitle}>Pick consultation day &amp; time</h2>
                      {flow.reservingSlot ? (
                        <Spinner size={13} label="Reserving hold…" />
                      ) : flow.slotsLoading ? (
                        <Spinner size={13} label="Updating…" />
                      ) : null}
                    </div>

                    <div className={styles.dayStrip} role="listbox" aria-label="Consultation days">
                      {flow.scheduleDays.map((day) => {
                        const selected = flow.selectedDayISO === day.dateISO;
                        const hasSlots = day.slots.length > 0;
                        const badgeClass = hasSlots
                          ? selected
                            ? styles.dayCountSelected
                            : styles.dayCountOpen
                          : day.isWeekend
                            ? styles.dayCountWeekend
                            : '';
                        return (
                          <button
                            key={day.dateISO}
                            type="button"
                            role="option"
                            aria-selected={selected}
                            onClick={() => flow.selectDay(day.dateISO)}
                            className={`${styles.dayPill} ${
                              selected ? styles.dayPillActive : ''
                            }`.trim()}
                          >
                            <span className={styles.dayName}>{day.dayName}</span>
                            <span className={styles.dayDate}>{day.dateFormatted}</span>
                            <span className={`${styles.dayCount} ${badgeClass}`.trim()}>
                              {hasSlots
                                ? `${day.slots.length} open`
                                : day.isWeekend
                                  ? 'Holiday'
                                  : 'No slots'}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div className={styles.slotsWrap}>
                      <div className={styles.slotsHeader}>
                        Open times
                        {flow.currentDay
                          ? ` — ${flow.currentDay.weekday}, ${flow.currentDay.dateFormatted}`
                          : ''}
                      </div>

                      {flow.currentDaySlots.length === 0 ? (
                        <div className={styles.slotsEmpty}>
                          <div className={styles.slotsEmptyTitle}>
                            {flow.currentDay?.isWeekend ? 'No weekend slots' : 'No open slots'}
                          </div>
                          <div className={styles.slotsEmptyBody}>
                            {flow.currentDay?.isWeekend
                              ? 'This doctor has no open slots on this day. Try an open day from the strip above.'
                              : 'No slots are available on this day. Try another day from the strip above.'}
                          </div>
                        </div>
                      ) : (
                        <div className={styles.slotGrid}>
                          {flow.currentDaySlots.map((slot) => {
                            const selected = flow.selectedSlotId === slot.id;
                            const isHeldByOther = Boolean(slot.onHold && !slot.heldByYou);
                            return (
                              <motion.button
                                key={slot.id}
                                type="button"
                                whileTap={isHeldByOther || reducedMotion ? undefined : { scale: 0.97 }}
                                transition={RAIL_SPRING}
                                disabled={isHeldByOther || flow.reservingSlot}
                                onClick={() => flow.handleSlotClick(slot)}
                                aria-pressed={selected}
                                className={[
                                  styles.slotChip,
                                  selected ? styles.slotChipActive : '',
                                  isHeldByOther ? styles.slotChipHeld : '',
                                ]
                                  .filter(Boolean)
                                  .join(' ')}
                              >
                                <Clock size={12} aria-hidden="true" />
                                <span>{normalizeSlotTime(new Date(slot.slotAt))}</span>
                                {typeof slot.capacity === 'number' &&
                                  typeof slot.remainingCapacity === 'number' && (
                                    <span className={styles.slotCap}>
                                      ({slot.remainingCapacity}/{slot.capacity})
                                    </span>
                                  )}
                                {isHeldByOther && <span className={styles.slotCap}>(Hold)</span>}
                              </motion.button>
                            );
                          })}
                        </div>
                      )}

                      {flow.selectedSlot &&
                        flow.holdSecondsRemaining !== null &&
                        flow.holdSecondsRemaining > 0 && (
                          <div className={styles.holdBar} role="status" aria-live="polite">
                            <span className={styles.holdLabel}>
                              <Lock size={14} aria-hidden="true" />
                              Slot exclusively reserved for you
                            </span>
                            <span className={styles.holdTimer}>
                              {Math.floor(flow.holdSecondsRemaining / 60)}:
                              {String(flow.holdSecondsRemaining % 60).padStart(2, '0')}
                            </span>
                          </div>
                        )}

                      {flow.slotReservationMessage && (
                        <Banner tone="warning" className={styles.holdWarning}>
                          {flow.slotReservationMessage}
                        </Banner>
                      )}
                    </div>
                  </section>

                  <div className={styles.backLinkRow}>
                    <Button
                      variant="ghost"
                      onClick={() => {
                        if (flow.isShortcut) {
                          flow.setStep(1);
                          flow.setSubStep(5);
                        } else {
                          flow.setStep(2);
                        }
                      }}
                    >
                      <ArrowLeft size={15} aria-hidden="true" />
                      {flow.isShortcut ? 'Back to records' : 'Back to clinical review'}
                    </Button>
                  </div>
                </div>

                {/* ---- Matte Obsidian Checkout Summary Rail ---- */}
                <aside className={styles.checkoutRail} aria-label="Checkout summary">
                  <div className={styles.obsidianPanel}>
                    <div className={styles.obsidianHead}>
                      <span className={styles.obsidianEyebrow}>Checkout</span>
                      <h2 className={styles.obsidianHeading}>Visit summary</h2>
                    </div>

                    <div className={styles.obsidianRows}>
                      <div className={styles.obsidianRow}>
                        <span className={styles.obsidianLabel}>Specialty</span>
                        <span className={styles.obsidianValue}>{flow.effectiveSpecialty}</span>
                      </div>
                      <div className={styles.obsidianRow}>
                        <span className={styles.obsidianLabel}>Doctor</span>
                        <span className={styles.obsidianValue}>
                          {flow.selectedDoctor
                            ? flow.selectedDoctor.fullName
                            : 'Select a specialist'}
                        </span>
                      </div>
                      <div className={styles.obsidianRow}>
                        <span className={styles.obsidianLabel}>Time</span>
                        <span className={`${styles.obsidianValue} ${styles.monoValue}`}>
                          {flow.selectedSlot
                            ? formatSlot(flow.selectedSlot.slotAt)
                            : 'Select a slot'}
                        </span>
                      </div>
                      <div className={styles.obsidianRow}>
                        <span className={styles.obsidianLabel}>Mode</span>
                        <span className={styles.obsidianValue}>
                          {flow.consultationType === 'VIDEO' ? 'Video call' : 'In person'}
                        </span>
                      </div>
                      {flow.attachments.length > 0 && (
                        <div className={styles.obsidianRow}>
                          <span className={styles.obsidianLabel}>Attachments</span>
                          <span className={`${styles.obsidianValue} ${styles.monoValue}`}>
                            {flow.attachments.length} file
                            {flow.attachments.length === 1 ? '' : 's'}
                          </span>
                        </div>
                      )}
                      <div className={styles.obsidianRow}>
                        <span className={styles.obsidianLabel}>Consultation fee</span>
                        <span className={`${styles.obsidianValue} ${styles.monoValue}`}>
                          ₹500.00
                        </span>
                      </div>
                    </div>

                    {/* Coupon entry */}
                    <div className={styles.couponRow}>
                      <input
                        type="text"
                        aria-label="Promo code"
                        placeholder="Promo code (e.g. PULSE50)"
                        value={flow.couponInput}
                        onChange={(e) => flow.setCouponInput(e.target.value.toUpperCase())}
                        className={styles.obsidianInput}
                      />
                      {flow.appliedCoupon ? (
                        <button
                          type="button"
                          onClick={flow.handleRemoveCoupon}
                          className={styles.obsidianCouponBtn}
                        >
                          Remove
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => flow.handleApplyCoupon()}
                          className={styles.obsidianCouponBtn}
                        >
                          <Tag size={13} aria-hidden="true" />
                          Apply
                        </button>
                      )}
                    </div>

                    {flow.couponSuccess && (
                      <div className={styles.couponMsgSuccess}>{flow.couponSuccess}</div>
                    )}
                    {flow.couponError && (
                      <div className={styles.couponMsgError} role="alert">
                        {flow.couponError}
                      </div>
                    )}

                    <div className={styles.demoCoupons}>
                      <span className={styles.demoCouponsLabel}>Demo:</span>
                      {TEST_COUPONS.slice(0, 4).map((c) => (
                        <button
                          key={c.code}
                          type="button"
                          onClick={() => flow.handleApplyCoupon(c.code)}
                          className={styles.demoCouponPill}
                        >
                          {c.code} ({c.badge})
                        </button>
                      ))}
                    </div>

                    <div className={styles.obsidianTotalRow}>
                      <div>
                        <span className={styles.obsidianTotalLabel}>Total Payable</span>
                        {flow.discountPaise > 0 && (
                          <span className={styles.savingsNote}>
                            Saved ₹{(flow.discountPaise / 100).toFixed(2)}
                          </span>
                        )}
                      </div>
                      <span className={styles.obsidianTotalAmount}>
                        ₹{(flow.payablePaise / 100).toFixed(2)}
                      </span>
                    </div>

                    <div className={styles.phoneWrap}>
                      <label htmlFor="triage-patient-phone" className={styles.obsidianFieldLabel}>
                        Mobile number for WhatsApp &amp; SMS receipt
                      </label>
                      <input
                        id="triage-patient-phone"
                        type="tel"
                        value={flow.patientPhone}
                        onChange={(e) => flow.setPatientPhone(e.target.value)}
                        placeholder="+919876543210"
                        className={styles.obsidianInput}
                      />
                    </div>

                    {flow.bookingError && (
                      <Banner tone="danger" className={styles.errorBannerGap}>
                        {flow.bookingError}
                      </Banner>
                    )}

                    <div className={styles.payActions}>
                      <button
                        type="submit"
                        disabled={flow.booking || !flow.selectedDoctorId || !flow.selectedSlotId}
                        className={styles.obsidianPrimaryBtn}
                      >
                        {flow.booking ? (
                          'Processing…'
                        ) : flow.payablePaise === 0 ? (
                          <>
                            <Check size={16} aria-hidden="true" />
                            <span>Confirm Free Consultation</span>
                          </>
                        ) : (
                          <>
                            <CreditCard size={16} aria-hidden="true" />
                            <span>Pay ₹{(flow.payablePaise / 100).toFixed(0)} with Razorpay</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={flow.handleTestBooking}
                        disabled={flow.booking || !flow.selectedDoctorId || !flow.selectedSlotId}
                        title="Dev/Test: Bypass Razorpay and book immediately with a simulated payment ID"
                        className={styles.obsidianGhostBtn}
                      >
                        <Zap size={14} aria-hidden="true" />
                        <span>Instant Pass (Dev/Test)</span>
                      </button>
                    </div>
                  </div>

                  <p className={styles.demoPayNote}>
                    <strong>Demo payment mode:</strong> Razorpay is running with placeholder
                    credentials. Use <strong>Instant Pass</strong> for testing, or configure{' '}
                    <code className={styles.monoCode}>RAZORPAY_KEY_ID</code> in the backend
                    environment.
                  </p>
                </aside>
              </div>
            </form>
          )}
        </main>
      </div>
    </EditorialPage>
  );
};
