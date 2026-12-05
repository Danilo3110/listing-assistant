'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { db } from './db';
import { statusAfterEdit, validateItem, type ItemErrors } from './item';
import { isStatus } from './items';
import { validateListing, type ListingErrors, type ListingFormValues } from './listing';
import { removePhotos } from './photos';
import { requireUser } from './session';
import { getStorage } from './storage';

// Server Actions can be called directly with a POST request, so every one of them checks the
// session and that the item belongs to the signed-in user.

export type SaveItemResult = { ok: true; id: number } | { ok: false; errors: ItemErrors };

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

export async function createItem(values: unknown): Promise<SaveItemResult> {
  const user = await requireUser();
  const { data, errors } = validateItem(values);
  if (!data) return { ok: false, errors };

  const item = await db.item.create({ data: { ...data, userId: user.id }, select: { id: true } });
  revalidatePath('/items');
  return { ok: true, id: item.id };
}

/**
 * Saves the fields and the photos the owner kept, in the order they are shown. Photos left out of
 * `keptPhotoIds` are deleted. `newPhotoCount` photos are uploaded right after this call.
 */
export async function updateItem(
  id: number,
  values: unknown,
  keptPhotoIds: string[],
  newPhotoCount: number,
): Promise<SaveItemResult> {
  const item = await ownedItem(id);
  const { data, errors } = validateItem(values);
  if (!data) return { ok: false, errors };

  const { photos: originals, ...current } = await db.item.findUniqueOrThrow({
    where: { id },
    select: {
      name: true,
      brand: true,
      category: true,
      size: true,
      condition: true,
      measurements: true,
      customMeasurements: true,
      features: true,
      defects: true,
      notes: true,
      originalPrice: true,
      photos: {
        where: { kind: 'ORIGINAL' },
        select: { id: true, pathname: true, thumbPathname: true },
      },
    },
  });
  const removed = originals.filter((photo) => !keptPhotoIds.includes(photo.id));
  const kept = keptPhotoIds.filter((photoId) => originals.some((photo) => photo.id === photoId));

  // Saving without real changes keeps a finished listing as it is.
  const changed = removed.length > 0 || newPhotoCount > 0 || !sameData(current, data);

  await removePhotos(removed);
  await db.$transaction([
    ...kept.map((photoId, index) =>
      db.photo.update({ where: { id: photoId }, data: { position: index + 1 } }),
    ),
    db.item.update({
      where: { id },
      data: { ...data, ...(changed ? statusAfterEdit(item) : {}) },
    }),
  ]);

  revalidatePath('/items', 'layout');
  return { ok: true, id };
}

/** The estimate and the lowest price only guide the pricing, so they alone don't count. */
const PRICING_ONLY = new Set(['priceEstimate', 'minPrice']);

function sameData(saved: Record<string, unknown>, next: Record<string, unknown>) {
  return Object.keys(next)
    .filter((key) => !PRICING_ONLY.has(key))
    .every((key) => JSON.stringify(saved[key]) === JSON.stringify(next[key]));
}

export async function deleteItem(id: number) {
  await ownedItem(id);
  // Photos, thumbnails and saved zips all live under the item's folder.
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

export type StatusErrorCode = 'unknown' | 'notWritten' | 'price';
export type StatusFormState = { error: StatusErrorCode | null };

/** Posted on the classifieds site, sold (with the final price), or a step back. */
export async function changeStatus(
  id: number,
  _previous: StatusFormState,
  formData: FormData,
): Promise<StatusFormState> {
  const item = await ownedItem(id);
  const status = formData.get('status');
  if (!isStatus(status)) return { error: 'unknown' };
  // Back in the queue: a finished listing that isn't posted yet (to be processed again), or an
  // item marked sold by mistake before it had a listing.
  const canWait = item.status === 'READY' || (item.status === 'SOLD' && !item.listing);
  if (status === 'WAITING' && !canWait) return { error: 'unknown' };
  if ((status === 'READY' || status === 'POSTED') && !item.listing) return { error: 'notWritten' };

  let soldPrice: number | null = null;
  if (status === 'SOLD') {
    const text = String(formData.get('soldPrice') ?? '').replace(/[^\d]/g, '');
    soldPrice = text ? Number(text) : null;
    if (soldPrice !== null && (soldPrice < 1 || soldPrice > 10_000_000)) return { error: 'price' };
  }

  await db.item.update({
    where: { id },
    data: {
      status,
      soldPrice: status === 'SOLD' ? soldPrice : null,
      soldAt: status === 'SOLD' ? new Date() : null,
    },
  });
  revalidatePath('/items', 'layout');
  return { error: null };
}
