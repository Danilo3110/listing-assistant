import { describe, expect, it } from 'vitest';
import {
  emptyFormValues,
  hasListValue,
  parseCm,
  parseLink,
  parsePrice,
  statusAfterEdit,
  statusAfterListing,
  toggleListValue,
  validateItem,
  type ItemFormValues,
} from './item';

function form(values: Partial<ItemFormValues> = {}): ItemFormValues {
  return { ...emptyFormValues(), ...values };
}

describe('parseCm', () => {
  it('reads whole and decimal numbers with a comma or a dot', () => {
    expect(parseCm('60')).toBe(60);
    expect(parseCm(' 60,5 ')).toBe(60.5);
    expect(parseCm('60.54')).toBe(60.5);
  });

  it('treats an empty field as no measurement', () => {
    expect(parseCm('')).toBeNull();
    expect(parseCm('   ')).toBeNull();
  });

  it('rejects text and sizes no garment has', () => {
    expect(parseCm('šezdeset')).toBe('invalid');
    expect(parseCm('0')).toBe('invalid');
    expect(parseCm('401')).toBe('invalid');
  });
});

describe('parsePrice', () => {
  it('reads prices written the ways people write them', () => {
    expect(parsePrice('8500')).toBe(8500);
    expect(parsePrice('8.500')).toBe(8500);
    expect(parsePrice('8,500')).toBe(8500);
    expect(parsePrice('8 500 din')).toBe(8500);
    expect(parsePrice('12000 RSD')).toBe(12000);
  });

  it('drops paras instead of multiplying the price by 100', () => {
    expect(parsePrice('7.500,00')).toBe(7500);
    expect(parsePrice('7500.00')).toBe(7500);
    expect(parsePrice('7.500,00 din')).toBe(7500);
  });

  it('treats an empty field as no price', () => {
    expect(parsePrice('')).toBeNull();
  });

  it('rejects zero, text and absurd amounts', () => {
    expect(parsePrice('0')).toBe('invalid');
    expect(parsePrice('oko 5000')).toBe('invalid');
    expect(parsePrice('€50')).toBe('invalid');
    expect(parsePrice('99999999')).toBe('invalid');
  });
});

describe('validateItem', () => {
  it('accepts a form with only the category filled in', () => {
    const { data, errors } = validateItem(form());
    expect(errors).toBeNull();
    expect(data).toEqual({
      name: '',
      brand: null,
      model: null,
      category: 'JACKET',
      size: null,
      fit: null,
      condition: null,
      color: null,
      material: null,
      productLink: null,
      purchase: null,
      priceFixed: false,
      exchange: false,
      measurements: {},
      customMeasurements: [],
      features: [],
      defects: null,
      notes: null,
      priceEstimate: null,
      minPrice: null,
      originalPrice: null,
    });
  });

  it('trims text and turns numbers into numbers', () => {
    const { data } = validateItem(
      form({
        name: '  Zimska jakna  ',
        brand: ' Columbia ',
        size: 'XL',
        condition: 'NEW_WITH_TAGS',
        measurements: { chest: '62', length: '74,5' },
        priceEstimate: '8.000',
        minPrice: '6500',
        originalPrice: '15.990 din',
      }),
    );
    expect(data).toMatchObject({
      name: 'Zimska jakna',
      brand: 'Columbia',
      size: 'XL',
      condition: 'NEW_WITH_TAGS',
      measurements: { chest: 62, length: 74.5 },
      priceEstimate: 8000,
      minPrice: 6500,
      originalPrice: 15990,
    });
  });

  it('keeps only the measurements and features that belong to the category', () => {
    // Trousers have no sleeve and no hood, even if the form still sends them after a switch.
    const { data } = validateItem(
      form({
        category: 'PANTS',
        measurements: { waist: '42', sleeve: '65', inseam: '80' },
        features: ['hood', 'stretch'],
      }),
    );
    expect(data?.measurements).toEqual({ waist: 42, inseam: 80 });
    expect(data?.features).toEqual(['stretch']);
  });

  it('leaves out empty custom rows and keeps complete ones', () => {
    const { data } = validateItem(
      form({
        customMeasurements: [
          { label: 'Kapuljača', cm: '35' },
          { label: '', cm: '' },
        ],
      }),
    );
    expect(data?.customMeasurements).toEqual([{ label: 'Kapuljača', cm: 35 }]);
  });

  it('points at every field that needs fixing', () => {
    const { data, errors } = validateItem(
      form({
        measurements: { chest: 'široko' },
        customMeasurements: [
          { label: '', cm: '30' },
          { label: 'Struk', cm: '' },
        ],
        priceEstimate: 'mnogo',
      }),
    );
    expect(data).toBeNull();
    expect(errors).toEqual({
      'measurements.chest': 'cm',
      'customMeasurements.0.label': 'customLabel',
      'customMeasurements.1.cm': 'customCm',
      priceEstimate: 'price',
    });
  });

  it('rejects text that is too long and values the form never offers', () => {
    expect(validateItem(form({ name: 'a'.repeat(121) })).errors).toEqual({ name: 'tooLong' });
    expect(validateItem({ ...form(), category: 'SANDALS' }).errors).toEqual({
      category: 'invalid',
    });
    expect(validateItem({ ...form(), features: ['heated'] }).errors).toEqual({
      'features.0': 'invalid',
    });
    expect(validateItem(null).data).toBeNull();
  });
});

