'use server';

import { revalidatePath } from 'next/cache';
import { notFound } from 'next/navigation';
import { freeSpace } from './free-space';
import { requireUser } from './session';

/** Owner's "free space" button. Returns how many photos were reduced to thumbnails. */
export async function freeSoldPhotos() {
  const user = await requireUser();
  if (user.role !== 'owner') notFound();
  const freed = await freeSpace(user.id);
  revalidatePath('/', 'layout');
  return freed;
}
