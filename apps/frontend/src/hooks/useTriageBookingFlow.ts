import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type {
  Appointment,
  Attachment,
  ConsultationType,
  Doctor,
  Slot,
  TriageAssessment,
  User,
} from '../types';
import {
  appointmentsApi,
  doctorsApi,
  filesApi,
  paymentsApi,
  slotsApi,
  triageApi,
} from '../services/api';
import {
  clearBookingDraft,
  loadBookingDraft,
  saveBookingDraft,
} from '../services/bookingDraft';
import type {
  CouponErrorData,
  CouponSuccessData,
} from '../components/CouponFeedbackModal';

export interface DiscountCoupon {
  code: string;
  description: string;
  type: 'PERCENT' | 'FLAT' | 'FIXED';
  value: number;
  badge: string;
}

export const BASE_CONSULTATION_FEE_PAISE = 50000;

export const TEST_COUPONS: DiscountCoupon[] = [
  { code: 'PULSE50', description: '50% Flat Off Consultation', type: 'PERCENT', value: 50, badge: '50% OFF' },
  { code: 'CARE100', description: '₹100 Instant Medical Credit', type: 'FLAT', value: 100, badge: '₹100 OFF' },
  { code: 'HEALTH1', description: 'Pay ₹1 Special Gateway Test Coin', type: 'FIXED', value: 1, badge: '₹1 TEST' },
  { code: 'PULSE90', description: '90% Healthcare Subsidy', type: 'PERCENT', value: 90, badge: '90% OFF' },
  { code: 'FREECONSULT', description: '100% Free Consultation', type: 'PERCENT', value: 100, badge: '100% FREE' },
];

export const COMMON_SYMPTOMS = [
  'Fever',
  'Cough',
  'Headache',
  'Chest tightness',
  'Stomach pain',
  'Rash',
  'Dizziness',
  'Joint swelling',
  'Sore throat',
  'Trouble breathing',
];

export const DURATION_OPTIONS = [
  { d: 1, l: 'Started today', hint: 'Under 24 hours' },
  { d: 3, l: 'A few days', hint: '2–4 days' },
  { d: 7, l: 'About a week', hint: '5–8 days' },
  { d: 14, l: 'Over a week', hint: 'Ongoing symptoms' },
] as const;

export type UploadCategory = 'SYMPTOM_IMAGE' | 'PRIOR_PRESCRIPTION' | 'LAB_REPORT';

export interface PaymentInfo {
  orderId: string;
  paymentId: string;
  amountPaise: number;
  status: string;
  pdfUrl: string;
}

export interface ScheduleDay {
  dateISO: string;
  dayName: string;
  dateFormatted: string;
  weekday: string;
  isWeekend: boolean;
  slots: Slot[];
}

export interface SpotIntakePreset {
  label: string;
  chiefComplaint: string;
  selectedSymptoms: string[];
  durationDays: number;
  painLevel: number;
  fever: boolean;
  chestPain: boolean;
  shortnessOfBreath: boolean;
}

const DEFAULT_PRESET: SpotIntakePreset = {
  label: '',
  chiefComplaint: '',
  selectedSymptoms: [],
  durationDays: 2,
  painLevel: 4,
  fever: false,
  chestPain: false,
  shortnessOfBreath: false,
};