describe('validateItem for things without a size', () => {
  it('drops the size and fit of a bag, even if the form still sends them', () => {
    const { data } = validateItem(form({ category: 'BACKPACK', size: 'L', fit: 'RUNS_SMALL' }));
    expect(data).toMatchObject({ size: null, fit: null });
  });

  it('checks the product link and adds https:// when it was left out', () => {
    expect(validateItem(form({ productLink: 'shop.rs/jakna' })).data?.productLink).toBe(
      'https://shop.rs/jakna',
    );
    expect(validateItem(form({ productLink: 'nije link' })).errors).toEqual({
      productLink: 'url',
    });
  });
});

describe('parseLink', () => {
  it('keeps http(s) links and completes bare addresses', () => {
    expect(parseLink('https://www.kupujemprodajem.com/oglas/1')).toBe(
      'https://www.kupujemprodajem.com/oglas/1',
    );
    expect(parseLink(' kupujemprodajem.com/oglas/1 ')).toBe('https://kupujemprodajem.com/oglas/1');
    expect(parseLink('')).toBeNull();
  });

  it('refuses other schemes and words that are not addresses', () => {
    expect(parseLink('javascript:alert(1)')).toBe('invalid');
    expect(parseLink('ftp://example.com')).toBe('invalid');
    expect(parseLink('localhost')).toBe('invalid');
  });
});

describe('toggleListValue', () => {
  it('adds and removes a choice in comma-separated text, ignoring case', () => {
    expect(toggleListValue('', 'Crna')).toBe('Crna');
    expect(toggleListValue('Crna', 'Siva')).toBe('Crna, Siva');
    expect(toggleListValue('crna, Siva', 'Crna')).toBe('Siva');
    expect(hasListValue('crna, Siva', 'siva')).toBe(true);
    expect(hasListValue('Tamnosiva', 'Siva')).toBe(false);
  });
});

describe('statusAfterEdit', () => {
  it('sends a finished listing that is not posted yet back to be written again', () => {
    expect(statusAfterEdit({ status: 'READY', listingOutdated: false })).toEqual({
      status: 'WAITING',
      listingOutdated: true,
    });
  });

  it('keeps posted and sold items where they are, but notes the listing is outdated', () => {
    expect(statusAfterEdit({ status: 'POSTED', listingOutdated: false })).toEqual({
      status: 'POSTED',
      listingOutdated: true,
    });
    expect(statusAfterEdit({ status: 'SOLD', listingOutdated: false }).status).toBe('SOLD');
  });

  it('changes nothing for an item that has no listing yet', () => {
    expect(statusAfterEdit({ status: 'WAITING', listingOutdated: false })).toEqual({
      status: 'WAITING',
      listingOutdated: false,
    });
  });

  it('returns only the two fields, since the result goes straight into the update', () => {
    const item = { id: 11, status: 'WAITING' as const, listingOutdated: true, listing: null };
    expect(statusAfterEdit(item)).toStrictEqual({ status: 'WAITING', listingOutdated: true });
  });
});

describe('statusAfterListing', () => {
  it('makes a waiting item ready and the listing current', () => {
    expect(statusAfterListing({ status: 'WAITING' })).toEqual({
      status: 'READY',
      listingOutdated: false,
    });
  });

  it('keeps the place of an item already on the market', () => {
    expect(statusAfterListing({ status: 'POSTED' })).toEqual({
      status: 'POSTED',
      listingOutdated: false,
    });
  });
});
