import { describe, expect, it } from 'vitest';
import { isLocale, isTheme, localeFromHeader } from './config';

describe('localeFromHeader', () => {
  it('picks the language the browser prefers', () => {
    expect(localeFromHeader('en-US,en;q=0.9')).toBe('en');
    expect(localeFromHeader('sr-Latn-RS,sr;q=0.9,en;q=0.8')).toBe('sr');
  });

  it('follows the quality values, not the order', () => {
    expect(localeFromHeader('de;q=0.5,en;q=0.7,sr;q=0.9')).toBe('sr');
    expect(localeFromHeader('sr;q=0.3,en')).toBe('en');
  });

  it('shows the Serbian interface to speakers of the neighbouring languages', () => {
    expect(localeFromHeader('hr-HR,hr;q=0.9')).toBe('sr');
    expect(localeFromHeader('bs')).toBe('sr');
  });

  it('falls back to Serbian for other languages and a missing header', () => {
    expect(localeFromHeader('de-DE,fr;q=0.8')).toBe('sr');
    expect(localeFromHeader(null)).toBe('sr');
    expect(localeFromHeader('')).toBe('sr');
  });
});

describe('isLocale and isTheme', () => {
  it('accept only the supported values', () => {
    expect(isLocale('en')).toBe(true);
    expect(isLocale('de')).toBe(false);
    expect(isLocale(undefined)).toBe(false);
    expect(isTheme('dark')).toBe(true);
    expect(isTheme('sepia')).toBe(false);
  });
});
