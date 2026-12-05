import { describe, expect, it } from 'vitest';
import {
  emptyFormValues,
  parseCm,
  parsePrice,
  statusAfterEdit,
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
      category: 'JACKET',
      size: null,
      condition: null,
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
    expect(validateItem({ ...form(), category: 'SHOES' }).errors).toEqual({ category: 'invalid' });
    expect(validateItem({ ...form(), features: ['heated'] }).errors).toEqual({
      'features.0': 'invalid',
    });
    expect(validateItem(null).data).toBeNull();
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
});
