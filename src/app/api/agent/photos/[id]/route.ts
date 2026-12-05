import { AGENT_ITEMS, isAgentRequest, unauthorized } from '@/lib/agent';
import { db } from '@/lib/db';
import { contentTypeOf } from '@/lib/photos';
import { getStorage } from '@/lib/storage';

// The full-size original, for the processing script. With Vercel Blob it is a redirect to a
// signed link, so large originals don't pass through a function.
export async function GET(request: Request, context: RouteContext<'/api/agent/photos/[id]'>) {
  if (!isAgentRequest(request)) return unauthorized();

  const { id } = await context.params;
  const photo = await db.photo.findFirst({
    where: { id, item: AGENT_ITEMS },
    select: { pathname: true },
  });
  if (!photo) return Response.json({ error: 'Not found.' }, { status: 404 });

  const storage = getStorage();
  const signed = await storage.signedUrl(photo.pathname).catch(() => null);
  if (signed) return Response.redirect(signed, 302);

  const file = await storage.read(photo.pathname);
  if (!file) return Response.json({ error: 'Not found.' }, { status: 404 });
  return new Response(file.body, {
    headers: { 'Content-Type': contentTypeOf(photo.pathname), 'Cache-Control': 'no-store' },
  });
}
