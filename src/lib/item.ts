import { z } from 'zod';
import type { Category, Condition, ItemStatus } from '@/generated/prisma/enums';
import {
  CATEGORIES,
  CATEGORY_KEYS,
  CONDITION_KEYS,
  FEATURE_KEYS,
  type FeatureKey,
  type MeasurementKey,
} from './catalog';

// Used twice: in the browser for instant feedback, and in the Server Actions, where it really
// counts, because anything sent from the browser can be changed. Every field is optional except
// the category: the photos and labels carry most of what a listing needs.

/** What the form sends: everything as typed, numbers included. */
export type ItemFormValues = {
  name: string;
  brand: string;
  category: Category;
  size: string;
  condition: Condition | '';
  measurements: Partial<Record<MeasurementKey, string>>;
  customMeasurements: { label: string; cm: string }[];
  features: FeatureKey[];
  defects: string;
  notes: string;
  priceEstimate: string;
  minPrice: string;
  originalPrice: string;
};

/** What gets saved. */
export type ItemData = {
  name: string;
  brand: string | null;
  category: Category;
  size: string | null;
  condition: Condition | null;
  measurements: Partial<Record<MeasurementKey, number>>;
  customMeasurements: { label: string; cm: number }[];
  features: FeatureKey[];
  defects: string | null;
  notes: string | null;
  priceEstimate: number | null;
  minPrice: number | null;
  originalPrice: number | null;
};

/** Why a field was rejected. The form turns the code into a message in the owner's language. */
export type ItemErrorCode = 'cm' | 'price' | 'customLabel' | 'customCm' | 'tooLong' | 'invalid';

/** Error code per field, keyed by path: "name", "measurements.chest", "customMeasurements.0.cm". */
export type ItemErrors = Record<string, ItemErrorCode>;

export const MAX_CUSTOM_MEASUREMENTS = 12;
const MAX_PRICE = 10_000_000;

const text = (max: number) => z.string().trim().max(max, 'tooLong');

const formSchema = z.object({
  name: text(120),
  brand: text(60),
  category: z.enum(CATEGORY_KEYS, 'invalid'),
  size: text(30),
  condition: z.union([z.enum(CONDITION_KEYS), z.literal('')], 'invalid'),
  measurements: z.record(z.string(), z.string()),
  customMeasurements: z
    .array(z.object({ label: text(60), cm: z.string() }))
    .max(MAX_CUSTOM_MEASUREMENTS, 'invalid'),
  features: z.array(z.enum(FEATURE_KEYS, 'invalid')).max(FEATURE_KEYS.length, 'invalid'),
  defects: text(500),
  notes: text(3000),
  priceEstimate: z.string(),
  minPrice: z.string(),
  originalPrice: z.string(),
});

/** "60", "60,5" or "60.5" in cm. Empty is null, anything outside 1–400 cm is 'invalid'. */
export function parseCm(value: string): number | null | 'invalid' {
  const text = value.trim();
  if (!text) return null;
  const number = Number(text.replace(',', '.'));
  if (!Number.isFinite(number) || number < 1 || number > 400) return 'invalid';
  return Math.round(number * 10) / 10;
}

/** "8500", "8.500", "8,500" or "8 500 din" in RSD. Empty is null. */
export function parsePrice(value: string): number | null | 'invalid' {
  const text = value.trim();
  if (!text) return null;
  if (!/^[\d.,\s]+(din\.?|rsd)?$/i.test(text)) return 'invalid';
  const number = Number(text.replace(/[^\d]/g, ''));
  if (!number || number > MAX_PRICE) return 'invalid';
  return number;
}

export function validateItem(values: unknown) {
  const result = formSchema.safeParse(values);
  const errors: ItemErrors = {};
  if (!result.success) {
    for (const issue of result.error.issues) {
      const code = issue.message === 'tooLong' ? 'tooLong' : 'invalid';
      errors[issue.path.join('.')] ??= code;
    }
    return { data: null, errors };
  }
  const form = result.data;
  const category = CATEGORIES[form.category];

  // Only what belongs to the category is kept, e.g. no sleeve or hood on trousers.
  const measurements: ItemData['measurements'] = {};
  for (const key of category.measurements) {
    const cm = parseCm(form.measurements[key] ?? '');
    if (cm === 'invalid') errors[`measurements.${key}`] = 'cm';
    else if (cm !== null) measurements[key] = cm;
  }
  const features = category.features.filter((key) => form.features.includes(key));

  const customMeasurements: ItemData['customMeasurements'] = [];
  form.customMeasurements.forEach(({ label, cm: rawCm }, index) => {
    const cm = parseCm(rawCm);
    if (!label && cm === null) return; // an empty row is simply left out
    if (!label) errors[`customMeasurements.${index}.label`] = 'customLabel';
    if (cm === null) errors[`customMeasurements.${index}.cm`] = 'customCm';
    else if (cm === 'invalid') errors[`customMeasurements.${index}.cm`] = 'cm';
    else if (label) customMeasurements.push({ label, cm });
  });

  const prices = {
    priceEstimate: parsePrice(form.priceEstimate),
    minPrice: parsePrice(form.minPrice),
    originalPrice: parsePrice(form.originalPrice),
  };
  for (const [key, price] of Object.entries(prices)) {
    if (price === 'invalid') errors[key] = 'price';
  }

  if (Object.keys(errors).length > 0) return { data: null, errors };

  const amount = (price: number | null | 'invalid') => (price === 'invalid' ? null : price);
  const data: ItemData = {
    name: form.name,
    brand: form.brand || null,
    category: form.category,
    size: form.size || null,
    condition: form.condition || null,
    measurements,
    customMeasurements,
    features,
    defects: form.defects || null,
    notes: form.notes || null,
    priceEstimate: amount(prices.priceEstimate),
    minPrice: amount(prices.minPrice),
    originalPrice: amount(prices.originalPrice),
  };
  return { data, errors: null };
}

/**
 * A finished listing describes the item as it was. If the item changes before it's posted, the
 * listing goes back in the queue to be written again. Posted and sold items keep their status.
 */
export function statusAfterEdit(item: { status: ItemStatus; listingOutdated: boolean }): {
  status: ItemStatus;
  listingOutdated: boolean;
} {
  if (item.status === 'WAITING') return item; // not written yet, nothing to redo
  return { status: item.status === 'READY' ? 'WAITING' : item.status, listingOutdated: true };
}

export function emptyFormValues(category: Category = 'JACKET'): ItemFormValues {
  return {
    name: '',
    brand: '',
    category,
    size: '',
    condition: '',
    measurements: {},
    customMeasurements: [],
    features: [],
    defects: '',
    notes: '',
    priceEstimate: '',
    minPrice: '',
    originalPrice: '',
  };
}
