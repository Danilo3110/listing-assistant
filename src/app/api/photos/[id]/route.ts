import { db } from '@/lib/db';
import { slugify } from '@/lib/format';
import { contentTypeOf } from '@/lib/photos';
import { getUser } from '@/lib/session';
import { getStorage } from '@/lib/storage';

// Photos are private: only the owner of the item gets them.
// - ?size=thumb: the small copy, streamed through the app.
// - full size: a redirect to a signed link that works for a few minutes (Vercel Blob), so large
//   originals never pass through a function. Locally the file is streamed.
// - ?download=1: streamed with a file name, so the browser saves it.
export async function GET(request: Request, context: RouteContext<'/api/photos/[id]'>) {
  const user = await getUser();
  if (!user) return new Response('Unauthorized', { status: 401 });

  const { id } = await context.params;
  const photo = await db.photo.findFirst({
    where: { id, item: { userId: user.id } },
    select: {
      pathname: true,
      thumbPathname: true,
      kind: true,
      position: true,
      item: { select: { name: true, id: true } },
    },
  });
  if (!photo) return new Response('Not found', { status: 404 });

  const params = new URL(request.url).searchParams;
  const thumb = params.get('size') === 'thumb';
  const download = params.get('download') === '1';
  const pathname = thumb ? photo.thumbPathname : photo.pathname;
  const storage = getStorage();

  if (!thumb && !download) {
    const signed = await storage.signedUrl(pathname).catch(() => null);
    if (signed) {
      return new Response(null, {
        status: 302,
        headers: { Location: signed, 'Cache-Control': 'private, no-store' },
      });
    }
  }

  const file = await storage.read(pathname);
  if (!file) return new Response('Not found', { status: 404 });

  const headers = new Headers({
    'Content-Type': contentTypeOf(pathname),
    // The file behind a photo id never changes, but it is personal: only the browser may keep it.
    'Cache-Control': 'private, max-age=31536000, immutable',
  });
  if (file.size !== null) headers.set('Content-Length', String(file.size));
  if (download) {
    const base = slugify(photo.item.name, `stvar-${photo.item.id}`);
    const suffix = photo.kind === 'FINAL' ? '' : '-original';
    const extension = pathname.split('.').pop();
    const name = `${base}${suffix}-${String(photo.position).padStart(2, '0')}.${extension}`;
    headers.set('Content-Disposition', `attachment; filename="${name}"`);
  }
  return new Response(file.body, { headers });
}
