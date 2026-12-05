import { describe, expect, it, vi } from 'vitest';
import { contentTypeOf, isPhotoErrorCode, PhotoError, removePhotos } from './photos';
import { getStorage } from './storage';

// No real database or storage: removePhotos is checked against mocks.
vi.mock('./db', () => ({ db: { photo: { deleteMany: vi.fn() } } }));
vi.mock('./storage', () => ({ getStorage: vi.fn() }));

describe('removePhotos', () => {
  it('deletes the files, but never the demo account’s shared sample photos', async () => {
    const remove = vi.fn();
    vi.mocked(getStorage).mockReturnValue({ remove } as never);
    await removePhotos([
      { id: 'a', pathname: 'uploads/a-full.jpg', thumbPathname: 'uploads/a-thumb.jpg' },
      { id: 'b', pathname: 'demo/jacket-1-full.jpg', thumbPathname: 'demo/jacket-1-thumb.jpg' },
    ]);
    expect(remove).toHaveBeenCalledWith(['uploads/a-full.jpg', 'uploads/a-thumb.jpg']);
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
    expect(new PhotoError('demo')).toMatchObject({ code: 'demo', status: 403 });
  });

  it('recognises its own codes, so the form can show them', () => {
    expect(isPhotoErrorCode('tooMany')).toBe(true);
    expect(isPhotoErrorCode('toString')).toBe(false);
  });
});