export const SPOT_INTAKE_PRESETS: Record<string, SpotIntakePreset> = {
  chest: {
    label: 'Chest & Heart',
    chiefComplaint:
      'Sharp chest tightness, squeezing pressure radiating to arm, and shortness of breath upon exertion.',
    selectedSymptoms: ['Chest tightness', 'Trouble breathing'],
    durationDays: 1,
    painLevel: 7,
    fever: false,
    chestPain: true,
    shortnessOfBreath: true,
  },
  head: {
    label: 'Head & Face',
    chiefComplaint: 'Severe headache with throbbing behind the eyes; sensitive to light.',
    selectedSymptoms: ['Headache'],
    durationDays: 2,
    painLevel: 7,
    fever: false,
    chestPain: false,
    shortnessOfBreath: false,
  },
  mental: {
    label: 'Mind & Mood',
    chiefComplaint:
      'Persistent low mood, poor sleep and trouble concentrating for the past two weeks.',
    selectedSymptoms: ['Dizziness'],
    durationDays: 14,
    painLevel: 3,
    fever: false,
    chestPain: false,
    shortnessOfBreath: false,
  },
  abdomen: {
    label: 'Stomach & Belly',
    chiefComplaint: 'Cramping stomach pain around the belly button with nausea after meals.',
    selectedSymptoms: ['Stomach pain'],
    durationDays: 3,
    painLevel: 6,
    fever: false,
    chestPain: false,
    shortnessOfBreath: false,
  },
  knee: {
    label: 'Knee & Joint',
    chiefComplaint: 'Swollen right knee with stiff aching pain after walking or climbing stairs.',
    selectedSymptoms: ['Joint swelling'],
    durationDays: 5,
    painLevel: 5,
    fever: false,
    chestPain: false,
    shortnessOfBreath: false,
  },
  ankle: {
    label: 'Ankle & Foot',
    chiefComplaint: 'Twisted ankle with tenderness on the outer side and mild swelling.',
    selectedSymptoms: ['Joint swelling'],
    durationDays: 2,
    painLevel: 6,
    fever: false,
    chestPain: false,
    shortnessOfBreath: false,
  },
  upper_back: {
    label: 'Upper Back & Shoulders',
    chiefComplaint:
      'Persistent tension knots and aching between the shoulder blades from desk posture.',
    selectedSymptoms: ['Joint swelling'],
    durationDays: 7,
    painLevel: 4,
    fever: false,
    chestPain: false,
    shortnessOfBreath: false,
  },
  lower_back: {
    label: 'Lower Back & Lumbar',
    chiefComplaint:
      'Sharp shooting pain across lower back when bending forward or standing up.',
    selectedSymptoms: ['Joint swelling'],
    durationDays: 4,
    painLevel: 7,
    fever: false,
    chestPain: false,
    shortnessOfBreath: false,
  },
  hips_back: {
    label: 'Hips & Pelvis',
    chiefComplaint: 'Deep hip aching with stiffness during morning movements.',
    selectedSymptoms: ['Joint swelling'],
    durationDays: 10,
    painLevel: 5,
    fever: false,
    chestPain: false,
    shortnessOfBreath: false,
  },
  neck_back: {
    label: 'Neck & Cervical',
    chiefComplaint:
      'Stiff neck with limited rotation and pain radiating towards upper shoulders.',
    selectedSymptoms: ['Joint swelling'],
    durationDays: 3,
    painLevel: 5,
    fever: false,
    chestPain: false,
    shortnessOfBreath: false,
  },
  calf: {
    label: 'Calf & Lower Leg',
    chiefComplaint: 'Sudden calf cramping with tightness during evening walks.',
    selectedSymptoms: ['Joint swelling'],
    durationDays: 2,
    painLevel: 5,
    fever: false,
    chestPain: false,
    shortnessOfBreath: false,
  },
  joints: {
    label: 'Joints & Arthritis',
    chiefComplaint: 'Multiple aching joints with stiffness and mild morning swelling.',
    selectedSymptoms: ['Joint swelling'],
    durationDays: 14,
    painLevel: 6,
    fever: false,
    chestPain: false,
    shortnessOfBreath: false,
  },
  skin: {
    label: 'Skin & Dermatology',
    chiefComplaint: 'Itchy reddish rash across forearms with mild flaking and irritation.',
    selectedSymptoms: ['Rash'],
    durationDays: 4,
    painLevel: 3,
    fever: false,
    chestPain: false,
    shortnessOfBreath: false,
  },
  reproductive: {
    label: 'Reproductive & Pelvic',
    chiefComplaint:
      'Lower abdominal pelvic dull ache with burning sensation during urination.',
    selectedSymptoms: ['Stomach pain'],
    durationDays: 3,
    painLevel: 5,
    fever: false,
    chestPain: false,
    shortnessOfBreath: false,
  },
};

export function inferPresetFromComplaint(text: string): SpotIntakePreset {
  const l = text.toLowerCase();
  const sym: string[] = [];
  let fever = false;
  let chestPain = false;
  let sob = false;
  let pain = 4;
  let days = 3;
  if (/(chest|heart|cardiac|angina)/.test(l)) {
    sym.push('Chest tightness');
    chestPain = true;
    pain = 6;
    days = 1;
  }
  if (/(breath|dyspnea|suffocat)/.test(l)) {
    sym.push('Trouble breathing');
    sob = true;
    pain = Math.max(pain, 6);
  }
  if (/(head|migraine)/.test(l)) {
    sym.push('Headache');
    pain = Math.max(pain, 5);
  }
  if (/(fever|chill|temperature)/.test(l)) {
    sym.push('Fever');
    fever = true;
  }
  if (/cough/.test(l)) sym.push('Cough');
  if (/(stomach|abdom|cramp|belly|nausea|bloat)/.test(l)) {
    sym.push('Stomach pain');
    pain = Math.max(pain, 5);
  }
  if (/(dizzy|faint|vertigo|lighthead)/.test(l)) sym.push('Dizziness');
  if (/(rash|allerg|hive|itch|skin)/.test(l)) sym.push('Rash');
  if (/(joint|swell|knee|ankle|back|neck)/.test(l)) sym.push('Joint swelling');
  if (/throat/.test(l)) sym.push('Sore throat');
  return {
    label: text.length > 30 ? text.slice(0, 28) + '…' : text,
    chiefComplaint: text,
    selectedSymptoms: sym.length ? sym : [],
    durationDays: days,
    painLevel: pain,
    fever,
    chestPain,
    shortnessOfBreath: sob,
  };
}

export function resolveSpotKey(raw: string | null): string | null {
  if (!raw) return null;
  const k = raw.toLowerCase().trim();
  if (SPOT_INTAKE_PRESETS[k]) return k;
  if (/(chest|heart|cardiac|angina)/.test(k)) return 'chest';
  if (/(head|migraine|brain|cranial)/.test(k)) return 'head';
  if (/(mental|mood|depress|anxiety)/.test(k)) return 'mental';
  if (/(abdom|stomach|belly|gut|liver)/.test(k)) return 'abdomen';
  if (/(knee)/.test(k)) return 'knee';
  if (/(ankle|foot)/.test(k)) return 'ankle';
  if (/(upper.?back)/.test(k)) return 'upper_back';
  if (/(lower.?back|lumbar)/.test(k)) return 'lower_back';
  if (/(hip)/.test(k)) return 'hips_back';
  if (/(neck|cervical)/.test(k)) return 'neck_back';
  if (/(calf|shin)/.test(k)) return 'calf';
  if (/(joint|arthrit)/.test(k)) return 'joints';
  if (/(skin|rash|derm)/.test(k)) return 'skin';
  if (/(reprod|urinary|pelv|uter|bladder)/.test(k)) return 'reproductive';
  return null;
}

