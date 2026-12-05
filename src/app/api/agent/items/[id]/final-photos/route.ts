import { AGENT_ITEMS, isAgentRequest, unauthorized } from '@/lib/agent';
import { MAX_PHOTOS } from '@/lib/catalog';
import { db } from '@/lib/db';
import { addPhoto, PhotoError, removePhotos } from '@/lib/photos';

type Context = RouteContext<'/api/agent/items/[id]/final-photos'>;

async function findItem(context: Context) {
  const id = Number((await context.params).id);
  if (!Number.isInteger(id)) return null;
  return db.item.findFirst({ where: { id, ...AGENT_ITEMS }, select: { id: true } });
}

// Multipart `photo` + `thumb`. Positions follow upload order, so the first upload is the cover.
export async function POST(request: Request, context: Context) {
  if (!isAgentRequest(request)) return unauthorized();
  const item = await findItem(context);
  if (!item) return Response.json({ error: 'Not found.' }, { status: 404 });

  const count = await db.photo.count({ where: { itemId: item.id, kind: 'FINAL' } });
  if (count >= MAX_PHOTOS) return Response.json({ error: 'tooMany' }, { status: 400 });

  try {
    const form = await request.formData().catch(() => new FormData());
    const photo = await addPhoto(item.id, 'FINAL', form);
    return Response.json(photo, { status: 201 });
  } catch (error) {
    if (error instanceof PhotoError) {
      return Response.json({ error: error.code }, { status: error.status });
    }
    throw error;
  }
}

export async function DELETE(request: Request, context: Context) {
  if (!isAgentRequest(request)) return unauthorized();
  const item = await findItem(context);
  if (!item) return Response.json({ error: 'Not found.' }, { status: 404 });

  const photos = await db.photo.findMany({
    where: { itemId: item.id, kind: 'FINAL' },
    select: { id: true, pathname: true, thumbPathname: true },
  });
  await removePhotos(photos);
  return Response.json({ removed: photos.length });
}
