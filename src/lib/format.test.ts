import { describe, expect, it } from 'vitest';
import { slugify } from './format';

describe('slugify', () => {
  it('turns a name into a folder name', () => {
    expect(slugify('Zimska jakna Columbia, L')).toBe('zimska-jakna-columbia-l');
  });

  it('writes Serbian letters the way people type them without diacritics', () => {
    expect(slugify('Džemper đak, šal i čizme')).toBe('dzemper-djak-sal-i-cizme');
    expect(slugify('Café Crème')).toBe('cafe-creme');
  });

  it('keeps names short and falls back when nothing is left', () => {
    const slug = slugify('jakna '.repeat(20));
    expect(slug.length).toBeLessThanOrEqual(50);
    expect(slug.endsWith('-')).toBe(false);
    expect(slugify('')).toBe('stvar');
    expect(slugify('!!!', 'item')).toBe('item');
  });
});
