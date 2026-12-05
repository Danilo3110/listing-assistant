import { zipSync, type Zippable } from 'fflate';
import { db } from '@/lib/db';
import { getUser } from '@/lib/session';
import { extensionOf } from '@/lib/photos';
import { getStorage } from '@/lib/storage';
import { zipBase, zipFolder, zipPathname } from '@/lib/zips';

// With Blob the zip is stored and served by signed link (function responses max out at 4.5 MB),
// so an unchanged photo set reuses it. Each account keeps only its latest zip.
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

  const base = zipBase(item);
  const storage = getStorage();
  const pathname = zipPathname(user.id, item);

  const signed = await storage.signedUrl(pathname).catch(() => null);
  if (signed && (await storage.size(pathname)) !== null) return Response.redirect(signed, 302);

  const files: Zippable = {};
  for (const [index, photo] of item.photos.entries()) {
    const source = photo.freedAt ? photo.thumbPathname : photo.pathname;
    const file = await storage.read(source);
    if (!file) continue;
    const bytes = new Uint8Array(await new Response(file.body).arrayBuffer());
    // JPEGs are already compressed: store them as is.
    files[`${base}-${String(index + 1).padStart(2, '0')}.${extensionOf(source)}`] = [
      bytes,
      { level: 0 },
    ];
  }
  const zip = zipSync(files);

  if (signed) {
    await storage.removeFolder(zipFolder(user.id));
    await storage.save(pathname, zip, 'application/zip');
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