export function calculatePayablePaise(
  coupon: DiscountCoupon | null,
): { payablePaise: number; discountPaise: number } {
  if (!coupon) return { payablePaise: BASE_CONSULTATION_FEE_PAISE, discountPaise: 0 };
  if (coupon.type === 'PERCENT') {
    if (coupon.value >= 100) {
      return { payablePaise: 0, discountPaise: BASE_CONSULTATION_FEE_PAISE };
    }
    const discount = Math.round(BASE_CONSULTATION_FEE_PAISE * (coupon.value / 100));
    return {
      payablePaise: Math.max(100, BASE_CONSULTATION_FEE_PAISE - discount),
      discountPaise: discount,
    };
  }
  if (coupon.type === 'FLAT') {
    const discount = coupon.value * 100;
    return {
      payablePaise: Math.max(100, BASE_CONSULTATION_FEE_PAISE - discount),
      discountPaise: discount,
    };
  }
  if (coupon.type === 'FIXED') {
    const payable = coupon.value * 100;
    return {
      payablePaise: payable,
      discountPaise: Math.max(0, BASE_CONSULTATION_FEE_PAISE - payable),
    };
  }
  return { payablePaise: BASE_CONSULTATION_FEE_PAISE, discountPaise: 0 };
}

export function friendlyUrgency(
  u: TriageAssessment['urgency'],
): { label: string; message: string } {
  if (u === 'EMERGENCY') {
    return {
      label: 'Please get seen right away',
      message:
        "What you described sounds serious. Please don't wait — get to a doctor now, or call 108 / 112 if you can't travel safely.",
    };
  }
  if (u === 'URGENT') {
    return {
      label: 'See a doctor today',
      message:
        "Your symptoms shouldn't wait. We've found the right specialist below — book a same-day slot if you can.",
    };
  }
  return {
    label: 'Nothing urgent',
    message:
      'Looks manageable. Pick any slot that works for you — same-day or later this week is fine.',
  };
}

export function painWord(p: number): string {
  if (p === 0) return 'None';
  if (p <= 3) return 'Mild';
  if (p <= 6) return 'Moderate';
  if (p <= 8) return 'Severe';
  return 'Unbearable';
}

export function formatSlot(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  const isTomorrow = d.toDateString() === tomorrow.toDateString();
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (sameDay) return `Today ${time}`;
  if (isTomorrow) return `Tomorrow ${time}`;
  return `${d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })} ${time}`;
}

export function normalizeSlotTime(d: Date): string {
  let h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12;
  if (h === 0) h = 12;
  return `${String(h).padStart(2, '0')}:${m} ${ampm}`;
}

export function getSlotDateISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

interface RazorpayResponse {
  razorpay_order_id?: string;
  razorpay_payment_id: string;
  razorpay_signature?: string;
}

interface RazorpayErrorResponse {
  error?: { description?: string };
}

interface RazorpayInstance {
  on: (event: 'payment.failed', handler: (resp: RazorpayErrorResponse) => void) => void;
  open: () => void;
}

type RazorpayConstructor = new (options: Record<string, unknown>) => RazorpayInstance;

function getWindowRazorpay(): RazorpayConstructor | undefined {
  return (window as unknown as { Razorpay?: RazorpayConstructor }).Razorpay;
}

