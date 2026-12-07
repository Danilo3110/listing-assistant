import { AGENT_SOURCE, isAgentRequest, sourceVersion, unauthorized } from '@/lib/agent';
import { changedSincePull, findAgentItem, missingVersion, pulledVersion } from '@/lib/agent-items';
import { MAX_PHOTOS } from '@/lib/catalog';
import { db } from '@/lib/db';
import { addPhoto, PhotoError, removePhotos } from '@/lib/photos';

type Context = RouteContext<'/api/agent/items/[id]/final-photos'>;

// Multipart `photo` + `thumb`. Positions follow upload order, so the first upload is the cover.
// ?source as for DELETE: an item edited halfway through a push takes no more photos.
export async function POST(request: Request, context: Context) {
  if (!isAgentRequest(request)) return unauthorized();
  const pulled = pulledVersion(request);
  if (!pulled) return missingVersion();
  const item = await findAgentItem(context.params, { ...AGENT_SOURCE, id: true });
  if (!item) return Response.json({ error: 'Not found.' }, { status: 404 });
  if (sourceVersion(item) !== pulled) return changedSincePull();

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

// ?source=<sourceVersion from the pull>: an item changed since keeps its photos.
export async function DELETE(request: Request, context: Context) {
  if (!isAgentRequest(request)) return unauthorized();
  const pulled = pulledVersion(request);
  if (!pulled) return missingVersion();
  const item = await findAgentItem(context.params, {
    ...AGENT_SOURCE,
    id: true,
    photos: {
      orderBy: { position: 'asc' },
      select: { id: true, pathname: true, thumbPathname: true, kind: true },
    },
  });
  if (!item) return Response.json({ error: 'Not found.' }, { status: 404 });

  const originals = item.photos.filter((photo) => photo.kind === 'ORIGINAL');
  if (sourceVersion({ ...item, photos: originals }) !== pulled) return changedSincePull();
  const finals = item.photos.filter((photo) => photo.kind === 'FINAL');
  await removePhotos(finals);
  return Response.json({ removed: finals.length });
}
