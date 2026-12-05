import { randomBytes } from 'node:crypto';
import { EXTENSIONS } from '@/lib/image-info';
import { ensureRoom, MAX_PHOTO_BYTES, MAX_THUMB_BYTES, PhotoError, readImage } from '@/lib/photos';
import { getUser } from '@/lib/session';
import { getStorage, usesBlob } from '@/lib/storage';
import { discardUploads, recordStaged, UPLOAD_PREFIX } from '@/lib/uploads';

// Development only: in production the browser uploads straight to Vercel Blob.
export async function POST(request: Request) {
  const user = await getUser();
  if (!user) return Response.json({ error: 'badKey' }, { status: 401 });
  if (usesBlob()) return Response.json({ error: 'badKey' }, { status: 404 });
  // The demo account is public, so it can't store files.
  if (user.role === 'demo') return Response.json({ error: 'demo' }, { status: 403 });

  try {
    await ensureRoom();
    // Anything that isn't multipart reads as empty, so it fails as a missing photo.
    const form = await request.formData().catch(() => new FormData());
    const [photo, thumb] = await Promise.all([
      readImage(form.get('full'), MAX_PHOTO_BYTES),
      readImage(form.get('thumb'), MAX_THUMB_BYTES),
    ]);
    const id = randomBytes(16).toString('hex');
    const full = `${UPLOAD_PREFIX}${id}-full.${EXTENSIONS[photo.info.type]}`;
    const thumbKey = `${UPLOAD_PREFIX}${id}-thumb.${EXTENSIONS[thumb.info.type]}`;
    const storage = getStorage();
    await recordStaged([full, thumbKey]);
    await Promise.all([
      storage.save(full, photo.bytes, photo.info.type),
      storage.save(thumbKey, thumb.bytes, thumb.info.type),
    ]);
    return Response.json({ full, thumb: thumbKey }, { status: 201 });
  } catch (error) {
    if (error instanceof PhotoError) {
      return Response.json({ error: error.code }, { status: error.status });
    }
    throw error;
  }
}

/** Photos removed from the form before saving: { "keys": ["uploads/…"] }. */
export async function DELETE(request: Request) {
  const user = await getUser();
  if (!user) return Response.json({ error: 'badKey' }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { keys?: unknown } | null;
  const keys = Array.isArray(body?.keys) ? body.keys.filter((key) => typeof key === 'string') : [];
  await discardUploads(keys.slice(0, 100));
  return new Response(null, { status: 204 });
}
