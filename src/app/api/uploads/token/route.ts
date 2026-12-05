import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import {
  ensureRoom,
  MAX_PHOTO_BYTES,
  MAX_THUMB_BYTES,
  PHOTO_TYPES,
  PhotoError,
} from '@/lib/photos';
import { getUser } from '@/lib/session';
import { usesBlob } from '@/lib/storage';
import { countBlobOperations } from '@/lib/storage-usage';
import { isStagedKey, recordStaged } from '@/lib/uploads';

// Short-lived token for a direct browser upload to Blob, bypassing the 4.5 MB function limit.
// Signed-in non-demo users only, images only, random keys under uploads/.
export async function POST(request: Request) {
  if (!usesBlob()) return Response.json({ error: 'Direct uploads are off.' }, { status: 404 });
  const user = await getUser();
  if (!user) return Response.json({ error: 'badKey' }, { status: 401 });
  // The demo account is public, so it can't store files.
  if (user.role === 'demo') return Response.json({ error: 'demo' }, { status: 403 });

  try {
    const result = await handleUpload({
      body: (await request.json()) as HandleUploadBody,
      request,
      onBeforeGenerateToken: async (pathname) => {
        const thumb = isStagedKey(pathname, 'thumb');
        if (!thumb && !isStagedKey(pathname, 'full')) throw new PhotoError('badKey');
        await ensureRoom();
        // Counted when the token is issued: the upload itself goes straight to Blob. A photo over
        // 8 MB goes up in parts and costs a few more, which the margin below the limit covers.
        await Promise.all([recordStaged([pathname]), countBlobOperations(1)]);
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
    if (error instanceof PhotoError) {
      return Response.json({ error: error.code }, { status: error.status });
    }
    if (error instanceof SyntaxError) return Response.json({ error: 'badKey' }, { status: 400 });
    throw error;
  }
}

/** Why a token would be refused now. The Blob client only reports that it failed. */
export async function GET() {
  const user = await getUser();
  if (!user) return Response.json({ error: 'badKey' }, { status: 401 });
  if (user.role === 'demo') return Response.json({ error: 'demo' });
  try {
    await ensureRoom();
  } catch (error) {
    if (error instanceof PhotoError) return Response.json({ error: error.code });
    throw error;
  }
  return Response.json({ error: null });
}
