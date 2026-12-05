import { parsePrice } from './item';

// The listing text the owner writes or edits in the app. Checked in the browser and again in the
// Server Action. Listings from the processing script are checked by listingSchema in agent.ts.

export type ListingFormValues = {
  title: string;
  description: string;
  price: string;
  kpCategory: string;
};

/** The field name doubles as the error code: each field has one way to be wrong. */
export type ListingErrors = Partial<Record<keyof ListingFormValues, keyof ListingFormValues>>;

export type ListingData = {
  title: string;
  description: string;
  price: number;
  kpCategory: string | null;
};

export const TITLE_LIMITS = { min: 5, max: 100 };
export const DESCRIPTION_LIMITS = { min: 20, max: 5000 };
export const KP_CATEGORY_MAX = 120;

export function validateListing(values: ListingFormValues) {
  const title = values.title.trim().replace(/\s+/g, ' ');
  const description = values.description.trim().replace(/\r\n/g, '\n');
  const kpCategory = values.kpCategory.trim();
  const price = parsePrice(values.price);

  const errors: ListingErrors = {};
  if (title.length < TITLE_LIMITS.min || title.length > TITLE_LIMITS.max) errors.title = 'title';
  if (description.length < DESCRIPTION_LIMITS.min || description.length > DESCRIPTION_LIMITS.max) {
    errors.description = 'description';
  }
  if (price === null || price === 'invalid') errors.price = 'price';
  if (kpCategory.length > KP_CATEGORY_MAX) errors.kpCategory = 'kpCategory';

  if (Object.keys(errors).length > 0 || typeof price !== 'number') return { data: null, errors };
  const data: ListingData = { title, description, price, kpCategory: kpCategory || null };
  return { data, errors: null };
}
