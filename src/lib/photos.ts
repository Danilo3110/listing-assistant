import { randomUUID } from 'node:crypto';
import type { PhotoKind } from '@/generated/prisma/enums';
import { db } from './db';
import { DEMO_PREFIX } from './demo';
import { EXTENSIONS, imageInfo, type ImageInfo } from './image-info';
import { getStorage } from './storage';

// The owner's photos come in through src/lib/uploads.ts: the browser sends them while the form is
// still being filled in, and saving the item only registers them. Listing photos edited by the
// processing script come in here, one file and its thumbnail per request.

/** Largest photo accepted. The browser sends at most 3000 px, usually 1–3 MB. */
export const MAX_PHOTO_BYTES = 30 * 1024 * 1024;
export const MAX_THUMB_BYTES = 400 * 1024;
export const PHOTO_TYPES = Object.keys(EXTENSIONS) as ImageInfo['type'][];

/** Why a photo was refused. The browser shows it in the owner's language. */
export type PhotoErrorCode = 'missing' | 'tooLarge' | 'notImage' | 'tooMany' | 'badKey' | 'demo';

const STATUS: Record<PhotoErrorCode, number> = {
  missing: 400,
  tooLarge: 413,
  notImage: 415,
  tooMany: 400,
  badKey: 400,
  demo: 403,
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

/** Reads an uploaded file from a multipart form and checks that it really is an image. */
export async function readImage(entry: FormDataEntryValue | null, maxBytes: number) {
  if (!(entry instanceof Blob) || entry.size === 0) throw new PhotoError('missing');
  if (entry.size > maxBytes) throw new PhotoError('tooLarge');
  const bytes = new Uint8Array(await entry.arrayBuffer());
  const info = imageInfo(bytes);
  if (!info) throw new PhotoError('notImage');
  return { bytes, info };
}

/** Saves one photo and its thumbnail (`photo` and `thumb` in the form) at the end of the list. */
export async function addPhoto(itemId: number, kind: PhotoKind, form: FormData) {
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
    },
    select: { id: true, position: true, width: true, height: true },
  });
}

/**
 * Deletes photo rows and their files. Files go first, so a failure never leaves broken rows.
 * The demo account's sample photos are shared by every reset, so only their rows go.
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

export function contentTypeOf(pathname: string) {
  if (pathname.endsWith('.png')) return 'image/png';
  if (pathname.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}
