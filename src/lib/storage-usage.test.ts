import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from './db';
import { countBlobOperations, storageBlock, storageUsage } from './storage-usage';

vi.mock('./db', () => ({
  db: {
    photo: { aggregate: vi.fn(), count: vi.fn() },
    blobUsage: { findUnique: vi.fn(), upsert: vi.fn() },
  },
}));

const aggregate = vi.mocked(db.photo.aggregate);
const count = vi.mocked(db.photo.count);
const findUsage = vi.mocked(db.blobUsage.findUnique);

beforeEach(() => vi.clearAllMocks());

describe('storageBlock', () => {
  it('stops new photos a little before either free-plan limit', () => {
    expect(storageBlock({ bytes: 940_000_000, operations: 1_880 })).toBeNull();
    expect(storageBlock({ bytes: 950_000_000, operations: 0 })).toBe('storageFull');
    expect(storageBlock({ bytes: 0, operations: 1_900 })).toBe('monthFull');
  });
});

describe('countBlobOperations', () => {
  it('adds to the UTC month’s count, and a failed count doesn’t fail the upload', async () => {
    // Already January in Belgrade, still December for Vercel.
    await countBlobOperations(2, new Date('2026-12-31T23:30:00Z'));
    expect(db.blobUsage.upsert).toHaveBeenCalledWith({
      where: { month: '2026-12' },
      create: { month: '2026-12', operations: 2 },
      update: { operations: { increment: 2 } },
    });

    vi.mocked(db.blobUsage.upsert).mockRejectedValueOnce(new Error('offline'));
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(countBlobOperations(1)).resolves.toBeUndefined();
    log.mockRestore();
  });
});

describe('storageUsage', () => {
  it('adds photos and thumbnails, and takes the counted operations of this UTC month', async () => {
    aggregate
      .mockResolvedValueOnce({ _sum: { size: 3_000_000 } } as never)
      .mockResolvedValueOnce({ _sum: { thumbSize: 200_000 } } as never);
    count.mockResolvedValue(7);
    findUsage.mockResolvedValue({ month: '2026-12', operations: 40 } as never);
    expect(await storageUsage(new Date('2026-12-31T23:30:00Z'))).toEqual({
      bytes: 3_200_000,
      operations: 40,
    });
    expect(findUsage).toHaveBeenCalledWith({ where: { month: '2026-12' } });
    expect(count).toHaveBeenCalledWith({
      where: expect.objectContaining({ createdAt: { gte: new Date('2026-12-01T00:00:00Z') } }),
    });
    // Freed photos count only with their thumbnail.
    expect(aggregate).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ freedAt: null }) }),
    );
  });

  it('never shows fewer operations than this month’s photos took', async () => {
    aggregate.mockResolvedValue({ _sum: { size: null, thumbSize: null } } as never);
    count.mockResolvedValue(30);
    findUsage.mockResolvedValue(null);
    expect(await storageUsage()).toEqual({ bytes: 0, operations: 60 });
  });

  it('leaves out the demo account’s samples and reads an empty store as zero', async () => {
    aggregate.mockResolvedValue({ _sum: { size: null, thumbSize: null } } as never);
    count.mockResolvedValue(0);
    findUsage.mockResolvedValue(null);
    expect(await storageUsage()).toEqual({ bytes: 0, operations: 0 });
    expect(aggregate).toHaveBeenCalledWith(
      expect.objectContaining({ where: { item: { user: { role: { not: 'demo' } } } } }),
    );
  });
});
