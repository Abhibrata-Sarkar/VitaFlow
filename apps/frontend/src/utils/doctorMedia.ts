import type React from 'react';
import docCardio from '../assets/doc-cardio.jpg';
import docDerma from '../assets/doc-derma.jpg';
import docGeneral from '../assets/doc-general.jpg';

export interface DoctorMediaInput {
  id?: string | null;
  name?: string | null;
  fullName?: string | null;
  avatarUrl?: string | null;
}

/**
 * Verified studio physician portraits (local bundled assets + verified
 * HTTP 200 image/jpeg Unsplash/Pexels portraits, visually checked for
 * subject, clinical attire, framing, and gender match).
 */
export const MALE_DOCTOR_PORTRAITS: readonly string[] = [
  docCardio,
  docDerma,
  'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=800&q=80',
  'https://images.pexels.com/photos/29995617/pexels-photo-29995617.jpeg?auto=compress&cs=tinysrgb&w=800',
  'https://images.pexels.com/photos/5452293/pexels-photo-5452293.jpeg?auto=compress&cs=tinysrgb&w=800',
  'https://images.pexels.com/photos/5327921/pexels-photo-5327921.jpeg?auto=compress&cs=tinysrgb&w=800',
  'https://images.pexels.com/photos/5327656/pexels-photo-5327656.jpeg?auto=compress&cs=tinysrgb&w=800',
];

export const FEMALE_DOCTOR_PORTRAITS: readonly string[] = [
  docGeneral,
  'https://images.pexels.com/photos/5215024/pexels-photo-5215024.jpeg?auto=compress&cs=tinysrgb&w=800',
  'https://images.unsplash.com/photo-1594824476967-48c8b964273f?auto=format&fit=crop&w=800&q=80',
  'https://images.pexels.com/photos/7578811/pexels-photo-7578811.jpeg?auto=compress&cs=tinysrgb&w=800',
  'https://images.pexels.com/photos/5407206/pexels-photo-5407206.jpeg?auto=compress&cs=tinysrgb&w=800',
  'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=800&q=80',
  'https://images.pexels.com/photos/5327585/pexels-photo-5327585.jpeg?auto=compress&cs=tinysrgb&w=800',
];

export const ALL_DOCTOR_PORTRAITS: readonly string[] = [
  docCardio,
  docGeneral,
  docDerma,
  ...MALE_DOCTOR_PORTRAITS.slice(2),
  ...FEMALE_DOCTOR_PORTRAITS.slice(1),
];

const FEMALE_NAME_HINTS = new Set([
  'sarah', 'emily', 'kavita', 'rina', 'ananya', 'shruti', 'priya', 'meera',
  'sneha', 'dhara', 'neha', 'pooja', 'anjali', 'divya', 'maya', 'nisha',
  'sunita', 'rekha', 'deepa', 'aarti', 'aditi', 'radha', 'shalini', 'pallavi',
  'vidya', 'swati', 'tanvi', 'isha', 'riya', 'maria', 'elena', 'jessica',
  'rose', 'claire', 'sophia', 'olivia', 'emma', 'hannah', 'rachel', 'laura',
  'anna', 'nina', 'lisa', 'mary', 'linda', 'susan', 'helen', 'karen', 'nancy',
  'rebecca', 'grace', 'chloe', 'zoe', 'amelia', 'ashley', 'megan', 'amanda',
  'samantha', 'nicole', 'katie', 'julia', 'clara', 'eva', 'elizabeth',
  'katherine', 'natalie', 'diana', 'monica', 'sonia', 'seema', 'geeta',
  'aisha', 'fatima', 'zara', 'bhavna', 'komal', 'preeti', 'payal', 'manisha',
  'shweta', 'namrata', 'rachna', 'varsha', 'sonali', 'dipika', 'deepika',
  'tanya', 'simran', 'kriti', 'sakshi', 'urvashi', 'nandini', 'arundhati',
  'archana', 'vandana', 'bharti', 'hema', 'asha', 'uma', 'rani', 'lakshmi',
]);

