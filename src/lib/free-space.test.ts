import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from './db';
import { DEMO_PREFIX } from './demo';
import { freeSpace, freeSpaceSummary } from './free-space';
import { getStorage } from './storage';

vi.mock('./db', () => ({
  db: { photo: { findMany: vi.fn(), updateMany: vi.fn() }, item: { count: vi.fn() } },
}));
vi.mock('./storage', () => ({ getStorage: vi.fn() }));

const findMany = vi.mocked(db.photo.findMany);
const storage = { remove: vi.fn(), removeFolder: vi.fn() };
const FREEABLE = {
  item: { userId: 'owner', status: 'SOLD' },
  backedUpAt: { not: null },
  freedAt: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getStorage).mockReturnValue(storage as never);
});

describe('freeSpaceSummary', () => {
  it('counts the items, the bytes, and the sold items still waiting for a backup', async () => {
    findMany.mockResolvedValue([
      { itemId: 1, size: 900_000 },
      { itemId: 1, size: 800_000 },
      { itemId: 2, size: 1_000_000 },
    ] as never);
    vi.mocked(db.item.count).mockResolvedValue(3);
    expect(await freeSpaceSummary('owner')).toEqual({ items: 2, bytes: 2_700_000, notBackedUp: 3 });
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ where: FREEABLE }));
  });
});

describe('freeSpace', () => {
  it('only touches backed-up photos of the user’s own sold items', async () => {
    findMany.mockResolvedValue([]);
    expect(await freeSpace('owner')).toBe(0);
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ where: FREEABLE }));
    expect(storage.remove).not.toHaveBeenCalled();
    expect(db.photo.updateMany).not.toHaveBeenCalled();
  });

  it('deletes the full-size files and the zip, keeps the shared demo samples, and marks the photos', async () => {
    findMany.mockResolvedValue([
      { id: 'a', itemId: 1, pathname: 'items/1/a.jpg' },
      { id: 'b', itemId: 1, pathname: 'items/1/b.jpg' },
      { id: 'c', itemId: 2, pathname: `${DEMO_PREFIX}c.jpg` },
    ] as never);
    const now = new Date('2026-12-05T10:00:00Z');

    expect(await freeSpace('owner', now)).toBe(3);
    expect(storage.remove).toHaveBeenCalledWith(['items/1/a.jpg', 'items/1/b.jpg']);
    expect(storage.removeFolder).toHaveBeenCalledWith('zips/owner/');
    expect(db.photo.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ['a', 'b', 'c'] } },
      data: { freedAt: now },
    });
  });
});
