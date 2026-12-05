import { textField } from './action-input';
import { parsePrice } from './item';

// Owner-written listings, checked in the browser and again in the Server Action. Agent listings
// are checked by listingSchema (agent.ts).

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

/** Takes the form's values, or anything a crafted request sends (missing fields read as empty). */
export function validateListing(values: unknown) {
  const title = textField(values, 'title').trim().replace(/\s+/g, ' ');
  const description = textField(values, 'description').trim().replace(/\r\n/g, '\n');
  const kpCategory = textField(values, 'kpCategory').trim();
  const price = parsePrice(textField(values, 'price'));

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
