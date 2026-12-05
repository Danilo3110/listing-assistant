import { AGENT_ITEMS, isAgentRequest, unauthorized } from '@/lib/agent';
import { db } from '@/lib/db';
import { contentTypeOf } from '@/lib/photos';
import { getStorage } from '@/lib/storage';

// Full size redirects to a signed Blob link so large files skip the function; thumbs stream.
export async function GET(request: Request, context: RouteContext<'/api/agent/photos/[id]'>) {
  if (!isAgentRequest(request)) return unauthorized();

  const { id } = await context.params;
  const photo = await db.photo.findFirst({
    where: { id, item: AGENT_ITEMS },
    select: { pathname: true, thumbPathname: true, freedAt: true },
  });
  if (!photo) return Response.json({ error: 'Not found.' }, { status: 404 });
  const thumb = new URL(request.url).searchParams.get('size') === 'thumb';
  if (!thumb && photo.freedAt) {
    return Response.json({ error: 'Only the thumbnail is left.' }, { status: 410 });
  }

  const storage = getStorage();
  const pathname = thumb ? photo.thumbPathname : photo.pathname;
  if (!thumb) {
    const signed = await storage.signedUrl(pathname).catch(() => null);
    if (signed) return Response.redirect(signed, 302);
  }

  const file = await storage.read(pathname);
  if (!file) return Response.json({ error: 'Not found.' }, { status: 404 });
  return new Response(file.body, {
    headers: { 'Content-Type': contentTypeOf(pathname), 'Cache-Control': 'no-store' },
  });
}
