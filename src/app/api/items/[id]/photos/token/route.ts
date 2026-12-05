import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { MAX_PHOTOS } from '@/lib/catalog';
import { db } from '@/lib/db';
import { isUploadKey, MAX_PHOTO_BYTES, PHOTO_TYPES, PhotoError } from '@/lib/photos';
import { getUser } from '@/lib/session';
import { usesBlob } from '@/lib/storage';

// Gives the browser a short-lived token to upload one original straight to Vercel Blob, so full
// resolution photos don't have to fit in a function request. Only for the item's owner, only to
// that item's folder, only images. The upload is registered afterwards with POST .../photos.
export async function POST(
  request: Request,
  context: RouteContext<'/api/items/[id]/photos/token'>,
) {
  if (!usesBlob()) return Response.json({ error: 'Direct uploads are off.' }, { status: 404 });

  const id = Number((await context.params).id);
  const body = (await request.json()) as HandleUploadBody;

  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        const user = await getUser();
        if (!user) throw new PhotoError('badKey');
        const item = Number.isInteger(id)
          ? await db.item.findFirst({
              where: { id, userId: user.id },
              select: { _count: { select: { photos: { where: { kind: 'ORIGINAL' } } } } },
            })
          : null;
        if (!item) throw new PhotoError('badKey');
        if (item._count.photos >= MAX_PHOTOS) throw new PhotoError('tooMany');
        if (!isUploadKey(id, pathname)) throw new PhotoError('badKey');
        return {
          allowedContentTypes: PHOTO_TYPES,
          maximumSizeInBytes: MAX_PHOTO_BYTES,
          addRandomSuffix: false,
          cacheControlMaxAge: 60 * 60 * 24 * 365,
        };
      },
    });
    return Response.json(result);
  } catch (error) {
    const code = error instanceof PhotoError ? error.code : 'badKey';
    return Response.json({ error: code }, { status: 400 });
  }
}
