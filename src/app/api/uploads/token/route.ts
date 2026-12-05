import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { MAX_PHOTO_BYTES, MAX_THUMB_BYTES, PHOTO_TYPES, PhotoError } from '@/lib/photos';
import { getUser } from '@/lib/session';
import { usesBlob } from '@/lib/storage';
import { isStagedKey } from '@/lib/uploads';

// Gives the browser a short-lived token to upload one photo or thumbnail straight to Vercel Blob,
// so photos don't have to fit in a function request. Only for a signed-in user (not the demo), only to a
// random key under uploads/, only images. Saving the item registers the upload.
export async function POST(request: Request) {
  if (!usesBlob()) return Response.json({ error: 'Direct uploads are off.' }, { status: 404 });
  const body = (await request.json()) as HandleUploadBody;

  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        const user = await getUser();
        if (!user) throw new PhotoError('badKey');
        // The demo account is public, so it can't store files.
        if (user.role === 'demo') throw new PhotoError('demo');
        const thumb = isStagedKey(pathname, 'thumb');
        if (!thumb && !isStagedKey(pathname, 'full')) throw new PhotoError('badKey');
        return {
          allowedContentTypes: PHOTO_TYPES,
          maximumSizeInBytes: thumb ? MAX_THUMB_BYTES : MAX_PHOTO_BYTES,
          addRandomSuffix: false,
          cacheControlMaxAge: 60 * 60 * 24 * 365,
        };
      },
    });
    return Response.json(result);
  } catch (error) {
    const code = error instanceof PhotoError ? error.code : 'badKey';
    return Response.json({ error: code }, { status: code === 'demo' ? 403 : 400 });
  }
}
