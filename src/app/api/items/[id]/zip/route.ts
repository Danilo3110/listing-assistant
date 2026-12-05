import { createHash } from 'node:crypto';
import { zipSync, type Zippable } from 'fflate';
import { db } from '@/lib/db';
import { slugify } from '@/lib/format';
import { getUser } from '@/lib/session';
import { getStorage } from '@/lib/storage';

// All listing photos in one .zip, numbered in listing order (01 is the cover).
// With Vercel Blob the zip is saved next to the photos and the browser gets a signed link to it,
// because a function response can't be larger than 4.5 MB. The same set of photos reuses the zip.
export async function GET(_request: Request, context: RouteContext<'/api/items/[id]/zip'>) {
  const user = await getUser();
  if (!user) return new Response('Unauthorized', { status: 401 });

  const id = Number((await context.params).id);
  const item = Number.isInteger(id)
    ? await db.item.findFirst({
        where: { id, userId: user.id },
        select: {
          id: true,
          name: true,
          photos: { where: { kind: 'FINAL' }, orderBy: { position: 'asc' } },
        },
      })
    : null;
  if (!item || item.photos.length === 0) return new Response('Not found', { status: 404 });

  const base = slugify(item.name, `stvar-${item.id}`);
  const storage = getStorage();
  const version = createHash('sha256')
    .update(item.photos.map((photo) => photo.pathname).join('|'))
    .digest('hex')
    .slice(0, 16);
  const zipPathname = `items/${item.id}/zip/${version}/${base}.zip`;

  const cached = await storage.signedUrl(zipPathname).catch(() => null);
  if (cached && (await storage.size(zipPathname)) !== null) return Response.redirect(cached, 302);

  const files: Zippable = {};
  for (const [index, photo] of item.photos.entries()) {
    const file = await storage.read(photo.pathname);
    if (!file) continue;
    const bytes = new Uint8Array(await new Response(file.body).arrayBuffer());
    const extension = photo.pathname.split('.').pop();
    // JPEG is already compressed, so the files are stored as they are (level 0).
    files[`${base}-${String(index + 1).padStart(2, '0')}.${extension}`] = [bytes, { level: 0 }];
  }
  const zip = zipSync(files);

  const signed = await storage.signedUrl(zipPathname).catch(() => null);
  if (signed) {
    await storage.save(zipPathname, zip, 'application/zip');
    return Response.redirect(signed, 302);
  }
  return new Response(zip, {
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="${base}.zip"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
