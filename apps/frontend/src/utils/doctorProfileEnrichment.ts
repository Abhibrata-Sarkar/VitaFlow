import type { Doctor } from '../types';

export interface EnrichedDoctorProfile {
  about: string;
  areasOfCare: string[];
  hospital: string;
  languages: string;
  formats: string;
  verification: string;
  visitNote: string;
}

interface SpecialtyTemplate {
  summary: (name: string, hospital: string, expPhrase: string) => string;
  areasOfCare: string[];
}

const SPECIALTY_TEMPLATES: Record<string, SpecialtyTemplate> = {
  cardiology: {
    summary: (name, hospital, exp) =>
      `${name} is a consultant cardiologist practicing at ${hospital}${exp}. Their clinical work centers on early cardiovascular risk assessment, symptom-guided chest evaluation, and long-term management of blood pressure and heart rhythm conditions. Patients value their calm, structured explanations and clear follow-up plans.`,
    areasOfCare: [
      'Preventive Cardiology',
      'Hypertension Management',
      'Arrhythmia Evaluation',
      'Chest Pain Triage',
      'Lipid & Heart Risk',
      'Post-Procedure Follow-up',
    ],
  },
  dermatology: {
    summary: (name, hospital, exp) =>
      `${name} practices clinical dermatology at ${hospital}${exp}, treating acute rashes, chronic inflammatory skin conditions, hair loss, and allergic reactions. Consultations combine visual review with practical, evidence-based skincare and medication plans tailored to everyday routines.`,
    areasOfCare: [
      'Eczema & Rashes',
      'Acne & Scarring',
      'Skin Allergies',
      'Hair & Scalp Care',
      'Fungal & Bacterial Infections',
      'Pigmentation Disorders',
    ],
  },
  neurology: {
    summary: (name, hospital, exp) =>
      `${name} is a neurology specialist affiliated with ${hospital}${exp}. They evaluate recurring headaches, dizziness, nerve discomfort, and sleep-related neurological symptoms using methodical history-taking and clear diagnostic guidance.`,
    areasOfCare: [
      'Migraine & Headaches',
      'Vertigo & Dizziness',
      'Neuropathy & Tingling',
      'Seizure Follow-up',
      'Sleep Disorders',
      'Memory & Focus Review',
    ],
  },
  orthopedics: {
    summary: (name, hospital, exp) =>
      `${name} leads orthopedic care at ${hospital}${exp}, helping patients recover mobility after sports injuries, joint strain, and spine discomfort. They prioritize conservative, targeted rehabilitation alongside accurate imaging review before considering invasive options.`,
    areasOfCare: [
      'Joint & Knee Pain',
      'Sports Injuries',
      'Lower Back & Spine',
      'Shoulder & Neck Strain',
      'Fracture Follow-up',
      'Mobility Rehabilitation',
    ],
  },
  pediatrics: {
    summary: (name, hospital, exp) =>
      `${name} provides compassionate pediatric care at ${hospital}${exp}, supporting infants, children, and adolescents through fevers, respiratory infections, allergies, and developmental milestones. Parents appreciate clear guidance on warning signs and gentle home-care recovery.`,
    areasOfCare: [
      'Childhood Fevers',
      'Respiratory & Cough Care',
      'Pediatric Allergies',
      'Nutrition & Growth',
      'Immunization Guidance',
      'Routine Well-Child Visits',
    ],
  },
  psychiatry: {
    summary: (name, hospital, exp) =>
      `${name} offers confidential psychiatric care at ${hospital}${exp}, addressing anxiety, persistent low mood, burnout, and sleep disruption. Sessions emphasize unhurried listening, practical coping frameworks, and thoughtful medication review when clinically appropriate.`,
    areasOfCare: [
      'Anxiety & Stress',
      'Mood & Depression',
      'Insomnia & Sleep Health',
      'Burnout & Focus',
      'Medication Management',
      'Long-Term Follow-up',
    ],
  },
  psychology: {
    summary: (name, hospital, exp) =>
      `${name} is a clinical psychologist practicing with ${hospital}${exp}. Their sessions focus on evidence-based therapy for stress, anxiety, emotional resilience, and life transitions in a private, supportive setting.`,
    areasOfCare: [
      'Cognitive Behavioral Therapy',
      'Stress & Anxiety',
      'Sleep & Routine Support',
      'Grief & Adjustment',
      'Emotional Resilience',
      'Mindfulness-Based Care',
    ],
  },
  gynecology: {
    summary: (name, hospital, exp) =>
      `${name} is a women's health and gynecology specialist at ${hospital}${exp}. They guide patients through preventive screenings, menstrual and hormonal health, fertility counseling, and prenatal or postnatal care with privacy and clarity.`,
    areasOfCare: [
      'Menstrual & Hormonal Health',
      'PCOS Management',
      'Prenatal Guidance',
      'Preventive Screenings',
      'Pelvic Health',
      'Menopause Care',
    ],
  },
  ent: {
    summary: (name, hospital, exp) =>
      `${name} practices ear, nose, and throat medicine at ${hospital}${exp}. They evaluate sinus congestion, recurring sore throats, ear pain, dizziness, and seasonal allergies with practical relief plans and clear referral criteria.`,
    areasOfCare: [
      'Sinus & Nasal Congestion',
      'Ear Pain & Infections',
      'Throat & Voice Care',
      'Allergic Rhinitis',
      'Vertigo Evaluation',
      'Snoring & Sleep Issues',
    ],
  },
  ophthalmology: {
    summary: (name, hospital, exp) =>
      `${name} is an ophthalmology specialist at ${hospital}${exp}, managing eye strain, redness, dry eye, vision changes, and preventive retinal or glaucoma follow-ups. Consultations focus on protecting long-term visual comfort and identifying issues early.`,
    areasOfCare: [
      'Eye Strain & Dry Eye',
      'Conjunctivitis & Redness',
      'Refractive Vision Care',
      'Glaucoma Screening',
      'Allergic Eye Care',
      'Retinal Follow-up',
    ],
  },
  gastroenterology: {
    summary: (name, hospital, exp) =>
      `${name} is a gastroenterology consultant at ${hospital}${exp}, caring for patients experiencing reflux, abdominal discomfort, digestive irregularities, and liver or metabolic concerns. They combine dietary insight with targeted clinical workups.`,
    areasOfCare: [
      'Acid Reflux & GERD',
      'Abdominal Pain Review',
      'IBS & Gut Health',
      'Nausea & Indigestion',
      'Liver Function Review',
      'Preventive Screening',
    ],
  },
  pulmonology: {
    summary: (name, hospital, exp) =>
      `${name} practices respiratory medicine and pulmonology at ${hospital}${exp}. They help patients manage persistent cough, asthma, shortness of breath, and post-viral recovery with structured breathing plans and monitoring.`,
    areasOfCare: [
      'Asthma & Wheezing',
      'Persistent Cough',
      'Shortness of Breath',
      'Post-Viral Recovery',
      'Sleep Apnea Review',
      'Allergic Airway Care',
    ],
  },
  oncology: {
    summary: (name, hospital, exp) =>
      `${name} is a medical oncology specialist affiliated with ${hospital}${exp}, providing second opinions, diagnostic coordination, symptom support, and ongoing treatment follow-up with empathy and clinical rigor.`,
    areasOfCare: [
      'Diagnostic Second Opinions',
      'Treatment Planning',
      'Symptom Management',
      'Risk & Screening Guidance',
      'Follow-up Surveillance',
      'Care Coordination',
    ],
  },
  dentistry: {
    summary: (name, hospital, exp) =>
      `${name} practices dental medicine at ${hospital}${exp}, assisting patients with tooth sensitivity, gum care, oral pain triage, and preventive check-ups before in-clinic procedures.`,
    areasOfCare: [
      'Tooth Pain Triage',
      'Gum & Periodontal Care',
      'Oral Infections',
      'Preventive Dental Review',
      'Sensitivity Management',
      'Post-Procedure Guidance',
    ],
  },
  'general medicine': {
    summary: (name, hospital, exp) =>
      `${name} is an internal and general medicine physician at ${hospital}${exp}. They are often a patient's first clinical contact for fevers, fatigue, acute infections, blood pressure, diabetes review, and everyday preventive health.`,
    areasOfCare: [
      'Fevers & Acute Illness',
      'Chronic Care Management',
      'Fatigue & Wellness',
      'Blood Pressure & Diabetes',
      'Lab Report Review',
      'Preventive Check-ups',
    ],
  },
};

