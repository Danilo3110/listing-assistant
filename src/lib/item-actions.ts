'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import type { Prisma } from '@/generated/prisma/client';
import { isId } from './action-input';
import { MAX_PHOTOS } from './catalog';
import { DEMO_NEW_ITEMS } from './demo';
import { DEMO_SAMPLE_COUNT } from './demo-reset';
import { db } from './db';
import { setFlash } from './flash-cookie';
import { stableJson } from './format';
import { statusAfterEdit, statusAfterListing, validateItem, type ItemErrors } from './item';
import {
  validateListing,
  type ListingData,
  type ListingErrors,
  type ListingFormValues,
} from './listing';
import { orderFinals, orderOriginals, readPhotoEntries, type PhotoEntry } from './photo-order';
import { PhotoError, removePhotos, type PhotoErrorCode } from './photos';
import { requireUser } from './session';
import { getStorage } from './storage';
import {
  inspectUploads,
  readUploads,
  removeStaleUploads,
  savedFrom,
  type StagedPhoto,
} from './uploads';
import { zipPathnames } from './zips';

// Server Actions are public POST endpoints: each one checks the session and item ownership.

export type SaveItemResult =
  | { ok: true; id: number }
  | { ok: false; errors: ItemErrors }
  | { ok: false; listingErrors: ListingErrors }
  | { ok: false; photoError: PhotoErrorCode }
  | { ok: false; error: 'demoFull' };

/** What the edit form changes in the listing itself. Each part is sent only when it changed. */
export type ListingEdit = {
  /** The listing photos in the owner's order. */
  finalOrder?: string[];
  /** Listing photos the owner removed. */
  removedFinals?: string[];
  /** The listing text, rewritten by the owner. */
  listing?: ListingFormValues;
};

