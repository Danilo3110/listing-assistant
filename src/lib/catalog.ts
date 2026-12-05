import type { Category, Condition, ItemStatus } from '@/generated/prisma/enums';

// Everything the app knows about clothes: categories, measurements, features, and how they map
// to the fields of the KupujemProdajem posting form. Labels live in src/i18n/messages.
// Only type imports from Prisma, so this file is safe to use in Client Components.

export const MAX_PHOTOS = 10;

export const MEASUREMENT_KEYS = [
  'chest',
  'shoulders',
  'length',
  'sleeve',
  'waist',
  'outseam',
  'inseam',
  'legOpening',
] as const;
export type MeasurementKey = (typeof MEASUREMENT_KEYS)[number];

/** Quick ticks in the form: things buyers ask about that photos don't always show. */
export const FEATURE_KEYS = [
  'waterproof',
  'windproof',
  'down',
  'insulated',
  'hood',
  'detachableHood',
  'fleece',
  'fullZip',
  'turtleneck',
  'braces',
  'gaiters',
  'vents',
  'skiPass',
  'adjustableWaist',
  'stretch',
  'manyPockets',
  'reflective',
  'receipt',
] as const;
export type FeatureKey = (typeof FEATURE_KEYS)[number];

export type CategoryGroup = 'top' | 'bottom' | 'other';

type CategoryInfo = {
  group: CategoryGroup;
  measurements: readonly MeasurementKey[];
  features: readonly FeatureKey[];
  /** Where this kind of item usually goes on KP. The listing can pick another one. */
  kpCategory: string | null;
};

const TOP: readonly MeasurementKey[] = ['chest', 'shoulders', 'length', 'sleeve'];
const BOTTOM: readonly MeasurementKey[] = ['waist', 'outseam', 'inseam', 'legOpening'];

export const CATEGORIES: Record<Category, CategoryInfo> = {
  JACKET: {
    group: 'top',
    measurements: TOP,
    features: [
      'waterproof',
      'windproof',
      'down',
      'insulated',
      'hood',
      'detachableHood',
      'vents',
      'skiPass',
      'manyPockets',
      'receipt',
    ],
    kpCategory: 'Odeća | Muška › Jakne i šuškavci',
  },
  VEST: {
    group: 'top',
    measurements: ['chest', 'shoulders', 'length'],
    features: ['down', 'insulated', 'waterproof', 'windproof', 'manyPockets', 'receipt'],
    kpCategory: 'Odeća | Muška › Prsluci',
  },
  HOODIE: {
    group: 'top',
    measurements: TOP,
    features: ['hood', 'fullZip', 'fleece', 'receipt'],
    kpCategory: 'Odeća | Muška › Duksevi i trenerke',
  },
  SWEATER: {
    group: 'top',
    measurements: TOP,
    features: ['fullZip', 'turtleneck', 'receipt'],
    kpCategory: 'Odeća | Muška › Džemperi i rolke',
  },
  SKI_PANTS: {
    group: 'bottom',
    measurements: BOTTOM,
    features: [
      'waterproof',
      'windproof',
      'insulated',
      'braces',
      'gaiters',
      'vents',
      'skiPass',
      'adjustableWaist',
      'reflective',
      'receipt',
    ],
    kpCategory: 'Sport i razonoda › Ski oprema | Odela i ostalo',
  },
  PANTS: {
    group: 'bottom',
    measurements: BOTTOM,
    features: ['insulated', 'stretch', 'manyPockets', 'adjustableWaist', 'receipt'],
    kpCategory: 'Odeća | Muška › Pantalone',
  },
  OTHER: {
    group: 'other',
    measurements: [],
    features: ['waterproof', 'insulated', 'receipt'],
    kpCategory: null,
  },
};

export const CATEGORY_KEYS = Object.keys(CATEGORIES) as [Category, ...Category[]];

export const CONDITION_KEYS: [Condition, ...Condition[]] = [
  'NEW_WITH_TAGS',
  'NEW_WITHOUT_TAGS',
  'WORN_ONCE_OR_TWICE',
  'WORN_EXCELLENT',
];

/** The matching choice in KP's "Stanje" field. */
export const KP_CONDITIONS: Record<Condition, string> = {
  NEW_WITH_TAGS: 'Novo',
  NEW_WITHOUT_TAGS: 'Nekorišćeno (polovno)',
  WORN_ONCE_OR_TWICE: 'Korišćeno (polovno)',
  WORN_EXCELLENT: 'Korišćeno (polovno)',
};

export const SIZE_SHORTCUTS = ['S', 'M', 'L', 'XL', 'XXL', '3XL'];

/** KP shows letter sizes with the European number next to them. */
const KP_SIZES: Record<string, string> = {
  XS: 'XS (44)',
  S: 'S (46)',
  M: 'M (48)',
  L: 'L (50)',
  XL: 'XL (52)',
  XXL: 'XXL (54)',
  '2XL': 'XXL (54)',
  '3XL': '3XL (56)',
  XXXL: '3XL (56)',
};

/** "l" -> "L (50)". Anything else (52, 34/32) is shown as it was entered. */
export function kpSize(size: string | null) {
  if (!size) return null;
  return KP_SIZES[size.trim().toUpperCase()] ?? size;
}

export type StatusTone = 'amber' | 'green' | 'blue' | 'gray';

export const STATUS_TONES: Record<ItemStatus, StatusTone> = {
  WAITING: 'amber',
  READY: 'green',
  POSTED: 'blue',
  SOLD: 'gray',
};

export const STATUS_KEYS = Object.keys(STATUS_TONES) as [ItemStatus, ...ItemStatus[]];
