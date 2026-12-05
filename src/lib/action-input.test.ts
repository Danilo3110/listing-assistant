import { describe, expect, it } from 'vitest';
import { isId, isKey, textField } from './action-input';

describe('isId', () => {
  it('takes positive whole numbers only', () => {
    expect(isId(12)).toBe(true);
    for (const value of [0, -1, 1.5, '12', null, Number.NaN, 2 ** 60]) {
      expect(isId(value)).toBe(false);
    }
  });
});

describe('isKey', () => {
  it('takes a short non-empty string', () => {
    expect(isKey('abc')).toBe(true);
    expect(isKey('')).toBe(false);
    expect(isKey('x'.repeat(201))).toBe(false);
    expect(isKey(5)).toBe(false);
  });
});

describe('textField', () => {
  it('reads a string field and treats anything else as empty', () => {
    expect(textField({ title: 'Jakna' }, 'title')).toBe('Jakna');
    expect(textField({ title: 5 }, 'title')).toBe('');
    expect(textField(null, 'title')).toBe('');
    expect(textField('title', 'title')).toBe('');
  });
});
