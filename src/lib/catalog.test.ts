import { describe, expect, it } from 'vitest';
import { en } from '@/i18n/messages/en';
import { sr } from '@/i18n/messages/sr';
import { CATEGORIES, FEATURE_KEYS, KP_CONDITIONS, kpSize, MEASUREMENT_KEYS } from './catalog';

describe('kpSize', () => {
  it('adds the European number KP shows next to a letter size', () => {
    expect(kpSize('L')).toBe('L (50)');
    expect(kpSize(' xl ')).toBe('XL (52)');
    expect(kpSize('2XL')).toBe('XXL (54)');
    expect(kpSize('XXXL')).toBe('3XL (56)');
  });

  it('keeps number sizes as they were entered', () => {
    expect(kpSize('52')).toBe('52');
    expect(kpSize('34/32')).toBe('34/32');
    expect(kpSize(null)).toBeNull();
  });
});

describe('CATEGORIES', () => {
  it('only uses known measurements and features', () => {
    for (const info of Object.values(CATEGORIES)) {
      for (const key of info.measurements) expect(MEASUREMENT_KEYS).toContain(key);
      for (const key of info.features) expect(FEATURE_KEYS).toContain(key);
    }
  });

  it('suggests a KP category for every kind of clothing', () => {
    const { OTHER, ...clothing } = CATEGORIES;
    expect(OTHER.kpCategory).toBeNull();
    for (const info of Object.values(clothing)) expect(info.kpCategory).toMatch(/›/);
  });

  it('has a label for every category, measurement and feature in both languages', () => {
    for (const messages of [sr, en]) {
      for (const key of Object.keys(CATEGORIES)) expect(messages.categories).toHaveProperty(key);
      for (const key of MEASUREMENT_KEYS) expect(messages.measurements[key].label).toBeTruthy();
      for (const key of FEATURE_KEYS) expect(messages.features[key]).toBeTruthy();
    }
  });
});

describe('KP_CONDITIONS', () => {
  it('maps every condition to one of the choices in the KP form', () => {
    const choices = ['Novo', 'Nekorišćeno (polovno)', 'Korišćeno (polovno)'];
    for (const value of Object.values(KP_CONDITIONS)) expect(choices).toContain(value);
  });
});
