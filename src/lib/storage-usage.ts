import { db } from './db';

// Vercel Blob's free plan locks the whole store for 30 days once a limit is passed, so new photos
// are refused a little before either limit. Bytes are counted from the Photo rows; the margin also
// covers the zips, at most one per account (src/lib/zips.ts).

export const BLOB_LIMITS = {
  bytes: 1_000_000_000,
  /** Uploads and folder lists ("advanced operations"). Deletes are free. */
  operationsPerMonth: 2_000,
};

/** Share of a limit at which new photos are refused. */
const STOP_AT = 0.95;

export type StorageUsage = { bytes: number; operations: number };

/** "2026-12": Vercel counts by UTC month. */
function monthOf(now: Date) {
  return now.toISOString().slice(0, 7);
}

/** Adds Blob operations to this month's count. A failed count never fails the upload itself. */
export async function countBlobOperations(count: number, now = new Date()) {
  const month = monthOf(now);
  try {
    await db.blobUsage.upsert({
      where: { month },
      create: { month, operations: count },
      update: { operations: { increment: count } },
    });
  } catch (error) {
    console.error('Blob usage count failed', error);
  }
}

/** Bytes stored and Blob operations this month, without the demo's samples. */
export async function storageUsage(now = new Date()): Promise<StorageUsage> {
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const ownPhotos = { item: { user: { role: { not: 'demo' } } } };
  const [full, thumbs, thisMonth, counted] = await Promise.all([
    // A freed photo keeps only its thumbnail.
    db.photo.aggregate({ where: { ...ownPhotos, freedAt: null }, _sum: { size: true } }),
    db.photo.aggregate({ where: ownPhotos, _sum: { thumbSize: true } }),
    db.photo.count({ where: { ...ownPhotos, createdAt: { gte: monthStart } } }),
    db.blobUsage.findUnique({ where: { month: monthOf(now) } }),
  ]);
  return {
    bytes: (full._sum.size ?? 0) + (thumbs._sum.thumbSize ?? 0),
    // Each photo saved this month took two uploads: a floor for the month the count started in.
    operations: Math.max(counted?.operations ?? 0, thisMonth * 2),
  };
}

/** Why new photos are refused, or null when there is room. */
export function storageBlock({ bytes, operations }: StorageUsage) {
  if (bytes >= BLOB_LIMITS.bytes * STOP_AT) return 'storageFull' as const;
  if (operations >= BLOB_LIMITS.operationsPerMonth * STOP_AT) return 'monthFull' as const;
  return null;
}
