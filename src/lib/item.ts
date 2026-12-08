import { z } from 'zod';
import type { Category, Condition, Fit, ItemStatus } from '@/generated/prisma/enums';
import {
  CATEGORIES,
  CATEGORY_KEYS,
  CONDITION_KEYS,
  FEATURE_KEYS,
  FIT_KEYS,
  type FeatureKey,
  type MeasurementKey,
} from './catalog';

// Runs in the browser for instant feedback and again in Server Actions, where it actually counts.
// Only the category is required: photos and labels carry most of a listing.

/** Raw form values; numbers stay strings as typed. */
export type ItemFormValues = {
  name: string;
  brand: string;
  model: string;
  category: Category;
  size: string;
  fit: Fit | '';
  condition: Condition | '';
  color: string;
  material: string;
  measurements: Partial<Record<MeasurementKey, string>>;
  customMeasurements: { label: string; cm: string }[];
  features: FeatureKey[];
  defects: string;
  notes: string;
  productLink: string;
  purchase: string;
  priceEstimate: string;
  minPrice: string;
  originalPrice: string;
  priceFixed: boolean;
  exchange: boolean;
};

/** Validated values, as saved. */
export type ItemData = {
  name: string;
  brand: string | null;
  model: string | null;
  category: Category;
  size: string | null;
  fit: Fit | null;
  condition: Condition | null;
  color: string | null;
  material: string | null;
  measurements: Partial<Record<MeasurementKey, number>>;
  customMeasurements: { label: string; cm: number }[];
  features: FeatureKey[];
  defects: string | null;
  notes: string | null;
  productLink: string | null;
  purchase: string | null;
  priceEstimate: number | null;
  minPrice: number | null;
  originalPrice: number | null;
  priceFixed: boolean;
  exchange: boolean;
};

export type ItemErrorCode =
  'cm' | 'price' | 'customLabel' | 'customCm' | 'url' | 'tooLong' | 'invalid';

/** Error code per field, keyed by path: "name", "measurements.chest", "customMeasurements.0.cm". */
export type ItemErrors = Record<string, ItemErrorCode>;

export const MAX_CUSTOM_MEASUREMENTS = 12;
const MAX_PRICE = 10_000_000;

const text = (max: number) => z.string().trim().max(max, 'tooLong');

const formSchema = z.object({
  name: text(120),
  brand: text(60),
  model: text(80),
  category: z.enum(CATEGORY_KEYS, 'invalid'),
  size: text(30),
  fit: z.union([z.enum(FIT_KEYS), z.literal('')], 'invalid'),
  condition: z.union([z.enum(CONDITION_KEYS), z.literal('')], 'invalid'),
  color: text(60),
  material: text(120),
  measurements: z.record(z.string(), z.string()),
  customMeasurements: z
    .array(z.object({ label: text(60), cm: z.string() }))
    .max(MAX_CUSTOM_MEASUREMENTS, 'invalid'),
  features: z.array(z.enum(FEATURE_KEYS, 'invalid')).max(FEATURE_KEYS.length, 'invalid'),
  defects: text(500),
  notes: text(3000),
  productLink: text(500),
  purchase: text(120),
  priceEstimate: z.string(),
  minPrice: z.string(),
  originalPrice: z.string(),
  priceFixed: z.boolean('invalid'),
  exchange: z.boolean('invalid'),
});

/** "60", "60,5" or "60.5" in cm (or litres). Empty is null, anything outside 1–400 is 'invalid'. */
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
  // Dots and commas group thousands; one or two digits after the last one are paras, dropped.
  const whole = text
    .replace(/(din\.?|rsd)$/i, '')
    .trim()
    .replace(/[.,]\d{1,2}$/, '');
  const number = Number(whole.replace(/[^\d]/g, ''));
  if (!number || number > MAX_PRICE) return 'invalid';
  return number;
}

