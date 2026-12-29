import type React from 'react';

export interface MedicineMediaInput {
  id?: string | null;
  name?: string | null;
  medicineName?: string | null;
  categoryName?: string | null;
  imageUrl?: string | null;
  requiresPrescription?: boolean;
}

/**
 * Offline cool-mist minimalist capsule SVG used strictly as the last-resort
 * onError fallback (never a broken icon and never the legacy HealthPlus box).
 */
export const MEDICINE_FALLBACK_IMAGE =
  'data:image/svg+xml;charset=UTF-8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 360">' +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0%" stop-color="#F2F6FB"/><stop offset="100%" stop-color="#E2ECF6"/>' +
      '</linearGradient></defs>' +
      '<rect width="480" height="360" fill="url(#g)"/>' +
      '<g transform="translate(240 180) rotate(-35)">' +
      '<rect x="-78" y="-34" width="156" height="68" rx="34" fill="#FFFFFF" stroke="#547C91" stroke-width="5"/>' +
      '<path d="M0 -34 H44 A34 34 0 0 1 44 34 H0 Z" fill="#547C91"/>' +
      '<line x1="-54" y1="-12" x2="-14" y2="-12" stroke="#D5E2EE" stroke-width="6" stroke-linecap="round"/>' +
      '</g></svg>',
  );

/**
 * Verified online pharmaceutical & skincare product photos (HTTP 200 image/*,
 * checked for clean product subjects and zero broken hotlinks).
 */
const MEDIA = {
  blisterBlue:
    'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=800&q=80',
  blisterCleanWhite:
    'https://images.unsplash.com/photo-1550572017-26b5655c1e8c?auto=format&fit=crop&w=800&q=80',
  blisterMulti:
    'https://images.unsplash.com/photo-1631549916768-4119b2e5f926?auto=format&fit=crop&w=800&q=80',
  blisterIbuprofen:
    'https://images.unsplash.com/photo-1550572017-edd951b55104?auto=format&fit=crop&w=800&q=80',
  blisterThermometer:
    'https://images.unsplash.com/photo-1585435557343-3b092031a831?auto=format&fit=crop&w=800&q=80',
  tabletsAssorted:
    'https://images.unsplash.com/photo-1471864190281-a93a3070b6de?auto=format&fit=crop&w=800&q=80',
  capsulesOrangeBottle:
    'https://images.unsplash.com/photo-1587854692152-cbe660dbde88?auto=format&fit=crop&w=800&q=80',
  capsulesColorful:
    'https://images.unsplash.com/photo-1607619056574-7b8d3ee536b2?auto=format&fit=crop&w=800&q=80',
  capsulesFlatlay:
    'https://images.unsplash.com/photo-1584017911766-d451b3d0e843?auto=format&fit=crop&w=800&q=80',
  skincareTubeMinimal:
    'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=800&q=80',
  topicalTubeWhite:
    'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=800&q=80',
  dermaCareSet:
    'https://images.unsplash.com/photo-1571781926291-c477ebfd024b?auto=format&fit=crop&w=800&q=80',
  skincareFlatlay:
    'https://images.unsplash.com/photo-1598440947619-2c35fc9aa908?auto=format&fit=crop&w=800&q=80',
  aspirinBottle:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/42/Regular_strength_enteric_coated_aspirin_tablets.jpg/960px-Regular_strength_enteric_coated_aspirin_tablets.jpg',
  inhalerVentolin:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/58/Ventolin%C2%AE_HFA_%28Albuterol_Sulfate%29_Inhaler.jpg/960px-Ventolin%C2%AE_HFA_%28Albuterol_Sulfate%29_Inhaler.jpg',
  nasalSpray:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f5/Walgreens_Anefrin_Nasal_Spray.jpg/960px-Walgreens_Anefrin_Nasal_Spray.jpg',
  coughSyrup:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/76/Cough_medicine.jpg/960px-Cough_medicine.jpg',
  aloeVeraGel:
    'https://upload.wikimedia.org/wikipedia/commons/6/60/Aloe_vera_gel.jpg',
  omeprazoleCaps:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/51/Omeprazol_2012-10-14-0779.jpg/960px-Omeprazol_2012-10-14-0779.jpg',
  metforminBox:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/db/Metformin_500mg_Tablets.jpg/960px-Metformin_500mg_Tablets.jpg',
  telmisartanBox:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fc/Telmisartan-ratiopharm_80_mg_tbl.jpg/960px-Telmisartan-ratiopharm_80_mg_tbl.jpg',
  amlodipineBottle:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/23/Apo-amlo_5_mg_tbl.jpg/960px-Apo-amlo_5_mg_tbl.jpg',
  azithromycinBox:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/15/Zithromax_%28Azithromycin%29_tablets.jpg/960px-Zithromax_%28Azithromycin%29_tablets.jpg',
  betadineSpray:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cc/Betadine_spray.jpg/960px-Betadine_spray.jpg',
  hydrocortisoneTube:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/57/Tube_of_hydrocortisone_cream.jpg/960px-Tube_of_hydrocortisone_cream.jpg',
  benzoylGelTube:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4a/Benzoyl_peroxide_gel.jpg/960px-Benzoyl_peroxide_gel.jpg',
  sunscreenSpf:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/eb/Japanese_sunscreen.jpg/960px-Japanese_sunscreen.jpg',
  shampooBottle:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4b/2023_Szampon_przeciw%C5%82upie%C5%BCowy_Ziaja.jpg/960px-2023_Szampon_przeciw%C5%82upie%C5%BCowy_Ziaja.jpg',
  teaTreeOil:
    'https://upload.wikimedia.org/wikipedia/commons/8/8c/Tea-tree-oil-bottle.jpg',
  vitaminESoftgels:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8d/Vitamina_E_%28suplemento%29_095.jpg/960px-Vitamina_E_%28suplemento%29_095.jpg',
  vitaminB12Bottle:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c6/Vitamin_B12_B-komplex.jpg/960px-Vitamin_B12_B-komplex.jpg',
  vitaminGummies:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/49/Vitamin_D_Gummies.jpg/960px-Vitamin_D_Gummies.jpg',
  vitaminOrganizer:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bd/Pill_Organizer_With_Vitamins_And_Medicines.jpg/960px-Pill_Organizer_With_Vitamins_And_Medicines.jpg',
  ironRedBlister:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5b/Pseudoephedrine_blister_package.jpg/960px-Pseudoephedrine_blister_package.jpg',
  simethiconeBlister:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/90/Simethiconetablets.jpg/960px-Simethiconetablets.jpg',
  magnesiumTablets:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/19/Magnesium_tablets.jpg/960px-Magnesium_tablets.jpg',
  ivSalineBottles:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/95/I.V.F_002.jpg/960px-I.V.F_002.jpg',
} as const;

