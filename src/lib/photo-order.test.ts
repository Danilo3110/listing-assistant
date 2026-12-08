import { describe, expect, it, vi } from 'vitest';
import { orderFinals, orderOriginals, readPhotoEntries } from './photo-order';

vi.mock('./db', () => ({ db: {} }));
vi.mock('./storage', () => ({ getStorage: vi.fn(), readStart: vi.fn() }));

const upload = (id: string) => ({
  full: `uploads/${id.repeat(32)}-full.jpg`,
  thumb: `uploads/${id.repeat(32)}-thumb.jpg`,
});

describe('readPhotoEntries', () => {
  it('takes ids and staged uploads in any order', () => {
    const entries = ['p1', upload('a'), 'p2'];
    expect(readPhotoEntries(entries)).toBe(entries);
  });

  it('refuses anything else', () => {
    for (const value of ['p1', [7], ['p1', { full: 'items/1/x.jpg', thumb: 'items/1/y.jpg' }]]) {
      expect(readPhotoEntries(value)).toBeNull();
    }
    expect(readPhotoEntries(Array.from({ length: 101 }, () => 'p1'))).toBeNull();
  });
});

describe('orderOriginals', () => {
  const originals = [
    { id: 'p1', pathname: 'items/1/original/p1-full.jpg' },
    { id: 'p2', pathname: upload('b').full },
  ];

  it('keeps the form’s order, new uploads in their places', () => {
    expect(orderOriginals(['p2', upload('a'), 'p1'], originals)).toEqual(['p2', upload('a'), 'p1']);
  });

  it('reads an upload a retried save already registered as that photo', () => {
    expect(orderOriginals([upload('b'), 'p1'], originals)).toEqual(['p2', 'p1']);
  });

  it('drops ids of other photos and anything sent twice', () => {
    expect(orderOriginals(['p1', 'x9', 'p1', upload('a'), upload('a')], originals)).toEqual([
      'p1',
      upload('a'),
    ]);
  });
});

describe('orderFinals', () => {
  it('puts the owner’s order first and keeps photos added since after it', () => {
    expect(orderFinals(['f1', 'f2', 'f3', 'f4'], ['f3', 'f1'])).toEqual(['f3', 'f1', 'f2', 'f4']);
  });

  it('ignores photos that are gone and repeats', () => {
    expect(orderFinals(['f1', 'f2'], ['f9', 'f2', 'f2'])).toEqual(['f2', 'f1']);
  });
});
