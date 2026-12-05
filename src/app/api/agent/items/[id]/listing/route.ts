import { AGENT_ITEMS, isAgentRequest, listingSchema, unauthorized } from '@/lib/agent';
import { db } from '@/lib/db';

export async function PUT(
  request: Request,
  context: RouteContext<'/api/agent/items/[id]/listing'>,
) {
  if (!isAgentRequest(request)) return unauthorized();

  const id = Number((await context.params).id);
  const item = Number.isInteger(id)
    ? await db.item.findFirst({
        where: { id, ...AGENT_ITEMS },
        select: { id: true, status: true, updatedAt: true },
      })
    : null;
  if (!item) return Response.json({ error: 'Not found.' }, { status: 404 });

  const result = listingSchema.safeParse(await request.json().catch(() => null));
  if (!result.success) {
    return Response.json(
      { error: 'Invalid listing.', issues: result.error.issues },
      { status: 400 },
    );
  }
  const { priceNote, productName, productUrl, kpCategory, ...rest } = result.data;
  const data = {
    ...rest,
    priceNote: priceNote ?? null,
    productName: productName ?? null,
    productUrl: productUrl ?? null,
    kpCategory: kpCategory ?? null,
    // The text is the agent's now, even when it builds on the owner's edits.
    ownerEdited: false,
  };

  // The item's updatedAt from the pull. If the owner edited the item since, the listing is saved
  // but the item stays waiting, so the new details get processed too.
  const pulled = new URL(request.url).searchParams.get('updatedAt');
  const outdated = pulled !== null && new Date(pulled).getTime() !== item.updatedAt.getTime();

  const [, updated] = await db.$transaction([
    db.listing.upsert({ where: { itemId: id }, create: { itemId: id, ...data }, update: data }),
    db.item.update({
      where: { id },
      data: outdated
        ? { listingOutdated: true }
        : { status: item.status === 'WAITING' ? 'READY' : item.status, listingOutdated: false },
      select: { updatedAt: true },
    }),
  ]);
  return Response.json({ ok: true, outdated, updatedAt: updated.updatedAt });
}
