import type { Prisma } from '@/generated/prisma/client';
import { AGENT_ITEMS } from './agent';
import { db } from './db';

/** The owner's item for an agent route's [id], with the given fields; null when there's none. */
export async function findAgentItem<S extends Prisma.ItemSelect>(
  params: Promise<{ id: string }>,
  select: S,
  client: Prisma.TransactionClient = db,
) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) return null;
  return client.item.findFirst({ where: { id, ...AGENT_ITEMS }, select });
}

/** Locks the item's row until the transaction ends: an edit in the app waits for it. */
export async function lockItem(tx: Prisma.TransactionClient, params: Promise<{ id: string }>) {
  const id = Number((await params).id);
  if (Number.isInteger(id)) await tx.$queryRaw`SELECT id FROM "Item" WHERE id = ${id} FOR UPDATE`;
}

/** The ?source fingerprint the agent got at pull time. */
export function pulledVersion(request: Request) {
  return new URL(request.url).searchParams.get('source');
}

export function missingVersion() {
  return Response.json(
    { error: 'No sourceVersion: pull the item again with the current script.' },
    { status: 400 },
  );
}

export function changedSincePull() {
  return Response.json({ error: 'The item changed in the app after the pull.' }, { status: 409 });
}
