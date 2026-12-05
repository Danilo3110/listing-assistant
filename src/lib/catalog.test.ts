import { describe, expect, it } from 'vitest';
import { en } from '@/i18n/messages/en';
import { sr } from '@/i18n/messages/sr';
import {
  CATEGORIES,
  FEATURE_KEYS,
  KP_COLORS,
  KP_CONDITIONS,
  kpColors,
  kpMaterials,
  kpSize,
  MAX_PHOTOS,
  MEASUREMENT_KEYS,
  measurementUnit,
} from './catalog';

describe('kpSize', () => {
  it('adds the European number KP shows next to a letter size', () => {
    expect(kpSize('L', 'JACKET')).toBe('L (50)');
    expect(kpSize(' xl ', 'HOODIE')).toBe('XL (52)');
    expect(kpSize('2XL', 'JACKET')).toBe('XXL (54)');
    expect(kpSize('XXXL', 'JACKET')).toBe('3XL+ (56+)');
    expect(kpSize('52', 'JACKET')).toBe('XL (52)');
    expect(kpSize('univerzalna', 'CAP')).toBeNull();
  });

  it('keeps other clothing sizes as they were entered', () => {
    expect(kpSize('34/32', 'JEANS')).toBe('34/32');
    expect(kpSize('XS', 'JACKET')).toBe('XS');
    expect(kpSize(null, 'JACKET')).toBeNull();
  });

  it('writes shoe sizes the way KP lists them', () => {
    expect(kpSize('42,5', 'SNEAKERS')).toBe('42.5');
    expect(kpSize('44', 'BOOTS')).toBe('44');
    expect(kpSize('51', 'SHOES')).toBe('50+');
    expect(kpSize('27 cm', 'SNEAKERS')).toBe('27 cm');
  });

  it('has nothing to say for things KP asks no size for', () => {
    expect(kpSize('L', 'BACKPACK')).toBeNull();
    expect(kpSize('M', 'GLOVES')).toBeNull();
  });
});

describe('kpColors', () => {
  it('finds KP colours in what the owner wrote, in any gender form', () => {
    expect(kpColors('crni')).toEqual(['Crna']);
    expect(kpColors('Crne, sive')).toEqual(
      KP_COLORS.filter((color) => color === 'Crna' || color === 'Siva'),
    );
    expect(kpColors('teget')).toEqual(['Teget']);
    expect(kpColors('tamnoplava')).toEqual(['Plava']);
  });

  it('is empty when no KP colour is named', () => {
    expect(kpColors('boja kafe')).toEqual([]);
    expect(kpColors(null)).toEqual([]);
  });
});

describe('kpMaterials', () => {
  it('reads a label’s composition with KP’s names for clothing', () => {
    expect(kpMaterials('80% pamuk, 20% poliester', 'HOODIE')).toEqual([
      'Pamuk (Cotton)',
      'Poliester',
    ]);
    expect(kpMaterials('Polyamide / elastane', 'PANTS')).toEqual(['Elastin', 'Najlon']);
  });

  it('prefers the longer name, so eco leather isn’t also leather', () => {
    expect(kpMaterials('eko koža', 'JACKET')).toEqual(['Veštačka koža']);
  });

  it('uses the footwear list for shoes and nothing for bags', () => {
    expect(kpMaterials('nubuk i guma', 'BOOTS')).toEqual(['Guma', 'Nubuk']);
    expect(kpMaterials('najlon', 'BACKPACK')).toEqual([]);
  });
});

describe('measurementUnit', () => {
  it('measures a bag’s volume in litres and everything else in cm', () => {
    expect(measurementUnit('volume')).toBe('l');
    expect(measurementUnit('chest')).toBe('cm');
  });
});

describe('MAX_PHOTOS', () => {
  it('matches what a KP ad takes', () => {
    expect(MAX_PHOTOS).toBe(15);
  });
});

describe('CATEGORIES', () => {
  it('only uses known measurements and features', () => {
    for (const info of Object.values(CATEGORIES)) {
      for (const key of info.measurements) expect(MEASUREMENT_KEYS).toContain(key);
      for (const key of info.features) expect(FEATURE_KEYS).toContain(key);
    }
  });

  it('suggests a KP category for every kind of thing', () => {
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
