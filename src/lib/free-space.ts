import type { Prisma } from '@/generated/prisma/client';
import { db } from './db';
import { DEMO_PREFIX } from './demo';
import { getStorage } from './storage';

// Deletes full-size photos of sold items, but only those already backed up locally
// (`npm run agent -- backup`). Thumbnails stay, so the items still show everywhere.

function freeable(userId: string) {
  return {
    item: { userId, status: 'SOLD' },
    backedUpAt: { not: null },
    freedAt: null,
  } satisfies Prisma.PhotoWhereInput;
}

/** What "free space" would delete for this user, and how many sold items aren't backed up yet. */
export async function freeSpaceSummary(userId: string) {
  const [photos, notBackedUp] = await Promise.all([
    db.photo.findMany({ where: freeable(userId), select: { itemId: true, size: true } }),
    db.item.count({
      where: { userId, status: 'SOLD', photos: { some: { backedUpAt: null, freedAt: null } } },
    }),
  ]);
  return {
    items: new Set(photos.map((photo) => photo.itemId)).size,
    bytes: photos.reduce((sum, photo) => sum + photo.size, 0),
    notBackedUp,
  };
}

/** Deletes the full-size files counted by freeSpaceSummary and marks their photos as freed. */
export async function freeSpace(userId: string, now = new Date()) {
  const photos = await db.photo.findMany({
    where: freeable(userId),
    select: { id: true, pathname: true },
  });
  if (photos.length === 0) return 0;

  const storage = getStorage();
  await storage.remove(
    photos.map((photo) => photo.pathname).filter((pathname) => !pathname.startsWith(DEMO_PREFIX)),
  );
  // A zip holds the same full-size photos.
  await storage.removeFolder(`zips/${userId}/`);
  await db.photo.updateMany({
    where: { id: { in: photos.map((photo) => photo.id) } },
    data: { freedAt: now },
  });
  return photos.length;
}
