import { db } from './db';
import { imageInfo } from './image-info';
import { MAX_PHOTO_BYTES, MAX_THUMB_BYTES, PhotoError } from './photos';
import { getStorage, readStart } from './storage';

// The owner's photos are uploaded while the form is still being filled in, before the item exists:
// each one as a full-size file and a thumbnail under uploads/, with a random name. Saving the item
// checks them and registers them as its photos, so the save itself is one small request. Files
// stay where they were uploaded: keys are internal and never change.
//
// In production the browser uploads straight to Vercel Blob with a token from
// /api/uploads/token, because a function accepts at most 4.5 MB per request. In development both
// files go to /api/uploads, which stores them in the local folder.

export const UPLOAD_PREFIX = 'uploads/';

/** A pair of uploaded files: the photo and its thumbnail. */
export type StagedPhoto = { full: string; thumb: string };

const KEY = /^uploads\/([a-f0-9]{32})-(full|thumb)\.(jpg|png|webp)$/;

/** Enough of the file to find the image size, even after a large EXIF block. */
const HEADER_BYTES = 512 * 1024;

/** Uploads that were never saved (the owner left the form) are deleted after a day. */
const STALE_MS = 24 * 60 * 60 * 1000;

/** uploads/<32 hex>-full.jpg (or .png, .webp) for a photo, ...-thumb.jpg for its thumbnail. */
export function isStagedKey(pathname: string, part: 'full' | 'thumb') {
  return KEY.exec(pathname)?.[2] === part;
}

/** Both keys valid, and the thumbnail is the photo's own. */
export function isStagedPair(value: unknown): value is StagedPhoto {
  if (!value || typeof value !== 'object') return false;
  const { full, thumb } = value as Record<string, unknown>;
  if (typeof full !== 'string' || typeof thumb !== 'string') return false;
  const fullMatch = KEY.exec(full);
  const thumbMatch = KEY.exec(thumb);
  return fullMatch?.[2] === 'full' && thumbMatch?.[2] === 'thumb' && fullMatch[1] === thumbMatch[1];
}

/** Checks that a stored file exists, is an image and isn't too large. */
async function inspect(pathname: string, maxBytes: number) {
  const storage = getStorage();
  const [header, size] = await Promise.all([
    readStart(storage, pathname, HEADER_BYTES),
    storage.size(pathname),
  ]);
  if (!header || size === null) throw new PhotoError('missing');
  if (size > maxBytes) throw new PhotoError('tooLarge');
  const info = imageInfo(header);
  if (!info) throw new PhotoError('notImage');
  return { info, size };
}

/**
 * Checks uploaded photos before they become an item's photos and returns what the Photo rows
 * need, in the same order. Throws a PhotoError when one is missing or isn't an image.
 */
export async function inspectUploads(uploads: unknown[]) {
  if (!uploads.every(isStagedPair)) throw new PhotoError('badKey');
  return Promise.all(
    uploads.map(async ({ full, thumb }) => {
      const [photo] = await Promise.all([
        inspect(full, MAX_PHOTO_BYTES),
        inspect(thumb, MAX_THUMB_BYTES),
      ]);
      return {
        pathname: full,
        thumbPathname: thumb,
        width: photo.info.width,
        height: photo.info.height,
        size: photo.size,
      };
    }),
  );
}

/** Uploads that aren't any item's photo. Saved photos are never deleted from here. */
async function unregistered(pathnames: string[]) {
  if (pathnames.length === 0) return [];
  const saved = await db.photo.findMany({
    where: { OR: [{ pathname: { in: pathnames } }, { thumbPathname: { in: pathnames } }] },
    select: { pathname: true, thumbPathname: true },
  });
  const used = new Set(saved.flatMap((photo) => [photo.pathname, photo.thumbPathname]));
  return pathnames.filter((pathname) => !used.has(pathname));
}

/** Deletes uploads the owner removed from the form before saving. */
export async function discardUploads(pathnames: string[]) {
  const keys = pathnames.filter((key) => isStagedKey(key, 'full') || isStagedKey(key, 'thumb'));
  await getStorage().remove(await unregistered(keys));
}

/** Deletes uploads older than a day that were never saved, e.g. when the form was left open. */
export async function removeStaleUploads(now = Date.now()) {
  const storage = getStorage();
  const old = (await storage.list(UPLOAD_PREFIX))
    .filter((file) => now - file.uploadedAt.getTime() > STALE_MS)
    .map((file) => file.pathname);
  await storage.remove(await unregistered(old));
}