/** http(s) only; "https://" is added when the scheme is missing. Empty is null. */
export function parseLink(value: string): string | null | 'invalid' {
  const text = value.trim();
  if (!text) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return 'invalid';
    if (!url.hostname.includes('.')) return 'invalid';
    return url.href;
  } catch {
    return 'invalid';
  }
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

  // Drop what the category doesn't have, e.g. a sleeve on trousers or a size on a bag.
  const measurements: ItemData['measurements'] = {};
  for (const key of category.measurements) {
    const cm = parseCm(form.measurements[key] ?? '');
    if (cm === 'invalid') errors[`measurements.${key}`] = 'cm';
    else if (cm !== null) measurements[key] = cm;
  }
  const features = category.features.filter((key) => form.features.includes(key));
  const hasSize = category.sizes !== null;

  const customMeasurements: ItemData['customMeasurements'] = [];
  form.customMeasurements.forEach(({ label, cm: rawCm }, index) => {
    const cm = parseCm(rawCm);
    if (!label && cm === null) return; // empty row
    if (!label) errors[`customMeasurements.${index}.label`] = 'customLabel';
    if (cm === null) errors[`customMeasurements.${index}.cm`] = 'customCm';
    else if (cm === 'invalid') errors[`customMeasurements.${index}.cm`] = 'cm';
    else if (label) customMeasurements.push({ label, cm });
  });

  const productLink = parseLink(form.productLink);
  if (productLink === 'invalid') errors.productLink = 'url';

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
    model: form.model || null,
    category: form.category,
    size: (hasSize && form.size) || null,
    fit: (hasSize && form.fit) || null,
    condition: form.condition || null,
    color: form.color || null,
    material: form.material || null,
    measurements,
    customMeasurements,
    features,
    defects: form.defects || null,
    notes: form.notes || null,
    productLink: productLink === 'invalid' ? null : productLink,
    purchase: form.purchase || null,
    priceEstimate: amount(prices.priceEstimate),
    minPrice: amount(prices.minPrice),
    originalPrice: amount(prices.originalPrice),
    priceFixed: form.priceFixed,
    exchange: form.exchange,
  };
  return { data, errors: null };
}

/** An edit outdates the listing: READY goes back to the queue, later statuses are only flagged. */
export function statusAfterEdit(item: { status: ItemStatus; listingOutdated: boolean }): {
  status: ItemStatus;
  listingOutdated: boolean;
} {
  // Nothing written yet. Only these two fields: the result goes straight into the update.
  if (item.status === 'WAITING')
    return { status: 'WAITING', listingOutdated: item.listingOutdated };
  return { status: item.status === 'READY' ? 'WAITING' : item.status, listingOutdated: true };
}

/** The owner's own listing text is current: a waiting item is ready, later statuses stay. */
export function statusAfterListing(item: { status: ItemStatus }): {
  status: ItemStatus;
  listingOutdated: boolean;
} {
  return { status: item.status === 'WAITING' ? 'READY' : item.status, listingOutdated: false };
}

export function emptyFormValues(category: Category = 'JACKET'): ItemFormValues {
  return {
    name: '',
    brand: '',
    model: '',
    category,
    size: '',
    fit: '',
    condition: '',
    color: '',
    material: '',
    measurements: {},
    customMeasurements: [],
    features: [],
    defects: '',
    notes: '',
    productLink: '',
    purchase: '',
    priceEstimate: '',
    minPrice: '',
    originalPrice: '',
    priceFixed: false,
    exchange: false,
  };
}

/** Toggles a comma-separated choice: "Crna" + "Siva" -> "Crna, Siva", then "Crna" -> "Siva". */
export function toggleListValue(list: string, value: string) {
  const entries = list
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
  const index = entries.findIndex((entry) => entry.toLowerCase() === value.toLowerCase());
  if (index >= 0) entries.splice(index, 1);
  else entries.push(value);
  return entries.join(', ');
}

/** Whether a comma-separated field contains a choice, ignoring case. */
export function hasListValue(list: string, value: string) {
  return list.split(',').some((entry) => entry.trim().toLowerCase() === value.toLowerCase());
}
