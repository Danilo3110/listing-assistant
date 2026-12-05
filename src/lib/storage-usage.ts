import { db } from './db';

// Vercel Blob's free plan locks the whole store once a limit is passed, so new photos are refused
// a little before either limit, counted from the Photo rows. The margin also covers the zips,
// at most one per account (src/app/api/items/[id]/zip).

export const BLOB_LIMITS = {
  bytes: 1_000_000_000,
  /** Each saved photo is two uploads: the photo and its thumbnail. */
  uploadsPerMonth: 2_000,
};

/** Share of a limit at which new photos are refused. */
const STOP_AT = 0.95;

export type StorageUsage = { bytes: number; uploads: number };

/** Bytes stored and uploads made this month (UTC, as Vercel counts), without the demo's samples. */
export async function storageUsage(now = new Date()): Promise<StorageUsage> {
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const ownPhotos = { item: { user: { role: { not: 'demo' } } } };
  const [full, thumbs, thisMonth] = await Promise.all([
    // A freed photo keeps only its thumbnail.
    db.photo.aggregate({ where: { ...ownPhotos, freedAt: null }, _sum: { size: true } }),
    db.photo.aggregate({ where: ownPhotos, _sum: { thumbSize: true } }),
    db.photo.count({ where: { ...ownPhotos, createdAt: { gte: monthStart } } }),
  ]);
  return {
    bytes: (full._sum.size ?? 0) + (thumbs._sum.thumbSize ?? 0),
    uploads: thisMonth * 2,
  };
}

/** Why new photos are refused, or null when there is room. */
export function storageBlock({ bytes, uploads }: StorageUsage) {
  if (bytes >= BLOB_LIMITS.bytes * STOP_AT) return 'storageFull' as const;
  if (uploads >= BLOB_LIMITS.uploadsPerMonth * STOP_AT) return 'monthFull' as const;
  return null;
}
