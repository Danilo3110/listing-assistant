import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from './db';
import { storageBlock, storageUsage } from './storage-usage';

vi.mock('./db', () => ({ db: { photo: { aggregate: vi.fn(), count: vi.fn() } } }));

const aggregate = vi.mocked(db.photo.aggregate);
const count = vi.mocked(db.photo.count);

beforeEach(() => vi.clearAllMocks());

describe('storageBlock', () => {
  it('stops new photos a little before either free-plan limit', () => {
    expect(storageBlock({ bytes: 940_000_000, uploads: 1_880 })).toBeNull();
    expect(storageBlock({ bytes: 950_000_000, uploads: 0 })).toBe('storageFull');
    expect(storageBlock({ bytes: 0, uploads: 1_900 })).toBe('monthFull');
  });
});

describe('storageUsage', () => {
  it('adds photos and thumbnails, and counts two uploads per photo this UTC month', async () => {
    aggregate
      .mockResolvedValueOnce({ _sum: { size: 3_000_000 } } as never)
      .mockResolvedValueOnce({ _sum: { thumbSize: 200_000 } } as never);
    count.mockResolvedValue(7);
    // Already January in Belgrade, still December for Vercel.
    expect(await storageUsage(new Date('2026-12-31T23:30:00Z'))).toEqual({
      bytes: 3_200_000,
      uploads: 14,
    });
    expect(count).toHaveBeenCalledWith({
      where: expect.objectContaining({ createdAt: { gte: new Date('2026-12-01T00:00:00Z') } }),
    });
    // Freed photos count only with their thumbnail.
    expect(aggregate).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ freedAt: null }) }),
    );
  });

  it('leaves out the demo account’s samples and reads an empty store as zero', async () => {
    aggregate.mockResolvedValue({ _sum: { size: null, thumbSize: null } } as never);
    count.mockResolvedValue(0);
    expect(await storageUsage()).toEqual({ bytes: 0, uploads: 0 });
    expect(aggregate).toHaveBeenCalledWith(
      expect.objectContaining({ where: { item: { user: { role: { not: 'demo' } } } } }),
    );
  });
});