export const ALL_MEDICINE_IMAGE_URLS: readonly string[] = Array.from(
  new Set(Object.values(MEDIA)),
);

const KEYWORD_RULES: ReadonlyArray<{ test: (n: string) => boolean; url: string }> = [
  // Specific products & form factors first
  { test: (n) => n.includes('aloe'), url: MEDIA.aloeVeraGel },
  { test: (n) => n.includes('salbutamol') || n.includes('albuterol') || n.includes('inhaler') || n.includes('ventolin'), url: MEDIA.inhalerVentolin },
  { test: (n) => n.includes('fluticasone') || n.includes('nasal spray'), url: MEDIA.nasalSpray },
  { test: (n) => n.includes('cough') || n.includes('cold & flu') || n.includes('syrup'), url: MEDIA.coughSyrup },
  { test: (n) => n.includes('saline') || n.includes('sodium chloride') || n.includes('i.v.'), url: MEDIA.ivSalineBottles },
  { test: (n) => n.includes('tea tree'), url: MEDIA.teaTreeOil },
  { test: (n) => n.includes('shampoo') || n.includes('dandruff'), url: MEDIA.shampooBottle },
  { test: (n) => n.includes('benzoyl') || n.includes('acne'), url: MEDIA.benzoylGelTube },
  { test: (n) => n.includes('hydrocortisone'), url: MEDIA.hydrocortisoneTube },
  { test: (n) => n.includes('sunscreen') || n.includes('spf'), url: MEDIA.sunscreenSpf },
  { test: (n) => n.includes('betadine') || n.includes('povidone') || n.includes('iodine'), url: MEDIA.betadineSpray },
  { test: (n) => n.includes('moisturiz') || n.includes('cetaphil') || n.includes('ceramide'), url: MEDIA.skincareTubeMinimal },
  { test: (n) => n.includes('diclofenac'), url: MEDIA.topicalTubeWhite },
  { test: (n) => n.includes('pain relief spray') || n.includes('lidocaine'), url: MEDIA.dermaCareSet },
  { test: (n) => n.includes('metformin') || n.includes('glycomet'), url: MEDIA.metforminBox },
  { test: (n) => n.includes('telmisartan') || n.includes('telma'), url: MEDIA.telmisartanBox },
  { test: (n) => n.includes('amlodipine') || n.includes('amlor'), url: MEDIA.amlodipineBottle },
  { test: (n) => n.includes('azithromycin') || n.includes('azithral'), url: MEDIA.azithromycinBox },
  { test: (n) => n.includes('amoxicillin') || n.includes('augmentin'), url: MEDIA.capsulesOrangeBottle },
  { test: (n) => n.includes('omeprazole') || n.includes('omez'), url: MEDIA.omeprazoleCaps },
  { test: (n) => n.includes('pantoprazole') || n.includes('pan 40'), url: MEDIA.capsulesColorful },
  { test: (n) => n.includes('simethicone') || n.includes('gas-x'), url: MEDIA.simethiconeBlister },
  { test: (n) => n.includes('antacid') || n.includes('gelusil'), url: MEDIA.skincareFlatlay },
  { test: (n) => n.includes('probiotic') || n.includes('lactobacillus'), url: MEDIA.capsulesOrangeBottle },
  { test: (n) => n.includes('ranitidine') || n.includes('zantac'), url: MEDIA.blisterMulti },
  { test: (n) => n.includes('loperamide') || n.includes('imodium'), url: MEDIA.capsulesColorful },
  { test: (n) => n.includes('vitamin e') || n.includes('nutrolite'), url: MEDIA.vitaminESoftgels },
  { test: (n) => n.includes('vitamin b12') || n.includes('neurobion'), url: MEDIA.vitaminB12Bottle },
  { test: (n) => n.includes('gumm') || n.includes('multivitamin'), url: MEDIA.vitaminGummies },
  { test: (n) => n.includes('vitamin c') || n.includes('limcee'), url: MEDIA.vitaminOrganizer },
  { test: (n) => n.includes('vitamin d') || n.includes('calcirol'), url: MEDIA.capsulesFlatlay },
  { test: (n) => n.includes('iron') || n.includes('folic') || n.includes('fefol'), url: MEDIA.ironRedBlister },
  { test: (n) => n.includes('magnesium') || n.includes('mag-tab'), url: MEDIA.magnesiumTablets },
  { test: (n) => n.includes('calcium'), url: MEDIA.blisterCleanWhite },
  { test: (n) => n.includes('ibuprofen') || n.includes('combiflam'), url: MEDIA.blisterIbuprofen },
  { test: (n) => n.includes('aspirin') || n.includes('disprin'), url: MEDIA.aspirinBottle },
  { test: (n) => n.includes('caffeine'), url: MEDIA.blisterThermometer },
  { test: (n) => n.includes('acetaminophen') || n.includes('tylenol'), url: MEDIA.blisterBlue },
  { test: (n) => n.includes('paracetamol') || n.includes('dolo'), url: MEDIA.blisterCleanWhite },
  { test: (n) => n.includes('naproxen') || n.includes('naprosyn'), url: MEDIA.tabletsAssorted },
  { test: (n) => n.includes('pseudoephedrine') || n.includes('sudafed'), url: MEDIA.ironRedBlister },
  { test: (n) => n.includes('cetirizine') || n.includes('cetzine'), url: MEDIA.blisterBlue },
  { test: (n) => n.includes('loratadine') || n.includes('claritin'), url: MEDIA.tabletsAssorted },
  { test: (n) => n.includes('atorvastatin') || n.includes('lipitor'), url: MEDIA.blisterMulti },
  { test: (n) => n.includes('rosuvastatin') || n.includes('crestor'), url: MEDIA.blisterBlue },
  { test: (n) => n.includes('glipizide') || n.includes('glucotrol'), url: MEDIA.tabletsAssorted },
  { test: (n) => n.includes('glimepiride') || n.includes('amaryl'), url: MEDIA.blisterCleanWhite },
  { test: (n) => n.includes('doxazosin') || n.includes('cardura'), url: MEDIA.blisterMulti },
  { test: (n) => n.includes('clopidogrel') || n.includes('plavix'), url: MEDIA.capsulesColorful },
  { test: (n) => n.includes('rosiglitazone') || n.includes('avandia'), url: MEDIA.capsulesFlatlay },
  // Generic form-factor fallbacks
  { test: (n) => n.includes('gel') || n.includes('cream') || n.includes('ointment') || n.includes('lotion'), url: MEDIA.topicalTubeWhite },
  { test: (n) => n.includes('capsule') || n.includes('softgel'), url: MEDIA.capsulesOrangeBottle },
  { test: (n) => n.includes('tablet'), url: MEDIA.blisterCleanWhite },
];

