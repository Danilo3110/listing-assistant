import { isValidElement } from 'react';
import { describe, expect, it } from 'vitest';
import { en } from './messages/en';
import { sr } from './messages/sr';
import { createTranslator } from './translator';

const srT = createTranslator('sr', sr);
const enT = createTranslator('en', en);

describe('createTranslator', () => {
  it('fills in values and leaves unknown placeholders alone', () => {
    expect(srT.format('Slika {number} od {total}', { number: 2 })).toBe('Slika 2 od {total}');
  });

  it('uses the three Serbian word forms and the two English ones', () => {
    const counts = [1, 2, 5, 11, 21, 22, 25];
    expect(counts.map((count) => srT.plural(sr.items.count, count))).toEqual([
      '1 stvar',
      '2 stvari',
      '5 stvari',
      '11 stvari',
      '21 stvar',
      '22 stvari',
      '25 stvari',
    ]);
    expect(srT.plural(sr.items.photos, 3)).toBe('3 slike');
    expect(srT.plural(sr.items.photos, 5)).toBe('5 slika');
    expect(enT.plural(en.items.count, 1)).toBe('1 item');
    expect(enT.plural(en.items.count, 2)).toBe('2 items');
  });

  it('writes prices and measurements the way each language does', () => {
    expect(srT.price(12500)).toBe('12.500 din');
    expect(enT.price(12500)).toBe('12,500 RSD');
    expect(srT.cm(60.5)).toBe('60,5');
    expect(enT.cm(60.5)).toBe('60.5');
  });

  it('shows dates and times on the Belgrade clock', () => {
    // Half past eleven at night in UTC is already the next day in Belgrade.
    const moment = new Date('2026-12-05T23:30:00Z');
    expect(srT.date(moment)).toBe('6. decembar 2026.');
    expect(srT.dateTime(moment)).toBe('6. dec 2026. u 00:30');
    expect(enT.date(moment, { withWeekday: true })).toBe('Sunday, 6 December 2026');
    expect(enT.dateTime(moment, { long: true })).toBe('Sunday, 6 December 2026, 00:30');
  });

  it('writes storage sizes in MB, and in GB from a billion bytes', () => {
    expect(srT.bytes(734_500_000)).toBe('735 MB');
    expect(srT.bytes(1_250_000_000)).toBe('1,3 GB');
    expect(enT.bytes(1_250_000_000)).toBe('1.3 GB');
  });

  it('puts elements into a sentence', () => {
    const parts = srT.rich('Napiši {command} u chatu', { command: 'obradi' });
    expect(parts).toHaveLength(3);
    expect(parts.every(isValidElement)).toBe(true);
  });

  it('keeps working when its helpers are taken out of it', () => {
    const { plural, price } = enT;
    expect(plural(en.items.count, 3)).toBe('3 items');
    expect(price(900)).toBe('900 RSD');
  });
});
