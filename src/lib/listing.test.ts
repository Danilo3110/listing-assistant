import { describe, expect, it } from 'vitest';
import { validateListing, type ListingFormValues } from './listing';

const VALID: ListingFormValues = {
  title: 'Columbia zimska jakna, XL, nova sa etiketom',
  description: 'Nova, nikad nošena jakna sa etiketom. Topla, vodootporna, sa kapuljačom.',
  price: '8.500',
  kpCategory: 'Odeća | Muška › Jakne i šuškavci',
};

describe('validateListing', () => {
  it('accepts a complete listing and tidies the text', () => {
    const { data, errors } = validateListing({
      ...VALID,
      title: '  Columbia   zimska jakna, XL ',
      description: `${VALID.description}\r\nLično preuzimanje na Novom Beogradu.  `,
    });
    expect(errors).toBeNull();
    expect(data).toEqual({
      title: 'Columbia zimska jakna, XL',
      description: `${VALID.description}\nLično preuzimanje na Novom Beogradu.`,
      price: 8500,
      kpCategory: 'Odeća | Muška › Jakne i šuškavci',
    });
  });

  it('saves an empty KP category as none', () => {
    expect(validateListing({ ...VALID, kpCategory: '  ' }).data?.kpCategory).toBeNull();
  });

  it('names each field that is missing or out of bounds', () => {
    const { data, errors } = validateListing({
      title: 'Jak',
      description: 'Kratko.',
      price: '',
      kpCategory: 'x'.repeat(121),
    });
    expect(data).toBeNull();
    expect(errors).toEqual({
      title: 'title',
      description: 'description',
      price: 'price',
      kpCategory: 'kpCategory',
    });
  });

  it('rejects a price that is not a number of dinars', () => {
    expect(validateListing({ ...VALID, price: 'dogovor' }).errors).toEqual({ price: 'price' });
  });
});

describe('validateListing with crafted input', () => {
  it('reads missing or odd fields as empty instead of crashing', () => {
    expect(validateListing(null).errors).toMatchObject({ title: 'title', price: 'price' });
    expect(validateListing({ title: 7, description: [], price: {} }).data).toBeNull();
  });
});
