import {
  AGENT_SOURCE,
  isAgentRequest,
  listingSchema,
  sourceVersion,
  unauthorized,
} from '@/lib/agent';
import {
  changedSincePull,
  findAgentItem,
  lockItem,
  missingVersion,
  pulledVersion,
} from '@/lib/agent-items';
import { db } from '@/lib/db';

// ?source=<sourceVersion from the pull>. If the owner changed the item or its listing since, nothing
// is saved: their edit wins and the agent pulls again.
export async function PUT(
  request: Request,
  context: RouteContext<'/api/agent/items/[id]/listing'>,
) {
  if (!isAgentRequest(request)) return unauthorized();
  const pulled = pulledVersion(request);
  if (!pulled) return missingVersion();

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

  const outcome = await db.$transaction(async (tx) => {
    await lockItem(tx, context.params);
    const item = await findAgentItem(
      context.params,
      { ...AGENT_SOURCE, id: true, status: true },
      tx,
    );
    if (!item) return 'missing' as const;
    if (sourceVersion(item) !== pulled) return 'changed' as const;

    await tx.listing.upsert({
      where: { itemId: item.id },
      create: { itemId: item.id, ...data },
      update: data,
    });
    const saved = await tx.item.update({
      where: { id: item.id },
      data: { status: item.status === 'WAITING' ? 'READY' : item.status, listingOutdated: false },
      select: AGENT_SOURCE,
    });
    return { version: sourceVersion(saved) };
  });

  if (outcome === 'missing') return Response.json({ error: 'Not found.' }, { status: 404 });
  if (outcome === 'changed') return changedSincePull();
  return Response.json({ ok: true, sourceVersion: outcome.version });
}
