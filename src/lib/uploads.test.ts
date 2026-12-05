import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from './db';
import { getStorage } from './storage';
import { isStagedKey, isStagedPair, readUploads, removeStaleUploads } from './uploads';

vi.mock('./db', () => ({
  db: {
    stagedUpload: { findMany: vi.fn(), deleteMany: vi.fn() },
    photo: { findMany: vi.fn() },
  },
}));
vi.mock('./storage', () => ({ getStorage: vi.fn(), readStart: vi.fn() }));

const storage = { remove: vi.fn(), list: vi.fn() };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getStorage).mockReturnValue(storage as never);
});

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

describe('readUploads', () => {
  it('takes only a list of staged pairs', () => {
    const pair = { full: `uploads/${id}-full.jpg`, thumb: `uploads/${id}-thumb.jpg` };
    expect(readUploads([pair])).toEqual([pair]);
    expect(readUploads([])).toEqual([]);
    expect(readUploads(pair)).toBeNull();
    expect(readUploads([pair, 'uploads/x'])).toBeNull();
  });
});

describe('removeStaleUploads', () => {
  it('deletes day-old unsaved files from the record, never a saved photo, and never lists Blob', async () => {
    const now = new Date('2026-12-05T12:00:00Z').getTime();
    const saved = `uploads/${id}-full.jpg`;
    const unsaved = `uploads/${id.replace('0f', 'bb')}-full.jpg`;
    vi.mocked(db.stagedUpload.findMany).mockResolvedValue([
      { pathname: saved },
      { pathname: unsaved },
    ] as never);
    vi.mocked(db.photo.findMany).mockResolvedValue([
      { pathname: saved, thumbPathname: saved.replace('full', 'thumb') },
    ] as never);

    await removeStaleUploads(now);
    expect(db.stagedUpload.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { createdAt: { lt: new Date('2026-12-04T12:00:00Z') } },
      }),
    );
    expect(storage.remove).toHaveBeenCalledWith([unsaved]);
    expect(db.stagedUpload.deleteMany).toHaveBeenCalledWith({
      where: { pathname: { in: [saved, unsaved] } },
    });
    expect(storage.list).not.toHaveBeenCalled();
  });

  it('does nothing when no upload is a day old', async () => {
    vi.mocked(db.stagedUpload.findMany).mockResolvedValue([]);
    await removeStaleUploads();
    expect(storage.remove).not.toHaveBeenCalled();
    expect(db.stagedUpload.deleteMany).not.toHaveBeenCalled();
  });
});
