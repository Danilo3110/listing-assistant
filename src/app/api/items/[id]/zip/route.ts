import { createHash } from 'node:crypto';
import { zipSync, type Zippable } from 'fflate';
import { db } from '@/lib/db';
import { slugify } from '@/lib/format';
import { getUser } from '@/lib/session';
import { getStorage } from '@/lib/storage';

// With Blob the zip is stored and served by signed link (function responses max out at 4.5 MB),
// keyed by the photo set so an unchanged set reuses it. Each account keeps only its latest zip.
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
  const folder = `zips/${user.id}/`;
  const zipPathname = `${folder}${item.id}-${version}/${base}.zip`;

  const signed = await storage.signedUrl(zipPathname).catch(() => null);
  if (signed && (await storage.size(zipPathname)) !== null) return Response.redirect(signed, 302);

  const files: Zippable = {};
  for (const [index, photo] of item.photos.entries()) {
    const pathname = photo.freedAt ? photo.thumbPathname : photo.pathname;
    const file = await storage.read(pathname);
    if (!file) continue;
    const bytes = new Uint8Array(await new Response(file.body).arrayBuffer());
    const extension = pathname.split('.').pop();
    // JPEGs are already compressed: store them as is.
    files[`${base}-${String(index + 1).padStart(2, '0')}.${extension}`] = [bytes, { level: 0 }];
  }
  const zip = zipSync(files);

  if (signed) {
    await storage.removeFolder(folder);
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