async function checkUploads(uploads: StagedPhoto[], room: number) {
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

function isIdList(value: unknown): value is string[] {
  return Array.isArray(value) && value.length <= 100 && value.every((id) => typeof id === 'string');
}

/** The signed-in user, once the item is known to be theirs. */
async function itemOwner(id: number) {
  if (!isId(id)) throw new Error('Item not found');
  const user = await requireUser();
  const item = await db.item.findFirst({ where: { id, userId: user.id }, select: { id: true } });
  if (!item) throw new Error('Item not found');
  return user;
}

/**
 * The item inside a transaction, its row locked first: a sale recorded or a listing pushed at the
 * same moment waits, and the status read here is the one the write builds on. Only `tx` here: a
 * query on `db` would wait for another connection while this one holds the lock.
 */
async function lockedItem(tx: Prisma.TransactionClient, id: number, userId: string) {
  await tx.$queryRaw`SELECT id FROM "Item" WHERE id = ${id} AND "userId" = ${userId} FOR UPDATE`;
  const item = await tx.item.findFirst({
    where: { id, userId },
    select: { status: true, listingOutdated: true },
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
  const staged = readUploads(uploads);
  if (!staged) return { ok: false, photoError: 'badKey' };
  if (user.role === 'demo') {
    if (staged.length > 0) return { ok: false, photoError: 'demo' };
    const created = await db.$transaction(async (tx) => {
      // One demo save at a time, so parallel requests can't slip past the cap together.
      await tx.$queryRaw`SELECT id FROM "user" WHERE id = ${user.id} FOR UPDATE`;
      const count = await tx.item.count({ where: { userId: user.id } });
      if (count >= DEMO_SAMPLE_COUNT + DEMO_NEW_ITEMS) return null;
      return tx.item.create({ data: { ...data, userId: user.id }, select: { id: true } });
    });
    if (!created) return { ok: false, error: 'demoFull' };
    revalidatePath('/items');
    return { ok: true, id: created.id };
  }
  // A save retried after a lost response sends the same uploads: answer with the item they made.
  const saved = await savedFrom(staged);
  if (saved.length > 0) {
    const own = saved.find((photo) => photo.item.userId === user.id);
    return own ? { ok: true, id: own.itemId } : { ok: false, photoError: 'badKey' };
  }
  const { photos, error } = await checkUploads(staged, MAX_PHOTOS);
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
 * Saves fields, photos and the owner's changes to the listing. `photos` is the form's order of
 * originals, new uploads in their places; originals missing from it are deleted.
 */
export async function updateItem(
  id: number,
  values: unknown,
  photos: PhotoEntry[],
  edit: ListingEdit = {},
): Promise<SaveItemResult> {
  const user = await itemOwner(id);
  const { data, errors } = validateItem(values);
  if (!data) return { ok: false, errors };
  const entries = readPhotoEntries(photos);
  const { finalOrder = [], removedFinals = [] } = edit;
  if (!entries || !isIdList(finalOrder) || !isIdList(removedFinals)) {
    return { ok: false, photoError: 'badKey' };
  }
  let listing: ListingData | null = null;
  if (edit.listing !== undefined) {
    const checked = validateListing(edit.listing);
    if (!checked.data) return { ok: false, listingErrors: checked.errors };
    listing = checked.data;
  }
  if (user.role === 'demo' && entries.some((entry) => typeof entry !== 'string')) {
    return { ok: false, photoError: 'demo' };
  }

  const { photos: saved, ...current } = await db.item.findUniqueOrThrow({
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
        orderBy: { position: 'asc' },
        select: { id: true, kind: true, pathname: true, thumbPathname: true },
      },
    },
  });
  const originals = saved.filter((photo) => photo.kind === 'ORIGINAL');
  const finals = saved.filter((photo) => photo.kind === 'FINAL');

  // A retried save can resend uploads the first attempt already saved: those count as kept.
  const order = orderOriginals(entries, originals);
  const keptIds = order.filter((entry) => typeof entry === 'string');
  const fresh = order.filter((entry) => typeof entry !== 'string');
  // Uploads saved on another item would end up shared: deleting one would break the other.
  if ((await savedFrom(fresh)).length > 0) return { ok: false, photoError: 'badKey' };
  const removed = originals.filter((photo) => !keptIds.includes(photo.id));
  const { photos: added, error } = await checkUploads(fresh, MAX_PHOTOS - keptIds.length);
  if (!added) return { ok: false, photoError: error };

  const finalIds = finals.map((photo) => photo.id);
  const droppedFinals = finals.filter((photo) => removedFinals.includes(photo.id));
  const finalsChanged =
    droppedFinals.length > 0 || orderFinals(finalIds, finalOrder).join() !== finalIds.join();

  // New photos need the agent, and so do other changes unless the owner rewrote the text with
  // them. The order of photos and the listing photos never do.
  const factsChanged = removed.length > 0 || !sameData(current, data);
  const outdated = added.length > 0 || (factsChanged && !listing);

  await removePhotos([...removed, ...droppedFinals]);
  if (finalsChanged) {
    // The zip of the old set; the next download builds a new one.
    await getStorage().remove(zipPathnames(user.id, [{ id, name: current.name, photos: finals }]));
  }
  await db.$transaction(async (tx) => {
    const item = await lockedItem(tx, id, user.id);
    let next = 0;
    for (const [index, entry] of order.entries()) {
      const position = index + 1;
      if (typeof entry === 'string') {
        await tx.photo.update({ where: { id: entry }, data: { position } });
      } else {
        const photo = added[next++];
        await tx.photo.create({ data: { ...photo, itemId: id, kind: 'ORIGINAL', position } });
      }
    }
    if (finalsChanged) {
      // Read under the lock: a push may have replaced the listing photos since the form opened.
      const kept = await tx.photo.findMany({
        where: { itemId: id, kind: 'FINAL' },
        orderBy: { position: 'asc' },
        select: { id: true },
      });
      const ids = orderFinals(
        kept.map((photo) => photo.id),
        finalOrder,
      );
      for (const [index, photoId] of ids.entries()) {
        await tx.photo.update({ where: { id: photoId }, data: { position: index + 1 } });
      }
    }
    const status = outdated ? statusAfterEdit(item) : listing ? statusAfterListing(item) : {};
    await tx.item.update({ where: { id }, data: { ...data, ...status } });
    if (listing) await writeOwnerListing(tx, id, listing);
  });
  if (added.length > 0) cleanUpLater();

  revalidatePath('/items', 'layout');
  return { ok: true, id };
}

/** The owner's text, kept as theirs: reprocessing keeps their wording. */
async function writeOwnerListing(tx: Prisma.TransactionClient, id: number, data: ListingData) {
  await tx.listing.upsert({
    where: { itemId: id },
    create: { itemId: id, ...data, ownerEdited: true },
    update: { ...data, ownerEdited: true },
  });
}

/** Fields that don't affect the listing text: price guidance and KP form checkboxes. */
const NOT_IN_TEXT = new Set(['priceEstimate', 'minPrice', 'priceFixed', 'exchange']);

// stableJson: jsonb hands objects back in its own key order.
function sameData(saved: Record<string, unknown>, next: Record<string, unknown>) {
  return Object.keys(next)
    .filter((key) => !NOT_IN_TEXT.has(key))
    .every((key) => stableJson(saved[key]) === stableJson(next[key]));
}

export async function deleteItem(id: number) {
  if (!isId(id)) throw new Error('Item not found');
  const user = await requireUser();
  const item = await db.item.findFirst({
    where: { id, userId: user.id },
    select: {
      id: true,
      name: true,
      photos: {
        orderBy: { position: 'asc' },
        select: { id: true, pathname: true, thumbPathname: true, kind: true },
      },
    },
  });
  if (!item) throw new Error('Item not found');
  // Every file goes by key: deletes are free, listing a folder is not.
  const finals = item.photos.filter((photo) => photo.kind === 'FINAL');
  await removePhotos(item.photos);
  await getStorage().remove(zipPathnames(user.id, [{ ...item, photos: finals }]));
  await db.item.delete({ where: { id } });
  revalidatePath('/items', 'layout');
  await setFlash('itemDeleted');
  redirect('/items');
}

export type SaveListingResult = { ok: true } | { ok: false; errors: ListingErrors };

/** Saves the owner's listing text as ownerEdited, so reprocessing keeps their wording. */
export async function saveListing(
  id: number,
  values: ListingFormValues,
): Promise<SaveListingResult> {
  const user = await itemOwner(id);
  const { data, errors } = validateListing(values);
  if (!data) return { ok: false, errors };

  // The item row first, like the agent's push: the two can't lock each other out.
  await db.$transaction(async (tx) => {
    const item = await lockedItem(tx, id, user.id);
    await tx.item.update({ where: { id }, data: statusAfterListing(item) });
    await writeOwnerListing(tx, id, data);
  });
  revalidatePath('/items', 'layout');
  return { ok: true };
}
