import { db } from '@/lib/db';
import { addPhoto, PhotoError } from '@/lib/photos';
import { getUser } from '@/lib/session';

// One photo per request (the full size and a small copy), so each request stays far below the
// 4.5 MB body limit of Vercel functions. The browser resizes photos before sending them.
export async function POST(request: Request, context: RouteContext<'/api/items/[id]/photos'>) {
  const user = await getUser();
  if (!user) return Response.json({ error: 'Prijavi se ponovo.' }, { status: 401 });

  const id = Number((await context.params).id);
  const item = Number.isInteger(id)
    ? await db.item.findFirst({ where: { id, userId: user.id }, select: { id: true } })
    : null;
  if (!item) return Response.json({ error: 'Stvar ne postoji.' }, { status: 404 });

  try {
    const photo = await addPhoto(item.id, 'ORIGINAL', await request.formData());
    return Response.json(photo, { status: 201 });
  } catch (error) {
    if (error instanceof PhotoError) {
      return Response.json({ error: error.code }, { status: error.status });
    }
    throw error;
  }
}
