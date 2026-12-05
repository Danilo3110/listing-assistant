'use server';

import { revalidatePath } from 'next/cache';
import { freeSpace } from './free-space';
import { requireOwner } from './session';
import { sweepOldUploads } from './uploads';

/** Owner's "free space" button. Returns how many photos were reduced to thumbnails. */
export async function freeSoldPhotos() {
  const user = await requireOwner();
  const freed = await freeSpace(user.id);
  revalidatePath('/', 'layout');
  return freed;
}

/** Owner's one-off sweep of unsaved uploads older than the upload record. Returns files deleted. */
export async function sweepUnsavedUploads() {
  await requireOwner();
  return sweepOldUploads();
}