export function useTriageBookingFlow(currentUser: User | null) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  /* Shortcut mode: patient landed here from a specialty tile or doctor profile
   * with ?specialty=X or ?doctorId=Y. Skips the symptom quiz and starts on the
   * optional photo/report upload step (subStep 5) before picking a slot & paying. */
  const shortcutSpecialty = useMemo(() => searchParams.get('specialty') || null, []); // eslint-disable-line react-hooks/exhaustive-deps
  const shortcutDoctorId = useMemo(() => searchParams.get('doctorId') || null, []); // eslint-disable-line react-hooks/exhaustive-deps
  const hasShortcutParams = Boolean(shortcutSpecialty || shortcutDoctorId);
  const [inferredSpecialty, setInferredSpecialty] = useState<string | null>(null);

  useEffect(() => {
    if (shortcutDoctorId && !shortcutSpecialty) {
      doctorsApi
        .get(shortcutDoctorId)
        .then((doc) => {
          if (doc?.specialty) setInferredSpecialty(doc.specialty);
        })
        .catch(() => {});
    }
  }, [shortcutDoctorId, shortcutSpecialty]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const initialPreset = useMemo<SpotIntakePreset>(() => {
    let hotspotKey = searchParams.get('hotspot') || searchParams.get('focus') || '';
    if (!hotspotKey) {
      try {
        const stored = sessionStorage.getItem('pulsecare_pending_hotspot');
        if (stored) {
          hotspotKey = stored;
          sessionStorage.removeItem('pulsecare_pending_hotspot');
        }
      } catch {
        /* sessionStorage fallback */
      }
    }
    const resolved = resolveSpotKey(hotspotKey);
    if (resolved && SPOT_INTAKE_PRESETS[resolved]) return SPOT_INTAKE_PRESETS[resolved];
    let complaintText = searchParams.get('complaint') || '';
    if (!complaintText) {
      try {
        const stored = sessionStorage.getItem('pulsecare_pending_complaint');
        if (stored) {
          complaintText = stored;
          sessionStorage.removeItem('pulsecare_pending_complaint');
        }
      } catch {
        /* sessionStorage fallback */
      }
    }
    if (complaintText) return inferPresetFromComplaint(complaintText);
    return DEFAULT_PRESET;
  }, [searchParams]);

  // Overall steps: 1 = intake (or photo/report subStep 5 in shortcut mode), 2 = AI review, 3 = pick doctor & time
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [subStep, setSubStep] = useState<number>(hasShortcutParams ? 5 : 0);
  const [shortcutIntake, setShortcutIntake] = useState('');
  const [shortcutIntakeError, setShortcutIntakeError] = useState(false);

  // Step 1 micro-intake fields
  const [chiefComplaint, setChiefComplaint] = useState(initialPreset.chiefComplaint);
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>(initialPreset.selectedSymptoms);
  const [durationDays, setDurationDays] = useState<number>(initialPreset.durationDays);
  const [painLevel, setPainLevel] = useState<number>(initialPreset.painLevel);
  const [fever, setFever] = useState<boolean>(initialPreset.fever);
  const [chestPain, setChestPain] = useState<boolean>(initialPreset.chestPain);
  const [shortnessOfBreath, setShortnessOfBreath] = useState<boolean>(
    initialPreset.shortnessOfBreath,
  );
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [uploadCategory, setUploadCategory] = useState<UploadCategory>('SYMPTOM_IMAGE');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [complaintError, setComplaintError] = useState(false);

  // Step 2 triage assessment
  const [assessment, setAssessment] = useState<TriageAssessment | null>(null);
  const [assessing, setAssessing] = useState(false);
  const [triageError, setTriageError] = useState<string | null>(null);

  // Step 3 doctor & scheduling
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [doctorsLoading, setDoctorsLoading] = useState(false);
  const [doctorsError, setDoctorsError] = useState<string | null>(null);
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>('');
  const [selectedSlotId, setSelectedSlotId] = useState<string>('');
  const [doctorSlots, setDoctorSlots] = useState<Slot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [selectedDayISO, setSelectedDayISO] = useState('');
  const userPickedDayRef = useRef(false);
  const [consultationType, setConsultationType] = useState<ConsultationType>('VIDEO');
  const [booking, setBooking] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<Appointment | null>(null);
  const confirmedRef = useRef(false);
  confirmedRef.current = Boolean(confirmed);

  const [expandedDoctorId, setExpandedDoctorId] = useState('');

  // Payment Gateway state
  const [paymentInfo, setPaymentInfo] = useState<PaymentInfo | null>(null);
  const [patientPhone, setPatientPhone] = useState<string>(currentUser?.phone || '+919876543210');

  // Redis 2-phase hold state
  const [holdSecondsRemaining, setHoldSecondsRemaining] = useState<number | null>(null);
  const [reservingSlot, setReservingSlot] = useState<boolean>(false);
  const [slotReservationMessage, setSlotReservationMessage] = useState<string | null>(null);

  // Coupon state
  const [couponInput, setCouponInput] = useState<string>('');
  const [appliedCoupon, setAppliedCoupon] = useState<DiscountCoupon | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [couponSuccess, setCouponSuccess] = useState<string | null>(null);
  const [couponSuccessModal, setCouponSuccessModal] = useState<CouponSuccessData | null>(null);
  const [couponErrorModal, setCouponErrorModal] = useState<CouponErrorData | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [step, confirmed]);

  // Draft persistence (24h TTL via bookingDraft.ts)
  const draftLoadedRef = useRef(false);

  useEffect(() => {
    if (draftLoadedRef.current) return;
    draftLoadedRef.current = true;
    if (!currentUser?.id) return;
    if (shortcutSpecialty || shortcutDoctorId) return;

    const d = loadBookingDraft(currentUser.id);
    if (!d) return;

    setChiefComplaint(d.intake.chiefComplaint);
    setSelectedSymptoms(d.intake.selectedSymptoms);
    setDurationDays(d.intake.durationDays);
    setPainLevel(d.intake.painLevel);
    setFever(d.intake.fever);
    setChestPain(d.intake.chestPain);
    setShortnessOfBreath(d.intake.shortnessOfBreath);
    if (d.assessment) setAssessment(d.assessment);
    if (d.selectedDoctorId) setSelectedDoctorId(d.selectedDoctorId);
    if (d.selectedSlotId) setSelectedSlotId(d.selectedSlotId);
    if (d.consultationType) setConsultationType(d.consultationType);
    if (d.attachments && d.attachments.length > 0) setAttachments(d.attachments);
    if (d.patientPhone) setPatientPhone(d.patientPhone);
    setStep(d.step);
    setSubStep(d.subStep);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.id]);

  useEffect(() => {
    if (!draftLoadedRef.current) return;
    if (!currentUser?.id) return;
    if (confirmed) return;
    if (shortcutSpecialty || shortcutDoctorId) return;

    const hasMeaningfulProgress =
      chiefComplaint.trim().length > 0 ||
      selectedSymptoms.length > 0 ||
      Boolean(assessment) ||
      Boolean(selectedDoctorId) ||
      Boolean(selectedSlotId);
    if (!hasMeaningfulProgress) return;

    saveBookingDraft(currentUser.id, {
      step,
      subStep,
      intake: {
        chiefComplaint,
        selectedSymptoms,
        durationDays,
        painLevel,
        fever,
        chestPain,
        shortnessOfBreath,
      },
      assessment,
      selectedDoctorId,
      selectedSlotId,
      consultationType,
      attachments,
      patientPhone,
    });
  }, [
    currentUser?.id,
    confirmed,
    shortcutSpecialty,
    shortcutDoctorId,
    step,
    subStep,
    chiefComplaint,
    selectedSymptoms,
    durationDays,
    painLevel,
    fever,
    chestPain,
    shortnessOfBreath,
    assessment,
    selectedDoctorId,
    selectedSlotId,
    consultationType,
    attachments,
    patientPhone,
  ]);

  const { payablePaise, discountPaise } = useMemo(
    () => calculatePayablePaise(appliedCoupon),
    [appliedCoupon],
  );

  const handleApplyCoupon = useCallback(
    (codeToApply?: string) => {
      const code = (codeToApply !== undefined ? codeToApply : couponInput).trim().toUpperCase();
      if (!code) {
        setCouponError('Please enter a coupon code.');
        setCouponSuccess(null);
        return;
      }
      const found = TEST_COUPONS.find((c) => c.code.toUpperCase() === code);
      if (!found) {
        setCouponError(`Coupon '${code}' is invalid or expired.`);
        setCouponSuccess(null);
        setCouponErrorModal({
          attemptedCode: code,
          message: 'This coupon code was not found in the active pulse promotions database.',
        });
        return;
      }
      setAppliedCoupon(found);
      setCouponInput(found.code);
      setCouponError(null);
      const { payablePaise: newPayable, discountPaise: newDisc } = calculatePayablePaise(found);
      setCouponSuccess(
        `Coupon '${found.code}' applied! You save ₹${(newDisc / 100).toFixed(2)}.`,
      );
      setCouponSuccessModal({
        coupon: found,
        discountPaise: newDisc,
        payablePaise: newPayable,
      });
    },
    [couponInput],
  );

  const handleRemoveCoupon = useCallback(() => {
    setAppliedCoupon(null);
    setCouponInput('');
    setCouponError(null);
    setCouponSuccess(null);
  }, []);

  const closeCouponModals = useCallback(() => {
    setCouponSuccessModal(null);
    setCouponErrorModal(null);
  }, []);

  const toggleSymptom = useCallback((s: string) => {
    setSelectedSymptoms((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]));
  }, []);

  const handleFileUpload = useCallback(
    async (files: FileList | null) => {
      if (!files || !files.length) return;
      setUploading(true);
      setUploadError(null);
      try {
        for (const file of Array.from(files)) {
          const att = await filesApi.upload(file, uploadCategory);
          setAttachments((cur) => [...cur, att]);
        }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'File upload failed';
        setUploadError(message);
      } finally {
        setUploading(false);
      }
    },
    [uploadCategory],
  );

  const removeAttachment = useCallback((id: string) => {
    setAttachments((cur) => cur.filter((a) => a.id !== id));
  }, []);

  const handleAssess = useCallback(async () => {
    if (!chiefComplaint.trim()) {
      setComplaintError(true);
      setSubStep(0);
      return;
    }
    setAssessing(true);
    setTriageError(null);
    try {
      const res = await triageApi.assess({
        chiefComplaint: chiefComplaint.trim(),
        symptoms: selectedSymptoms,
        durationDays,
        painLevel,
        fever,
        chestPain,
        shortnessOfBreath,
      });
      setAssessment(res);
      setStep(2);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Triage service unavailable. Please retry.';
      setTriageError(message);
    } finally {
      setAssessing(false);
    }
  }, [
    chiefComplaint,
    selectedSymptoms,
    durationDays,
    painLevel,
    fever,
    chestPain,
    shortnessOfBreath,
  ]);

  const effectiveSpecialty =
    assessment?.suggestedSpecialty ?? shortcutSpecialty ?? inferredSpecialty ?? null;
  const isShortcut = (Boolean(shortcutSpecialty) || Boolean(shortcutDoctorId)) && !assessment;

  // Per-doctor slot cache populated in parallel when the specialty doctor list loads.
  const slotsCacheRef = useRef<Record<string, Slot[]>>({});

  useEffect(() => {
    if (!effectiveSpecialty) return;
    setDoctorsLoading(true);
    setDoctorsError(null);
    doctorsApi
      .list(effectiveSpecialty)
      .then((docs) => {
        setDoctors(docs);
        const preferredDoc = shortcutDoctorId
          ? docs.find((d) => d.id === shortcutDoctorId)
          : null;
        if (preferredDoc) {
          setSelectedDoctorId(preferredDoc.id);
        } else if (docs.length > 0) {
          setSelectedDoctorId(docs[0].id);
        }
        slotsCacheRef.current = {};
        docs.forEach((d) => {
          doctorsApi
            .slots(d.id)
            .then((slots) => {
              slotsCacheRef.current[d.id] = slots;
              setSelectedDoctorId((curId) => {
                if (curId === d.id) setDoctorSlots(slots);
                return curId;
              });
            })
            .catch(() => {
              /* cache miss falls through to manual fetch on click */
            });
        });
      })
      .catch((err: unknown) => {
        const message = err instanceof Error ? err.message : 'Could not load doctors.';
        setDoctorsError(message);
      })
      .finally(() => setDoctorsLoading(false));
  }, [effectiveSpecialty, shortcutDoctorId]);

  useEffect(() => {
    userPickedDayRef.current = false;
    setSelectedDayISO('');
    setSelectedSlotId((prev) => {
      if (prev) slotsApi.release(prev).catch(() => {});
      return '';
    });
    setHoldSecondsRemaining(null);
    setSlotReservationMessage(null);
    if (!selectedDoctorId) {
      setDoctorSlots([]);
      return;
    }
    const cached = slotsCacheRef.current[selectedDoctorId];
    if (cached) {
      setDoctorSlots(cached);
      setSlotsLoading(false);
      return;
    }
    setDoctorSlots([]);
    setSlotsLoading(true);
    doctorsApi
      .slots(selectedDoctorId)
      .then((slots) => {
        slotsCacheRef.current[selectedDoctorId] = slots;
        setDoctorSlots(slots);
      })
      .catch(() => setDoctorSlots([]))
      .finally(() => setSlotsLoading(false));
  }, [selectedDoctorId]);

  const availableSlots = useMemo(
    () => doctorSlots.filter((s) => (s.remainingCapacity ?? (s.booked ? 0 : 1)) > 0),
    [doctorSlots],
  );

  const scheduleDays = useMemo<ScheduleDay[]>(() => {
    const map = new Map<string, ScheduleDay>();
    const base = new Date();
    for (let i = 0; i < 14; i++) {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      const iso = getSlotDateISO(d);
      map.set(iso, {
        dateISO: iso,
        dayName:
          i === 0 ? 'Today' : i === 1 ? 'Tmrw' : d.toLocaleDateString(undefined, { weekday: 'short' }),
        dateFormatted: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        weekday: d.toLocaleDateString(undefined, { weekday: 'long' }),
        isWeekend: d.getDay() === 0 || d.getDay() === 6,
        slots: [],
      });
    }
    availableSlots.forEach((s) => {
      const iso = getSlotDateISO(new Date(s.slotAt));
      if (map.has(iso)) map.get(iso)!.slots.push(s);
    });
    map.forEach((day) => day.slots.sort((a, b) => +new Date(a.slotAt) - +new Date(b.slotAt)));
    return Array.from(map.values()).sort((a, b) => a.dateISO.localeCompare(b.dateISO));
  }, [availableSlots]);

  useEffect(() => {
    if (!scheduleDays.length || slotsLoading) return;
    const cur = scheduleDays.find((d) => d.dateISO === selectedDayISO);
    if (
      !cur ||
      (!userPickedDayRef.current && cur.slots.length === 0 && availableSlots.length > 0)
    ) {
      const first = scheduleDays.find((d) => d.slots.length) || scheduleDays[0];
      setSelectedDayISO(first.dateISO);
    }
  }, [scheduleDays, selectedDayISO, slotsLoading, availableSlots.length]);

  useEffect(() => {
    if (holdSecondsRemaining === null || holdSecondsRemaining <= 0) return;
    const interval = setInterval(() => {
      setHoldSecondsRemaining((prev) => {
        if (prev === null || prev <= 1) {
          clearInterval(interval);
          setSelectedSlotId('');
          setSlotReservationMessage(
            'Your 10-minute slot reservation has expired. Please select a time slot again.',
          );
          return null;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [holdSecondsRemaining]);

  useEffect(() => {
    return () => {
      if (selectedSlotId && !confirmedRef.current) {
        slotsApi.release(selectedSlotId).catch(() => {});
      }
    };
  }, [selectedSlotId]);

  const selectDay = useCallback((iso: string) => {
    userPickedDayRef.current = true;
    setSelectedDayISO(iso);
  }, []);

  const handleSlotClick = useCallback(
    async (slot: Slot) => {
      if (slot.onHold && !slot.heldByYou) {
        const mins = Math.max(1, Math.ceil((slot.remainingHoldSeconds || 60) / 60));
        setSlotReservationMessage(
          `Slot is currently on hold by another patient (${mins} min left). Please choose another slot.`,
        );
        return;
      }
      if (selectedSlotId === slot.id && holdSecondsRemaining && holdSecondsRemaining > 0) {
        return;
      }

      setReservingSlot(true);
      setSlotReservationMessage(null);
      try {
        if (selectedSlotId && selectedSlotId !== slot.id) {
          slotsApi.release(selectedSlotId).catch(() => {});
        }
        const res = await slotsApi.hold(slot.id, 600);
        if (res.success && res.heldByYou) {
          setSelectedSlotId(slot.id);
          setHoldSecondsRemaining(res.remainingHoldSeconds || 600);
          setSlotReservationMessage(null);
        } else {
          setSelectedSlotId('');
          setHoldSecondsRemaining(null);
          setSlotReservationMessage(
            res.message || 'This slot was just reserved by another patient.',
          );
        }
      } catch {
        setSelectedSlotId(slot.id);
        setHoldSecondsRemaining(600);
      } finally {
        setReservingSlot(false);
      }
    },
    [selectedSlotId, holdSecondsRemaining],
  );

  const currentDay = scheduleDays.find((d) => d.dateISO === selectedDayISO);
  const currentDaySlots = currentDay?.slots ?? [];
  const selectedDoctor = doctors.find((d) => d.id === selectedDoctorId) || null;
  const selectedSlot = availableSlots.find((s) => s.id === selectedSlotId) || null;

  const loadRazorpayScript = useCallback((): Promise<boolean> => {
    return new Promise((resolve) => {
      if (getWindowRazorpay()) {
        resolve(true);
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  }, []);

  const finalizePaymentAndBooking = useCallback(
    async (orderId: string, paymentId: string, signature: string) => {
      try {
        const verifyRes = await paymentsApi.verify({
          razorpayOrderId: orderId,
          razorpayPaymentId: paymentId,
          razorpaySignature: signature,
        });

        let assessmentId = assessment?.id;
        if (isShortcut && shortcutIntake.trim()) {
          try {
            const mini = await triageApi.assess({
              chiefComplaint: shortcutIntake.trim(),
              symptoms: [],
              durationDays: 1,
              painLevel: 0,
              fever: false,
              chestPain: false,
              shortnessOfBreath: false,
            });
            assessmentId = mini.id;
          } catch {
            /* keep assessmentId undefined and continue */
          }
        }

        const booked = await appointmentsApi.book({
          doctorId: selectedDoctorId,
          slotId: selectedSlotId,
          assessmentId,
          consultationType,
          attachmentIds: attachments.map((a) => a.id),
          paymentOrderId: verifyRes.paymentOrderId,
        });

        setPaymentInfo({
          orderId,
          paymentId,
          amountPaise: payablePaise,
          status: verifyRes.status || 'PAID',
          pdfUrl: paymentsApi.receiptPdfUrl(orderId),
        });

        confirmedRef.current = true;
        setConfirmed(booked);
        if (currentUser?.id) clearBookingDraft(currentUser.id);
      } catch (err: unknown) {
        const message =
          err instanceof Error
            ? err.message
            : 'Payment verification or booking finalization failed. Please contact clinic support.';
        setBookingError(message);
      } finally {
        setBooking(false);
      }
    },
    [
      assessment?.id,
      isShortcut,
      shortcutIntake,
      selectedDoctorId,
      selectedSlotId,
      consultationType,
      attachments,
      payablePaise,
      currentUser?.id,
    ],
  );

  const handleLivePaymentBooking = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!selectedDoctorId || !selectedSlotId) {
        setBookingError('Pick a doctor and a time first.');
        return;
      }
      if (isShortcut && !shortcutIntake.trim()) {
        setShortcutIntakeError(true);
        setBookingError(
          'Please tell us briefly why you are seeing a ' + effectiveSpecialty + ' today.',
        );
        return;
      }
      setBooking(true);
      setBookingError(null);

      const slotTimeStr = selectedSlot?.slotAt ? formatSlot(selectedSlot.slotAt) : 'Today 04:30 PM';
      const amountPaise = payablePaise;

      // Free consultation bypass (100% off)
      if (amountPaise === 0) {
        const freeOrderId = 'order_free_' + Math.random().toString(36).substring(2, 12);
        await finalizePaymentAndBooking(freeOrderId, 'pay_free_voucher', 'sandbox_signature');
        return;
      }

      try {
        const isLoaded = await loadRazorpayScript();
        if (!isLoaded) {
          throw new Error('Could not load Razorpay SDK. Please try again or use Instant Pass for testing.');
        }

        const order = await paymentsApi.createOrder({
          amountPaise,
          patientName: currentUser?.fullName || 'PulseCare Patient',
          patientEmail: currentUser?.email || 'patient@pulsecare.com',
          patientPhone,
          doctorId: selectedDoctorId,
          slotTime: slotTimeStr,
        });

        if (!order || !order.razorpayOrderId) {
          throw new Error('Failed to create payment order. Please try again or use Instant Pass for testing.');
        }

        const options: Record<string, unknown> = {
          key: order.keyId || 'rzp_test_placeholder',
          amount: order.amountPaise,
          currency: order.currency || 'INR',
          name: 'PulseCare Health Systems',
          description: `Consultation with ${selectedDoctor?.fullName || 'Specialist'}`,
          prefill: {
            name: currentUser?.fullName || 'PulseCare Patient',
            email: currentUser?.email || 'patient@pulsecare.com',
            contact: patientPhone,
          },
          theme: {
            color: '#0F5C52',
          },
          modal: {
            ondismiss: function () {
              setBooking(false);
            },
          },
          handler: async function (resp: RazorpayResponse) {
            await finalizePaymentAndBooking(
              resp.razorpay_order_id || order.razorpayOrderId,
              resp.razorpay_payment_id,
              resp.razorpay_signature || 'sandbox_signature',
            );
          },
        };

        // Only pass order_id if created on Razorpay servers (not simulated/fallback IDs)
        if (order.razorpayOrderId && !order.razorpayOrderId.startsWith('order_sim_')) {
          options.order_id = order.razorpayOrderId;
        }

        const RazorpayCtor = getWindowRazorpay();
        if (!RazorpayCtor) {
          throw new Error('Razorpay checkout unavailable.');
        }
        const rzp = new RazorpayCtor(options);
        rzp.on('payment.failed', function (resp: RazorpayErrorResponse) {
          setBookingError(
            `Payment failed: ${resp.error?.description || 'Transaction cancelled'}`,
          );
          setBooking(false);
        });
        rzp.open();
      } catch (err: unknown) {
        console.error('[Razorpay] Checkout error:', err);
        const msg = err instanceof Error ? err.message : '';
        setBookingError(
          msg.includes('placeholder')
            ? 'Razorpay is not configured. Set RAZORPAY_KEY_ID in the backend environment, or use "Instant Pass" below for testing.'
            : msg ||
                'Could not open Razorpay payment gateway. Please try again or use Instant Pass for testing.',
        );
        setBooking(false);
      }
    },
    [
      selectedDoctorId,
      selectedSlotId,
      isShortcut,
      shortcutIntake,
      effectiveSpecialty,
      selectedSlot?.slotAt,
      payablePaise,
      finalizePaymentAndBooking,
      loadRazorpayScript,
      currentUser?.fullName,
      currentUser?.email,
      patientPhone,
      selectedDoctor?.fullName,
    ],
  );

  const handleTestBooking = useCallback(
    async (e: React.MouseEvent) => {
      e.preventDefault();
      if (!selectedDoctorId || !selectedSlotId) {
        setBookingError('Choose a doctor and a slot before confirming.');
        return;
      }
      if (isShortcut && !shortcutIntake.trim()) {
        setShortcutIntakeError(true);
        setBookingError(
          'Please tell us briefly why you are seeing a ' + effectiveSpecialty + ' today.',
        );
        return;
      }
      setBooking(true);
      setBookingError(null);

      const slotTimeStr = selectedSlot?.slotAt ? formatSlot(selectedSlot.slotAt) : 'Today 04:30 PM';
      const amountPaise = payablePaise;

      try {
        let orderId =
          (payablePaise === 0 ? 'order_free_' : 'order_sb_') +
          Math.random().toString(36).substring(2, 12);
        if (payablePaise > 0) {
          try {
            const order = await paymentsApi.createOrder({
              amountPaise,
              patientName: currentUser?.fullName || 'PulseCare Patient',
              patientEmail: currentUser?.email || 'patient@pulsecare.com',
              patientPhone,
              doctorId: selectedDoctorId,
              slotTime: slotTimeStr,
            });
            if (order?.razorpayOrderId) {
              orderId = order.razorpayOrderId;
            }
          } catch {
            // Continuous testing fallback
          }
        }

        const simPaymentId = 'pay_sim_' + Math.random().toString(36).substring(2, 12);
        await finalizePaymentAndBooking(orderId, simPaymentId, 'sandbox_signature');
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : 'Direct test booking failed. Please try again.';
        setBookingError(message);
        setBooking(false);
      }
    },
    [
      selectedDoctorId,
      selectedSlotId,
      isShortcut,
      shortcutIntake,
      effectiveSpecialty,
      selectedSlot?.slotAt,
      payablePaise,
      currentUser?.fullName,
      currentUser?.email,
      patientPhone,
      finalizePaymentAndBooking,
    ],
  );

  const resetFlow = useCallback(() => {
    if (currentUser?.id) clearBookingDraft(currentUser.id);
    confirmedRef.current = false;
    setConfirmed(null);
    setPaymentInfo(null);
    setAppliedCoupon(null);
    setCouponInput('');
    setCouponError(null);
    setCouponSuccess(null);
    setStep(1);
    setSubStep(0);
    setChiefComplaint('');
    setSelectedSymptoms([]);
    setAssessment(null);
    setSelectedDoctorId('');
    setSelectedSlotId('');
    setAttachments([]);
    setUploadError(null);
    setBookingError(null);
    setTriageError(null);
  }, [currentUser?.id]);

  return {
    navigate,
    step,
    setStep,
    subStep,
    setSubStep,
    isShortcut,
    effectiveSpecialty,
    shortcutIntake,
    setShortcutIntake,
    shortcutIntakeError,
    setShortcutIntakeError,
    // intake
    chiefComplaint,
    setChiefComplaint,
    selectedSymptoms,
    toggleSymptom,
    durationDays,
    setDurationDays,
    painLevel,
    setPainLevel,
    fever,
    setFever,
    chestPain,
    setChestPain,
    shortnessOfBreath,
    setShortnessOfBreath,
    attachments,
    uploadCategory,
    setUploadCategory,
    uploading,
    uploadError,
    handleFileUpload,
    removeAttachment,
    complaintError,
    setComplaintError,
    // triage
    assessment,
    assessing,
    triageError,
    handleAssess,
    // doctors & slots
    doctors,
    doctorsLoading,
    doctorsError,
    selectedDoctorId,
    setSelectedDoctorId,
    expandedDoctorId,
    setExpandedDoctorId,
    selectedDoctor,
    selectedSlotId,
    selectedSlot,
    availableSlots,
    slotsLoading,
    scheduleDays,
    selectedDayISO,
    selectDay,
    currentDay,
    currentDaySlots,
    consultationType,
    setConsultationType,
    holdSecondsRemaining,
    reservingSlot,
    slotReservationMessage,
    handleSlotClick,
    // pricing & coupons
    couponInput,
    setCouponInput,
    appliedCoupon,
    couponError,
    couponSuccess,
    couponSuccessModal,
    couponErrorModal,
    payablePaise,
    discountPaise,
    handleApplyCoupon,
    handleRemoveCoupon,
    closeCouponModals,
    // phone & booking
    patientPhone,
    setPatientPhone,
    booking,
    bookingError,
    confirmed,
    paymentInfo,
    handleLivePaymentBooking,
    handleTestBooking,
    resetFlow,
  };
}