const FALLBACK_TEMPLATE: SpecialtyTemplate = {
  summary: (name, hospital, exp) =>
    `${name} is a verified specialist practicing at ${hospital}${exp}. Their consultations combine careful symptom review, clear diagnostic reasoning, and practical treatment plans designed to help patients move forward with confidence.`,
  areasOfCare: [
    'Focused Symptom Review',
    'Diagnostic Guidance',
    'Medication Review',
    'Preventive Care',
    'Lab Report Interpretation',
    'Follow-up Planning',
  ],
};

function findTemplate(specialty?: string): SpecialtyTemplate {
  const key = (specialty || '').trim().toLowerCase();
  if (!key) return FALLBACK_TEMPLATE;
  if (SPECIALTY_TEMPLATES[key]) return SPECIALTY_TEMPLATES[key];
  if (key.includes('cardio') || key.includes('heart')) return SPECIALTY_TEMPLATES.cardiology;
  if (key.includes('derm') || key.includes('skin')) return SPECIALTY_TEMPLATES.dermatology;
  if (key.includes('neuro')) return SPECIALTY_TEMPLATES.neurology;
  if (key.includes('ortho') || key.includes('bone') || key.includes('sport')) return SPECIALTY_TEMPLATES.orthopedics;
  if (key.includes('pediatr') || key.includes('paediatr') || key.includes('child')) return SPECIALTY_TEMPLATES.pediatrics;
  if (key.includes('psychiatr')) return SPECIALTY_TEMPLATES.psychiatry;
  if (key.includes('psycholog') || key.includes('mental')) return SPECIALTY_TEMPLATES.psychology;
  if (key.includes('gynec') || key.includes('obgyn') || key.includes('women')) return SPECIALTY_TEMPLATES.gynecology;
  if (key.includes('ent') || key.includes('otolaryng') || key.includes('ear')) return SPECIALTY_TEMPLATES.ent;
  if (key.includes('ophthalm') || key.includes('eye')) return SPECIALTY_TEMPLATES.ophthalmology;
  if (key.includes('gastro') || key.includes('stomach')) return SPECIALTY_TEMPLATES.gastroenterology;
  if (key.includes('pulmo') || key.includes('chest') || key.includes('respir')) return SPECIALTY_TEMPLATES.pulmonology;
  if (key.includes('oncol')) return SPECIALTY_TEMPLATES.oncology;
  if (key.includes('dent') || key.includes('tooth')) return SPECIALTY_TEMPLATES.dentistry;
  if (key.includes('general') || key.includes('internal') || key.includes('physician')) {
    return SPECIALTY_TEMPLATES['general medicine'];
  }
  return FALLBACK_TEMPLATE;
}

