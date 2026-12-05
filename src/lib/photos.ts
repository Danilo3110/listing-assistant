import { randomUUID } from 'node:crypto';
import type { PhotoKind } from '@/generated/prisma/enums';
import { MAX_PHOTOS } from './catalog';
import { db } from './db';
import { EXTENSIONS, imageInfo, type ImageInfo } from './image-info';
import { getStorage, readStart } from './storage';

// Originals are kept exactly as the phone took them: full resolution, never recompressed.
// In production the browser uploads them straight to Vercel Blob (see the token route), because
// Vercel functions accept at most 4.5 MB per request. Only a small copy for grids is made in the
// browser, and the listing photos are edited from the originals.

/** Largest original accepted. Phone photos are usually 2–8 MB. */
export const MAX_PHOTO_BYTES = 30 * 1024 * 1024;
export const MAX_THUMB_BYTES = 400 * 1024;
export const PHOTO_TYPES = Object.keys(EXTENSIONS) as ImageInfo['type'][];

/** Enough of the file to find the image size, even after a large EXIF block. */
const HEADER_BYTES = 512 * 1024;

/** Why a photo was refused. The browser shows it in the owner's language. */
export type PhotoErrorCode = 'missing' | 'tooLarge' | 'notImage' | 'tooMany' | 'badKey';

const STATUS: Record<PhotoErrorCode, number> = {
  missing: 400,
  tooLarge: 413,
  notImage: 415,
  tooMany: 400,
  badKey: 400,
};

export class PhotoError extends Error {
  readonly status: number;
  constructor(readonly code: PhotoErrorCode) {
    super(`Photo refused: ${code}`);
    this.status = STATUS[code];
  }
}

function folder(itemId: number, kind: PhotoKind) {
  return `items/${itemId}/${kind.toLowerCase()}/`;
}

/**
 * A key the browser may upload an original to: items/12/original/<random>-full.jpg.
 * Checked before a direct upload is allowed and again when the upload is registered.
 */
export function isUploadKey(itemId: number, pathname: string) {
  const pattern = new RegExp(`^items/${itemId}/original/[a-z0-9-]{16,64}-full\\.(jpg|png|webp)$`);
  return pattern.test(pathname);
}

async function readFile(entry: FormDataEntryValue | null, maxBytes: number) {
  if (!(entry instanceof Blob) || entry.size === 0) throw new PhotoError('missing');
  if (entry.size > maxBytes) throw new PhotoError('tooLarge');
  const bytes = new Uint8Array(await entry.arrayBuffer());
  const info = imageInfo(bytes);
  if (!info) throw new PhotoError('notImage');
  return { bytes, info };
}

/**
 * Saves one photo from a multipart form. The original comes either as a file (`photo`), or as the
 * key of a file the browser already uploaded to Blob (`uploaded`). `thumb` is always a file.
 * New photos go to the end of the list.
 */
export async function addPhoto(itemId: number, kind: PhotoKind, form: FormData) {
  const storage = getStorage();
  const thumb = await readFile(form.get('thumb'), MAX_THUMB_BYTES);

  const existing = await db.photo.findMany({ where: { itemId, kind }, select: { position: true } });
  const uploaded = form.get('uploaded');
  if (kind === 'ORIGINAL' && existing.length >= MAX_PHOTOS) {
    if (typeof uploaded === 'string' && isUploadKey(itemId, uploaded)) {
      await storage.remove([uploaded]);
    }
    throw new PhotoError('tooMany');
  }

  const id = randomUUID();
  let pathname: string;
  let info: ImageInfo;
  let size: number;

  if (typeof uploaded === 'string') {
    if (kind !== 'ORIGINAL' || !isUploadKey(itemId, uploaded)) {
      throw new PhotoError('badKey');
    }
    const header = await readStart(storage, uploaded, HEADER_BYTES);
    const found = header && imageInfo(header);
    const fileSize = await storage.size(uploaded);
    if (!found || fileSize === null) {
      await storage.remove([uploaded]);
      throw new PhotoError('notImage');
    }
    pathname = uploaded;
    info = found;
    size = fileSize;
  } else {
    const file = await readFile(form.get('photo'), MAX_PHOTO_BYTES);
    pathname = `${folder(itemId, kind)}${id}-full.${EXTENSIONS[file.info.type]}`;
    info = file.info;
    size = file.bytes.length;
    await storage.save(pathname, file.bytes, file.info.type);
  }

  const thumbPathname = `${folder(itemId, kind)}${id}-thumb.${EXTENSIONS[thumb.info.type]}`;
  await storage.save(thumbPathname, thumb.bytes, thumb.info.type);

  return db.photo.create({
    data: {
      itemId,
      kind,
      position: Math.max(0, ...existing.map((photo) => photo.position)) + 1,
      pathname,
      thumbPathname,
      width: info.width,
      height: info.height,
      size,
    },
    select: { id: true, position: true, width: true, height: true },
  });
}

/** Deletes photo rows and their files. Files go first, so a failure never leaves broken rows. */
export async function removePhotos(
  photos: { id: string; pathname: string; thumbPathname: string }[],
) {
  if (photos.length === 0) return;
  await getStorage().remove(photos.flatMap((photo) => [photo.pathname, photo.thumbPathname]));
  await db.photo.deleteMany({ where: { id: { in: photos.map((photo) => photo.id) } } });
}

export function contentTypeOf(pathname: string) {
  if (pathname.endsWith('.png')) return 'image/png';
  if (pathname.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}
