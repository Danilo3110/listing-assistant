import { randomUUID } from 'node:crypto';
import type { PhotoKind } from '@/generated/prisma/enums';
import { db } from './db';
import { DEMO_PREFIX } from './demo';
import { EXTENSIONS, imageInfo, type ImageInfo } from './image-info';
import { getStorage } from './storage';
import { storageBlock, storageUsage } from './storage-usage';

// Originals arrive through uploads.ts; the agent's edited listing photos arrive here (addPhoto).

/** Server-side cap; the browser sends at most 2048 px, usually under 1 MB. */
export const MAX_PHOTO_BYTES = 30 * 1024 * 1024;
export const MAX_THUMB_BYTES = 400 * 1024;
export const PHOTO_TYPES = Object.keys(EXTENSIONS) as ImageInfo['type'][];

export type PhotoErrorCode =
  'missing' | 'tooLarge' | 'notImage' | 'tooMany' | 'badKey' | 'demo' | 'storageFull' | 'monthFull';

const STATUS: Record<PhotoErrorCode, number> = {
  missing: 400,
  tooLarge: 413,
  notImage: 415,
  tooMany: 400,
  badKey: 400,
  demo: 403,
  storageFull: 507,
  monthFull: 429,
};

export class PhotoError extends Error {
  readonly status: number;
  constructor(readonly code: PhotoErrorCode) {
    super(`Photo refused: ${code}`);
    this.status = STATUS[code];
  }
}

export function isPhotoErrorCode(value: unknown): value is PhotoErrorCode {
  return typeof value === 'string' && Object.hasOwn(STATUS, value);
}

/** Throws when the photo store is close to a free-plan limit. */
export async function ensureRoom() {
  const block = storageBlock(await storageUsage());
  if (block) throw new PhotoError(block);
}

/** Reads a multipart file and checks that its bytes really are an image. */
export async function readImage(entry: FormDataEntryValue | null, maxBytes: number) {
  if (!(entry instanceof Blob) || entry.size === 0) throw new PhotoError('missing');
  if (entry.size > maxBytes) throw new PhotoError('tooLarge');
  const bytes = new Uint8Array(await entry.arrayBuffer());
  const info = imageInfo(bytes);
  if (!info) throw new PhotoError('notImage');
  return { bytes, info };
}

/** Saves the form's `photo` and `thumb` as a new photo at the end of the list. */
export async function addPhoto(itemId: number, kind: PhotoKind, form: FormData) {
  await ensureRoom();
  const storage = getStorage();
  const [photo, thumb] = await Promise.all([
    readImage(form.get('photo'), MAX_PHOTO_BYTES),
    readImage(form.get('thumb'), MAX_THUMB_BYTES),
  ]);

  const id = randomUUID();
  const folder = `items/${itemId}/${kind.toLowerCase()}/`;
  const pathname = `${folder}${id}-full.${EXTENSIONS[photo.info.type]}`;
  const thumbPathname = `${folder}${id}-thumb.${EXTENSIONS[thumb.info.type]}`;
  await Promise.all([
    storage.save(pathname, photo.bytes, photo.info.type),
    storage.save(thumbPathname, thumb.bytes, thumb.info.type),
  ]);

  const last = await db.photo.aggregate({ where: { itemId, kind }, _max: { position: true } });
  return db.photo.create({
    data: {
      itemId,
      kind,
      position: (last._max.position ?? 0) + 1,
      pathname,
      thumbPathname,
      width: photo.info.width,
      height: photo.info.height,
      size: photo.bytes.length,
      thumbSize: thumb.bytes.length,
    },
    select: { id: true, position: true, width: true, height: true },
  });
}

/**
 * Files go first, so a failure never leaves rows without files. Shared demo sample files are
 * kept; only their rows go.
 */
export async function removePhotos(
  photos: { id: string; pathname: string; thumbPathname: string }[],
) {
  if (photos.length === 0) return;
  const files = photos
    .flatMap((photo) => [photo.pathname, photo.thumbPathname])
    .filter((pathname) => !pathname.startsWith(DEMO_PREFIX));
  await getStorage().remove(files);
  await db.photo.deleteMany({ where: { id: { in: photos.map((photo) => photo.id) } } });
}

/** "items/1/final/x-full.jpg" -> "jpg". */
export function extensionOf(pathname: string) {
  return pathname.split('.').pop() ?? 'jpg';
}

export function contentTypeOf(pathname: string) {
  if (pathname.endsWith('.png')) return 'image/png';
  if (pathname.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}