function isSparseBio(bio?: string | null): boolean {
  if (!bio) return true;
  const trimmed = bio.trim();
  if (trimmed.length < 85) return true;
  return /^dr\.?\s+.+\s+specialis(e|es|ing)\s+in\s+/i.test(trimmed) && trimmed.length < 130;
}

export function getEnrichedDoctorProfile(doctor: Doctor): EnrichedDoctorProfile {
  const shortName = doctor.fullName?.trim() || 'This physician';
  const hospital = doctor.hospital?.trim() || 'PulseCare Partner Clinic';
  const expPhrase =
    doctor.yearsExperience != null && doctor.yearsExperience > 0
      ? ` with ${doctor.yearsExperience} years of clinical experience`
      : '';
  const template = findTemplate(doctor.specialty);

  const about = isSparseBio(doctor.bio)
    ? template.summary(shortName, hospital, expPhrase)
    : doctor.bio!.trim();

  const languages = doctor.languages?.trim() || 'English, Hindi';

  return {
    about,
    areasOfCare: template.areasOfCare,
    hospital,
    languages,
    formats: 'HD Video & In-Clinic',
    verification: 'Board Verified',
    visitNote:
      'Starting AI Triage shares a structured summary of your symptoms, duration, and urgency directly with this doctor before you pick and hold one of their open windows.',
  };
}
