import { z } from 'zod';
import { AGENT_ITEMS, isAgentRequest, unauthorized } from '@/lib/agent';
import { db } from '@/lib/db';

const extension = (pathname: string) => pathname.split('.').pop() ?? 'jpg';

// Data for `npm run agent -- backup`; the photo files come from /api/agent/photos/[id].
export async function GET(request: Request) {
  if (!isAgentRequest(request)) return unauthorized();

  const [owner, items] = await Promise.all([
    db.user.findFirst({
      where: AGENT_ITEMS.user,
      select: { settings: { omit: { userId: true } } },
    }),
    db.item.findMany({
      where: AGENT_ITEMS,
      orderBy: { id: 'asc' },
      omit: { userId: true },
      include: {
        listing: { omit: { itemId: true } },
        events: { orderBy: [{ date: 'asc' }, { id: 'asc' }], omit: { itemId: true } },
        postings: { orderBy: { createdAt: 'asc' }, omit: { itemId: true } },
        photos: { orderBy: [{ kind: 'asc' }, { position: 'asc' }], omit: { itemId: true } },
      },
    }),
  ]);

  return Response.json({
    exportedAt: new Date(),
    settings: owner?.settings ?? null,
    items: items.map((item) => ({
      ...item,
      // Storage keys stay on the server; the script only needs the file types.
      photos: item.photos.map(({ pathname, thumbPathname, ...photo }) => ({
        ...photo,
        extension: extension(pathname),
        thumbExtension: extension(thumbPathname),
      })),
    })),
  });
}

const markSchema = z.object({ photoIds: z.array(z.string().min(1).max(64)).max(5000) });

// Marks photos as saved locally, which lets "free space" delete their full size.
export async function POST(request: Request) {
  if (!isAgentRequest(request)) return unauthorized();
  const parsed = markSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: 'Invalid photo ids.' }, { status: 400 });

  const { count } = await db.photo.updateMany({
    where: { id: { in: parsed.data.photoIds }, item: AGENT_ITEMS, backedUpAt: null },
    data: { backedUpAt: new Date() },
  });
  return Response.json({ marked: count });
}
