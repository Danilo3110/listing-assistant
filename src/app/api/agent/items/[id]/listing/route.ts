import { AGENT_ITEMS, isAgentRequest, listingSchema, unauthorized } from '@/lib/agent';
import { db } from '@/lib/db';

// Saves the written listing and moves a waiting item to READY. Items already on the market keep
// their status.
export async function PUT(
  request: Request,
  context: RouteContext<'/api/agent/items/[id]/listing'>,
) {
  if (!isAgentRequest(request)) return unauthorized();

  const id = Number((await context.params).id);
  const item = Number.isInteger(id)
    ? await db.item.findFirst({
        where: { id, ...AGENT_ITEMS },
        select: { id: true, status: true },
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
    // The latest text is the agent's now. It builds on the owner's wording when there was some.
    ownerEdited: false,
  };

  await db.$transaction([
    db.listing.upsert({ where: { itemId: id }, create: { itemId: id, ...data }, update: data }),
    db.item.update({
      where: { id },
      data: { status: item.status === 'WAITING' ? 'READY' : item.status, listingOutdated: false },
    }),
  ]);
  return Response.json({ ok: true });
}