const MALE_NAME_HINTS = new Set([
  'robert', 'marcus', 'suresh', 'vikram', 'vivek', 'arjun', 'rajesh', 'nirav',
  'karthik', 'anil', 'aditya', 'rohan', 'rahul', 'amit', 'sumit', 'ankit',
  'ravi', 'vijay', 'sanjay', 'manoj', 'ashok', 'deepak', 'nitin', 'sachin',
  'gaurav', 'harsh', 'prashant', 'nikhil', 'siddharth', 'varun', 'akash',
  'kunal', 'rohit', 'mohit', 'tarun', 'vishal', 'ajay', 'sunil', 'ramesh',
  'mahesh', 'dinesh', 'prakash', 'vinod', 'manish', 'pankaj', 'sameer', 'dev',
  'yash', 'kabir', 'aryan', 'john', 'michael', 'david', 'james', 'william',
  'daniel', 'matthew', 'andrew', 'joseph', 'thomas', 'charles', 'paul', 'mark',
  'peter', 'alex', 'kevin', 'brian', 'jason', 'ryan', 'eric', 'adam', 'steven',
  'richard', 'benjamin', 'samuel', 'nathan', 'lucas', 'henry', 'jack', 'leo',
  'omar', 'ahmed', 'ali', 'imran', 'salman', 'farhan', 'tomas', 'edward',
  'george', 'keshav', 'pranav', 'mayank', 'abhishek', 'kartik', 'shreyas',
  'chirag', 'dhruv', 'jay', 'parth', 'krunal', 'hitesh', 'mihir', 'tejas',
  'hardik', 'sandip', 'sandeep', 'raj', 'rajiv', 'alok', 'hemant', 'naveen',
  'pradeep', 'girish', 'harish', 'mukesh', 'naresh', 'umesh', 'satish',
  'kamlesh', 'yogesh', 'rakesh', 'subhash', 'sushil', 'shailesh', 'bharat',
]);

function extractFirstName(raw?: string | null): string {
  if (!raw) return '';
  const cleaned = raw
    .replace(/^(dr|prof|mr|mrs|ms|miss)\.?\s+/i, '')
    .trim();
  const firstToken = cleaned.split(/[\s,]+/)[0] || '';
  return firstToken.toLowerCase().replace(/[^a-z]/g, '');
}

function detectGenderHint(rawName?: string | null): 'male' | 'female' | 'unknown' {
  const first = extractFirstName(rawName);
  if (!first) return 'unknown';
  if (FEMALE_NAME_HINTS.has(first)) return 'female';
  if (MALE_NAME_HINTS.has(first)) return 'male';
  return 'unknown';
}

function fnv1aHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function isUsableAvatarUrl(url?: string | null): url is string {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  if (
    lower.includes('order-medicine') ||
    lower.includes('placeholder') ||
    lower.includes('default-avatar') ||
    lower.includes('healthplus') ||
    lower.includes('/symptom-')
  ) {
    return false;
  }
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('/')
  );
}

export function getDoctorPortraitFallback(doctor?: DoctorMediaInput | null): string {
  const name = doctor?.fullName || doctor?.name || '';
  const gender = detectGenderHint(name);
  if (gender === 'female') return docGeneral;
  if (gender === 'male') {
    return fnv1aHash(doctor?.id || name) % 2 === 0 ? docCardio : docDerma;
  }
  return docCardio;
}

/**
 * Returns a deterministic, realistic physician portrait URL for any doctor.
 * Prefers a valid backend avatarUrl; otherwise hashes doctor id/name into
 * gender-matched verified studio portrait pools.
 */
export function getDoctorPortrait(doctor?: DoctorMediaInput | null): string {
  if (isUsableAvatarUrl(doctor?.avatarUrl)) {
    return doctor.avatarUrl;
  }

  const name = doctor?.fullName || doctor?.name || '';
  const seed = (doctor?.id || name || 'vitaflow-doctor').toString();
  const hash = fnv1aHash(seed);
  const gender = detectGenderHint(name);

  if (gender === 'female') {
    return FEMALE_DOCTOR_PORTRAITS[hash % FEMALE_DOCTOR_PORTRAITS.length];
  }
  if (gender === 'male') {
    return MALE_DOCTOR_PORTRAITS[hash % MALE_DOCTOR_PORTRAITS.length];
  }
  return ALL_DOCTOR_PORTRAITS[hash % ALL_DOCTOR_PORTRAITS.length];
}

/**
 * Safe image onError handler that swaps cleanly to a bundled local portrait
 * in src/assets/ (never a broken browser icon or empty monogram box).
 */
export function handleDoctorPortraitError(
  doctor?: DoctorMediaInput | null,
): React.ReactEventHandler<HTMLImageElement> {
  return (event) => {
    const img = event.currentTarget;
    if (img.dataset.portraitFallbackApplied === '1') return;
    img.dataset.portraitFallbackApplied = '1';
    img.src = getDoctorPortraitFallback(doctor);
  };
}