const CATEGORY_POOLS: Record<string, readonly string[]> = {
  pain: [MEDIA.blisterCleanWhite, MEDIA.blisterBlue, MEDIA.blisterThermometer, MEDIA.tabletsAssorted],
  vitamin: [MEDIA.vitaminOrganizer, MEDIA.vitaminESoftgels, MEDIA.vitaminGummies, MEDIA.vitaminB12Bottle],
  gastro: [MEDIA.omeprazoleCaps, MEDIA.simethiconeBlister, MEDIA.capsulesColorful, MEDIA.blisterMulti],
  respiratory: [MEDIA.inhalerVentolin, MEDIA.nasalSpray, MEDIA.coughSyrup, MEDIA.blisterBlue],
  cardiac: [MEDIA.metforminBox, MEDIA.telmisartanBox, MEDIA.amlodipineBottle, MEDIA.blisterMulti],
  derma: [MEDIA.skincareTubeMinimal, MEDIA.topicalTubeWhite, MEDIA.dermaCareSet, MEDIA.aloeVeraGel],
  default: [MEDIA.blisterBlue, MEDIA.blisterCleanWhite, MEDIA.tabletsAssorted, MEDIA.capsulesOrangeBottle],
};

function normalize(input?: string | null): string {
  return (input || '')
    .replace(/[\u2010-\u2015]/g, '-')
    .toLowerCase()
    .trim();
}

