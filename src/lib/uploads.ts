import { db } from './db';
import { imageInfo } from './image-info';
import { MAX_PHOTO_BYTES, MAX_THUMB_BYTES, PhotoError } from './photos';
import { getStorage, readStart } from './storage';

// Photos are staged under uploads/ before the item exists; saving only checks and registers them.
// Production uploads go straight to Vercel Blob (token from /api/uploads/token), since a function
// accepts at most 4.5 MB per request. Development goes through /api/uploads to the local folder.

export const UPLOAD_PREFIX = 'uploads/';

export type StagedPhoto = { full: string; thumb: string };

const KEY = /^uploads\/([a-f0-9]{32})-(full|thumb)\.(jpg|png|webp)$/;

/** Enough of the file to find the image size, even after a large EXIF block. */
const HEADER_BYTES = 512 * 1024;

/** Unsaved uploads older than this are deleted. */
const STALE_MS = 24 * 60 * 60 * 1000;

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

/** Uploads as a Server Action received them, or null when they aren't staged pairs. */
export function readUploads(value: unknown): StagedPhoto[] | null {
  return Array.isArray(value) && value.length <= 100 && value.every(isStagedPair) ? value : null;
}

/** Photos already registered from these uploads, e.g. when a save is retried. */
export async function savedFrom(uploads: StagedPhoto[]) {
  if (uploads.length === 0) return [];
  return db.photo.findMany({
    where: { pathname: { in: uploads.map((upload) => upload.full) } },
    select: { itemId: true, item: { select: { userId: true } } },
  });
}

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

/** Validates staged uploads and returns their Photo row data, in order. Throws PhotoError. */
export async function inspectUploads(uploads: unknown[]) {
  if (!uploads.every(isStagedPair)) throw new PhotoError('badKey');
  return Promise.all(
    uploads.map(async ({ full, thumb }) => {
      const [photo, small] = await Promise.all([
        inspect(full, MAX_PHOTO_BYTES),
        inspect(thumb, MAX_THUMB_BYTES),
      ]);
      return {
        pathname: full,
        thumbPathname: thumb,
        width: photo.info.width,
        height: photo.info.height,
        size: photo.size,
        thumbSize: small.size,
      };
    }),
  );
}

/** Leaves out keys already registered as photos, so saved files are never deleted. */
async function unregistered(pathnames: string[]) {
  if (pathnames.length === 0) return [];
  const saved = await db.photo.findMany({
    where: { OR: [{ pathname: { in: pathnames } }, { thumbPathname: { in: pathnames } }] },
    select: { pathname: true, thumbPathname: true },
  });
  const used = new Set(saved.flatMap((photo) => [photo.pathname, photo.thumbPathname]));
  return pathnames.filter((pathname) => !used.has(pathname));
}

/** Remembers an upload before it's saved, so the cleanup finds it without listing the store. */
export async function recordStaged(pathnames: string[]) {
  await db.stagedUpload.createMany({
    data: pathnames.map((pathname) => ({ pathname })),
    skipDuplicates: true,
  });
}

/** Deletes uploads the owner removed from the form before saving. */
export async function discardUploads(pathnames: string[]) {
  const keys = pathnames.filter((key) => isStagedKey(key, 'full') || isStagedKey(key, 'thumb'));
  await getStorage().remove(await unregistered(keys));
  await db.stagedUpload.deleteMany({ where: { pathname: { in: keys } } });
}

/** Deletes day-old uploads that never became photos, as recorded by recordStaged. */
export async function removeStaleUploads(now = Date.now()) {
  const stale = await db.stagedUpload.findMany({
    where: { createdAt: { lt: new Date(now - STALE_MS) } },
    select: { pathname: true },
    take: 1000,
  });
  if (stale.length === 0) return;
  const pathnames = stale.map((upload) => upload.pathname);
  await getStorage().remove(await unregistered(pathnames));
  await db.stagedUpload.deleteMany({ where: { pathname: { in: pathnames } } });
}

/**
 * The owner's manual sweep for unsaved uploads from before they were recorded. Lists the whole
 * upload folder, one paid Blob operation per 1000 files. Returns how many files it deleted.
 */
export async function sweepOldUploads(now = Date.now()) {
  const storage = getStorage();
  const old = (await storage.list(UPLOAD_PREFIX))
    .filter((file) => now - file.uploadedAt.getTime() > STALE_MS)
    .map((file) => file.pathname);
  const unsaved = await unregistered(old);
  await storage.remove(unsaved);
  return unsaved.length;
}
