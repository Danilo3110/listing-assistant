import { describe, expect, it, vi } from 'vitest';
import { isStagedKey, isStagedPair } from './uploads';

// Only the key checks are tested here: no database or storage is needed.
vi.mock('./db', () => ({ db: {} }));
vi.mock('./storage', () => ({ getStorage: vi.fn(), readStart: vi.fn() }));

const id = '0f8b6c0e3c7a4a519d0e2b1f4a7c9e11';

describe('isStagedKey', () => {
  it('accepts a random key under uploads/ for the right part', () => {
    expect(isStagedKey(`uploads/${id}-full.jpg`, 'full')).toBe(true);
    expect(isStagedKey(`uploads/${id}-thumb.webp`, 'thumb')).toBe(true);
    expect(isStagedKey(`uploads/${id}-full.jpg`, 'thumb')).toBe(false);
  });

  it('refuses other folders, short names and other kinds of files', () => {
    expect(isStagedKey(`items/1/original/${id}-full.jpg`, 'full')).toBe(false);
    expect(isStagedKey('uploads/short-full.jpg', 'full')).toBe(false);
    expect(isStagedKey(`uploads/${id}-full.svg`, 'full')).toBe(false);
    expect(isStagedKey(`uploads/../items/${id}-full.jpg`, 'full')).toBe(false);
  });
});

describe('isStagedPair', () => {
  it('needs a photo and the thumbnail of the same upload', () => {
    const pair = { full: `uploads/${id}-full.jpg`, thumb: `uploads/${id}-thumb.jpg` };
    expect(isStagedPair(pair)).toBe(true);
    const other = id.replace('0f', 'aa');
    expect(isStagedPair({ ...pair, thumb: `uploads/${other}-thumb.jpg` })).toBe(false);
    expect(isStagedPair({ full: pair.thumb, thumb: pair.full })).toBe(false);
    expect(isStagedPair('uploads/x')).toBe(false);
  });
});
