'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { MAX_PHOTOS } from './catalog';
import { DEMO_NEW_ITEMS } from './demo';
import { DEMO_SAMPLE_COUNT } from './demo-reset';
import { db } from './db';
import { statusAfterEdit, validateItem, type ItemErrors } from './item';
import { validateListing, type ListingErrors, type ListingFormValues } from './listing';
import { PhotoError, removePhotos, type PhotoErrorCode } from './photos';
import { requireUser } from './session';
import { getStorage } from './storage';
import { inspectUploads, removeStaleUploads, type StagedPhoto } from './uploads';

// Server Actions are public POST endpoints: each one checks the session and item ownership.

export type SaveItemResult =
  | { ok: true; id: number }
  | { ok: false; errors: ItemErrors }
  | { ok: false; photoError: PhotoErrorCode }
  | { ok: false; error: 'demoFull' };

async function checkUploads(uploads: unknown, room: number) {
  if (!Array.isArray(uploads)) return { photos: null, error: 'badKey' as const };
  if (uploads.length > room) return { photos: null, error: 'tooMany' as const };
  try {
    return { photos: await inspectUploads(uploads), error: null };
  } catch (error) {
    if (error instanceof PhotoError) return { photos: null, error: error.code };
    throw error;
  }
}

/** Clears stale unsaved uploads after the response, so saving stays fast. */
function cleanUpLater() {
  after(() => removeStaleUploads().catch((error) => console.error('Upload cleanup failed', error)));
}

async function ownedItem(id: number) {
  const user = await requireUser();
  const item = await db.item.findFirst({
    where: { id, userId: user.id },
    select: {
      id: true,
      status: true,
      listingOutdated: true,
      listing: { select: { itemId: true } },
    },
  });
  if (!item) throw new Error('Item not found');
  return item;
}

/** Creates an item and registers its staged uploads, in order. */
export async function createItem(
  values: unknown,
  uploads: StagedPhoto[] = [],
): Promise<SaveItemResult> {
  const user = await requireUser();
  const { data, errors } = validateItem(values);
  if (!data) return { ok: false, errors };
  if (user.role === 'demo') {
    if (uploads.length > 0) return { ok: false, photoError: 'demo' };
    const count = await db.item.count({ where: { userId: user.id } });
    if (count >= DEMO_SAMPLE_COUNT + DEMO_NEW_ITEMS) return { ok: false, error: 'demoFull' };
  }
  const { photos, error } = await checkUploads(uploads, MAX_PHOTOS);
  if (!photos) return { ok: false, photoError: error };

  const item = await db.item.create({
    data: {
      ...data,
      userId: user.id,
      photos: {
        create: photos.map((photo, index) => ({ ...photo, kind: 'ORIGINAL', position: index + 1 })),
      },
    },
    select: { id: true },
  });
  if (photos.length > 0) cleanUpLater();
  revalidatePath('/items');
  return { ok: true, id: item.id };
}

/**
 * Saves fields and photos: kept photos in `keptPhotoIds` order, then new uploads. Original photos
 * missing from `keptPhotoIds` are deleted.
 */
export async function updateItem(
  id: number,
  values: unknown,
  keptPhotoIds: string[],
  uploads: StagedPhoto[] = [],
): Promise<SaveItemResult> {
  const item = await ownedItem(id);
  const { data, errors } = validateItem(values);
  if (!data) return { ok: false, errors };
  if ((await requireUser()).role === 'demo' && uploads.length > 0) {
    return { ok: false, photoError: 'demo' };
  }

  const { photos: originals, ...current } = await db.item.findUniqueOrThrow({
    where: { id },
    select: {
      name: true,
      brand: true,
      model: true,
      category: true,
      size: true,
      fit: true,
      condition: true,
      color: true,
      material: true,
      measurements: true,
      customMeasurements: true,
      features: true,
      defects: true,
      notes: true,
      productLink: true,
      purchase: true,
      originalPrice: true,
      photos: {
        where: { kind: 'ORIGINAL' },
        select: { id: true, pathname: true, thumbPathname: true },
      },
    },
  });
  // A retried save can resend uploads the first attempt already saved: those count as kept.
  const saved = new Map(originals.map((photo) => [photo.pathname, photo.id]));
  const keptIds = [...keptPhotoIds, ...uploads.flatMap((upload) => saved.get(upload.full) ?? [])];
  const fresh = uploads.filter((upload) => !saved.has(upload.full));
  const removed = originals.filter((photo) => !keptIds.includes(photo.id));
  const kept = keptIds.filter((photoId) => originals.some((photo) => photo.id === photoId));
  const { photos: added, error } = await checkUploads(fresh, MAX_PHOTOS - kept.length);
  if (!added) return { ok: false, photoError: error };

  // A save without real changes keeps the listing current.
  const changed = removed.length > 0 || added.length > 0 || !sameData(current, data);

  await removePhotos(removed);
  await db.$transaction([
    ...kept.map((photoId, index) =>
      db.photo.update({ where: { id: photoId }, data: { position: index + 1 } }),
    ),
    ...added.map((photo, index) =>
      db.photo.create({
        data: { ...photo, itemId: id, kind: 'ORIGINAL', position: kept.length + index + 1 },
      }),
    ),
    db.item.update({
      where: { id },
      data: { ...data, ...(changed ? statusAfterEdit(item) : {}) },
    }),
  ]);
  if (added.length > 0) cleanUpLater();

  revalidatePath('/items', 'layout');
  return { ok: true, id };
}

/** Fields that don't affect the listing text: price guidance and KP form checkboxes. */
const NOT_IN_TEXT = new Set(['priceEstimate', 'minPrice', 'priceFixed', 'exchange']);

/** JSON with sorted keys: jsonb hands objects back in its own key order. */
function stableJson(value: unknown) {
  return JSON.stringify(value, (_key, part: unknown) =>
    part && typeof part === 'object' && !Array.isArray(part)
      ? Object.fromEntries(Object.entries(part).sort(([a], [b]) => (a < b ? -1 : 1)))
      : part,
  );
}

function sameData(saved: Record<string, unknown>, next: Record<string, unknown>) {
  return Object.keys(next)
    .filter((key) => !NOT_IN_TEXT.has(key))
    .every((key) => stableJson(saved[key]) === stableJson(next[key]));
}

export async function deleteItem(id: number) {
  await ownedItem(id);
  // Originals stay under uploads/, so they go by key; listing photos and zips by folder.
  const photos = await db.photo.findMany({
    where: { itemId: id },
    select: { id: true, pathname: true, thumbPathname: true },
  });
  await removePhotos(photos);
  await getStorage().removeFolder(`items/${id}/`);
  await db.item.delete({ where: { id } });
  revalidatePath('/items', 'layout');
  redirect('/items');
}

export type SaveListingResult = { ok: true } | { ok: false; errors: ListingErrors };

/** Saves the owner's listing text as ownerEdited, so reprocessing keeps their wording. */
export async function saveListing(
  id: number,
  values: ListingFormValues,
): Promise<SaveListingResult> {
  const item = await ownedItem(id);
  const { data, errors } = validateListing(values);
  if (!data) return { ok: false, errors };

  await db.$transaction([
    db.listing.upsert({
      where: { itemId: id },
      create: { itemId: id, ...data, ownerEdited: true },
      update: { ...data, ownerEdited: true },
    }),
    db.item.update({
      where: { id },
      data: { status: item.status === 'WAITING' ? 'READY' : item.status, listingOutdated: false },
    }),
  ]);
  revalidatePath('/items', 'layout');
  return { ok: true };
}
