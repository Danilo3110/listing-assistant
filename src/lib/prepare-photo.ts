import { upload } from '@vercel/blob/client';
import type { StagedPhoto } from './uploads';

// Runs in the browser. Each photo is prepared once when it's picked: a copy of at most 3000 px at
// JPEG quality 0.92 (about half the bytes of a phone photo, still sharp enough to read every
// label and to edit for the listing, and without GPS or other metadata) and a 480 px thumbnail.
// Both are uploaded right away, while the owner fills in the rest of the form.

export const PHOTO_SIDE = 3000;
export const PHOTO_QUALITY = 0.92;
export const THUMB_SIDE = 480;
/** At most this many photos upload at the same time. */
export const PARALLEL_UPLOADS = 3;

export type PreparedPhoto = { photo: Blob; thumb: Blob; previewUrl: string };
export type { StagedPhoto };

/** The browser can't open the file (e.g. HEIC outside Safari). */
export class PhotoFormatError extends Error {}

/** The upload failed. `code` is a PhotoErrorCode when the app gave one. */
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

function sizeOf(source: Source) {
  return source instanceof HTMLImageElement
    ? { width: source.naturalWidth, height: source.naturalHeight }
    : { width: source.width, height: source.height };
}

function toJpeg(source: Source, maxSide: number, quality: number) {
  const natural = sizeOf(source);
  const { width, height } = fitWithin(natural.width, natural.height, maxSide);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new PhotoFormatError('No 2D canvas.');
  context.imageSmoothingQuality = 'high';
  context.drawImage(source, 0, 0, width, height);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        // Free the canvas memory right away: iOS Safari limits the total canvas size.
        canvas.width = 0;
        canvas.height = 0;
        if (blob) resolve(blob);
        else reject(new PhotoFormatError('Canvas export failed.'));
      },
      'image/jpeg',
      quality,
    );
  });
}

/**
 * Every photo becomes a JPEG of at most 3000 px, also HEIC that Safari can open. Drawing it on a
 * canvas turns it upright and leaves the metadata (GPS, camera) behind.
 */
export async function preparePhoto(file: File): Promise<PreparedPhoto> {
  const source = await decode(file);
  try {
    const thumb = await toJpeg(source, THUMB_SIDE, 0.8);
    const photo = await toJpeg(source, PHOTO_SIDE, PHOTO_QUALITY);
    return { photo, thumb, previewUrl: URL.createObjectURL(thumb) };
  } finally {
    if ('close' in source) source.close();
  }
}

/** A random hex id. crypto.randomUUID() is missing on plain http (a phone on the dev server). */
function randomId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

type StageOptions = {
  /** Upload straight to Vercel Blob (production) instead of through the app. */
  direct: boolean;
  /** 0–100 while the photo uploads. Only reported for direct uploads. */
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
};

/** Uploads a prepared photo and its thumbnail. Saving the item registers them. */
export async function stagePhoto(
  prepared: PreparedPhoto,
  { direct, onProgress, signal }: StageOptions,
): Promise<StagedPhoto> {
  if (direct) {
    const id = randomId();
    const full = `uploads/${id}-full.jpg`;
    const thumb = `uploads/${id}-thumb.jpg`;
    const options = { access: 'private', handleUploadUrl: '/api/uploads/token' } as const;
    try {
      await Promise.all([
        upload(full, prepared.photo, {
          ...options,
          contentType: 'image/jpeg',
          multipart: prepared.photo.size > 8 * 1024 * 1024,
          onUploadProgress: ({ percentage }) => onProgress?.(percentage),
          abortSignal: signal,
        }),
        upload(thumb, prepared.thumb, {
          ...options,
          contentType: 'image/jpeg',
          abortSignal: signal,
        }),
      ]);
    } catch (error) {
      if (signal?.aborted) throw error;
      throw new UploadError(null);
    }
    return { full, thumb };
  }

  const form = new FormData();
  form.append('full', prepared.photo, 'photo');
  form.append('thumb', prepared.thumb, 'thumb.jpg');
  const response = await fetch('/api/uploads', { method: 'POST', body: form, signal });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new UploadError(body?.error ?? null);
  }
  return (await response.json()) as StagedPhoto;
}

/** Deletes uploads of photos the owner removed before saving. Best effort: a day-old cleanup
 *  catches whatever this misses. */
export function discardStaged(staged: StagedPhoto[]) {
  if (staged.length === 0) return;
  const keys = staged.flatMap(({ full, thumb }) => [full, thumb]);
  void fetch('/api/uploads', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ keys }),
    keepalive: true,
  }).catch(() => {});
}

/** Runs at most `max` tasks at a time; the rest wait their turn in order. */
export function createLimiter(max: number) {
  let active = 0;
  const waiting: (() => void)[] = [];
  return async function run<T>(task: () => Promise<T>): Promise<T> {
    // A finished task hands its slot straight to the next one, so no newcomer can slip in between.
    if (active < max) active++;
    else await new Promise<void>((resolve) => waiting.push(resolve));
    try {
      return await task();
    } finally {
      const next = waiting.shift();
      if (next) next();
      else active--;
    }
  };
}
