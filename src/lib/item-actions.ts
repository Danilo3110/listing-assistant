'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { MAX_PHOTOS } from './catalog';
import { db } from './db';
import { statusAfterEdit, validateItem, type ItemErrors } from './item';
import { validateListing, type ListingErrors, type ListingFormValues } from './listing';
import { PhotoError, removePhotos, type PhotoErrorCode } from './photos';
import { requireUser } from './session';
import { getStorage } from './storage';
import { inspectUploads, removeStaleUploads, type StagedPhoto } from './uploads';

// Server Actions can be called directly with a POST request, so every one of them checks the
// session and that the item belongs to the signed-in user.

export type SaveItemResult =
  | { ok: true; id: number }
  | { ok: false; errors: ItemErrors }
  | { ok: false; photoError: PhotoErrorCode };

/** Checks the uploaded photos, or returns why one of them can't be used. */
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

/** Old uploads that were never saved are cleared after the response, so saving stays quick. */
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

/** Saves a new item with the photos uploaded while the form was filled in, in that order. */
export async function createItem(
  values: unknown,
  uploads: StagedPhoto[] = [],
): Promise<SaveItemResult> {
  const user = await requireUser();
  const { data, errors } = validateItem(values);
  if (!data) return { ok: false, errors };
  if (user.role === 'demo' && uploads.length > 0) return { ok: false, photoError: 'demo' };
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
  cleanUpLater();
  revalidatePath('/items');
  return { ok: true, id: item.id };
}

/**
 * Saves the fields and the photos: the ones the owner kept, in the order they are shown, then the
 * new uploads. Photos left out of `keptPhotoIds` are deleted.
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
  const removed = originals.filter((photo) => !keptPhotoIds.includes(photo.id));
  const kept = keptPhotoIds.filter((photoId) => originals.some((photo) => photo.id === photoId));
  const { photos: added, error } = await checkUploads(uploads, MAX_PHOTOS - kept.length);
  if (!added) return { ok: false, photoError: error };

  // Saving without real changes keeps a finished listing as it is.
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

/**
 * Fields that don't change the listing's text: the estimate and the lowest price only guide the
 * pricing, and "fixed price" and "exchange" are ticked in KP's form, not written in the text.
 */
const NOT_IN_TEXT = new Set(['priceEstimate', 'minPrice', 'priceFixed', 'exchange']);

function sameData(saved: Record<string, unknown>, next: Record<string, unknown>) {
  return Object.keys(next)
    .filter((key) => !NOT_IN_TEXT.has(key))
    .every((key) => JSON.stringify(saved[key]) === JSON.stringify(next[key]));
}

export async function deleteItem(id: number) {
  await ownedItem(id);
  // The owner's photos stay where they were uploaded. Listing photos and zips are in the item's
  // folder.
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

/**
 * The owner writes the listing, or edits the one written for them. Their wording is marked, so
 * processing the item again builds on it instead of replacing it.
 */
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
