import { describe, expect, it, vi } from 'vitest';
import { contentTypeOf, isUploadKey, PhotoError } from './photos';

// Only the pure helpers are tested here: no database or storage is needed.
vi.mock('./db', () => ({ db: {} }));
vi.mock('./storage', () => ({ getStorage: vi.fn(), readStart: vi.fn() }));

describe('isUploadKey', () => {
  const key = 'items/12/original/0f8b6c0e-3c7a-4a51-9d0e-2b1f4a7c9e11-full.jpg';

  it('accepts a random key in the item’s own folder', () => {
    expect(isUploadKey(12, key)).toBe(true);
    expect(isUploadKey(12, key.replace('.jpg', '.webp'))).toBe(true);
  });

  it('refuses keys of another item, another folder or another kind of file', () => {
    expect(isUploadKey(13, key)).toBe(false);
    expect(isUploadKey(1, key)).toBe(false); // "items/1" must not match "items/12"
    expect(isUploadKey(12, key.replace('original', 'final'))).toBe(false);
    expect(isUploadKey(12, key.replace('.jpg', '.svg'))).toBe(false);
    expect(isUploadKey(12, 'items/12/original/../../13/original/x-full.jpg')).toBe(false);
    expect(isUploadKey(12, 'items/12/original/short-full.jpg')).toBe(false);
  });
});

describe('contentTypeOf', () => {
  it('serves each stored file with its image type', () => {
    expect(contentTypeOf('items/1/original/a-full.jpg')).toBe('image/jpeg');
    expect(contentTypeOf('items/1/original/a-full.png')).toBe('image/png');
    expect(contentTypeOf('items/1/original/a-full.webp')).toBe('image/webp');
  });
});

describe('PhotoError', () => {
  it('carries a code and the matching HTTP status', () => {
    expect(new PhotoError('tooLarge')).toMatchObject({ code: 'tooLarge', status: 413 });
    expect(new PhotoError('notImage')).toMatchObject({ code: 'notImage', status: 415 });
  });
});