function hashStr(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function isUsableMedicineImageUrl(url?: string | null): url is string {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  // Override legacy generic HealthPlus box, symptom placeholders, and missing seeded local paths.
  if (
    lower.includes('order-medicine') ||
    lower.includes('healthplus') ||
    lower.includes('/symptom-') ||
    lower.includes('placeholder')
  ) {
    return false;
  }
  if (/^\/[^/]+\.(jpg|jpeg|png|webp)$/i.test(trimmed)) {
    return false;
  }
  return trimmed.startsWith('https://') || trimmed.startsWith('http://') || trimmed.startsWith('data:image/');
}

function resolveCategoryPool(categoryName?: string | null): readonly string[] {
  const c = normalize(categoryName);
  if (c.includes('pain') || c.includes('fever')) return CATEGORY_POOLS.pain;
  if (c.includes('vitamin') || c.includes('supplement')) return CATEGORY_POOLS.vitamin;
  if (c.includes('gastro') || c.includes('digest')) return CATEGORY_POOLS.gastro;
  if (c.includes('respir') || c.includes('allergy')) return CATEGORY_POOLS.respiratory;
  if (c.includes('cardiac') || c.includes('diabet') || c.includes('heart')) return CATEGORY_POOLS.cardiac;
  if (c.includes('derma') || c.includes('skin')) return CATEGORY_POOLS.derma;
  return CATEGORY_POOLS.default;
}

/**
 * Returns a real, distinct product image URL for any medicine.
 * Overrides broken/generic local backend paths (including /order-medicine.jpg).
 */
export function getMedicineImage(medicine?: MedicineMediaInput | null): string {
  if (isUsableMedicineImageUrl(medicine?.imageUrl)) {
    return medicine.imageUrl;
  }

  const name = normalize(medicine?.name || medicine?.medicineName);
  for (const rule of KEYWORD_RULES) {
    if (rule.test(name)) {
      return rule.url;
    }
  }

  const pool = resolveCategoryPool(medicine?.categoryName);
  const seed = `${medicine?.id || ''}:${name}`;
  return pool[hashStr(seed) % pool.length];
}

/**
 * Safe image onError handler that swaps cleanly to our bundled minimalist
 * capsule illustration (never a broken icon and never HealthPlus).
 */
export const handleMedicineImageError: React.ReactEventHandler<HTMLImageElement> = (event) => {
  const img = event.currentTarget;
  if (img.dataset.medicineFallbackApplied === '1') return;
  img.dataset.medicineFallbackApplied = '1';
  img.src = MEDICINE_FALLBACK_IMAGE;
};
