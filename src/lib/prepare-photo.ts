import { upload } from '@vercel/blob/client';

// Runs in the browser before an upload. The original file is sent exactly as the phone saved it:
// full resolution, never recompressed. Only a small copy (480 px) is drawn on a canvas, for grids
// and lists, so pages stay fast on mobile data.

export const THUMB_SIDE = 480;
/** Formats stored as they are. Anything else the browser can open (e.g. HEIC on Safari) is
 *  converted once to a high-quality JPEG at its full size. */
const KEPT_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export type PreparedPhoto = { original: Blob; thumb: Blob; previewUrl: string };

/** The browser can't open the file (e.g. HEIC outside Safari). */
export class PhotoFormatError extends Error {}

/** The app refused the upload. `code` is a PhotoErrorCode when the app gave one. */
export class UploadError extends Error {
  constructor(readonly code: string | null) {
    super(`Upload failed: ${code ?? 'unknown'}`);
  }
}

type Source = ImageBitmap | HTMLImageElement;

async function decode(file: Blob): Promise<Source> {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    // Older Safari: fall back to an <img>, which also applies the EXIF orientation.
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } catch {
    throw new PhotoFormatError('Cannot decode the image.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Width and height that fit in a square of `maxSide`, never enlarged. */
export function fitWithin(width: number, height: number, maxSide: number) {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

function toJpeg(source: Source, maxSide: number, quality: number) {
  const naturalWidth = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
  const naturalHeight = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
  const { width, height } = fitWithin(naturalWidth, naturalHeight, maxSide);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new PhotoFormatError('No 2D canvas.');
  context.imageSmoothingQuality = 'high';
  context.drawImage(source, 0, 0, width, height);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new PhotoFormatError('Canvas export failed.'))),
      'image/jpeg',
      quality,
    );
  });
}

export async function preparePhoto(file: File): Promise<PreparedPhoto> {
  const source = await decode(file);
  try {
    const thumb = await toJpeg(source, THUMB_SIDE, 0.8);
    const original = KEPT_TYPES.includes(file.type) ? file : await toJpeg(source, 4096, 0.95);
    return { original, thumb, previewUrl: URL.createObjectURL(thumb) };
  } finally {
    if ('close' in source) source.close();
  }
}

/** A random hex id. crypto.randomUUID() is missing on plain http (a phone on the dev server). */
function randomId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Uploads one photo to an item. With `direct`, the original goes straight to Vercel Blob first
 * (no size limit from the app's functions) and the app only registers it. Otherwise both files go
 * to the app in one request, which is how local development works.
 */
export async function uploadPhoto(itemId: number, photo: PreparedPhoto, direct: boolean) {
  const form = new FormData();
  form.append('thumb', photo.thumb, 'thumb.jpg');

  if (direct) {
    const extension = EXTENSIONS[photo.original.type] ?? 'jpg';
    const pathname = `items/${itemId}/original/${randomId()}-full.${extension}`;
    await upload(pathname, photo.original, {
      access: 'private',
      handleUploadUrl: `/api/items/${itemId}/photos/token`,
      contentType: photo.original.type || 'image/jpeg',
      multipart: photo.original.size > 8 * 1024 * 1024,
    });
    form.append('uploaded', pathname);
  } else {
    form.append('photo', photo.original, 'photo');
  }

  const response = await fetch(`/api/items/${itemId}/photos`, { method: 'POST', body: form });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new UploadError(body?.error ?? null);
  }
  return (await response.json()) as { id: string };
}
