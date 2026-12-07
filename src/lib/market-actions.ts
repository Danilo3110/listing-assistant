'use server';

import { revalidatePath } from 'next/cache';
import type { Prisma } from '@/generated/prisma/client';
import { isId } from './action-input';
import { db } from './db';
import { parseLink } from './item';
import {
  checkEvent,
  isPlatform,
  readEventInput,
  readPostingInput,
  sortEvents,
  soldFields,
  statusBeforeMarket,
  statusFromEvents,
  today,
  type EventInput,
  type MarketErrorCode,
  type MarketEvent,
  type PostingInput,
} from './market';
import { requireUser } from './session';

export type MarketResult = { ok: true } | { ok: false; error: MarketErrorCode };

const MAX_POSTINGS = 8;

const MARKET_ITEM = {
  id: true,
  status: true,
  listingOutdated: true,
  listing: { select: { price: true } },
  events: { select: { id: true, type: true, date: true, price: true } },
  postings: { select: { id: true, platform: true } },
} satisfies Prisma.ItemSelect;

async function findMarketItem(client: Prisma.TransactionClient, id: number, userId: string) {
  if (!isId(id)) throw new Error('Item not found');
  const item = await client.item.findFirst({ where: { id, userId }, select: MARKET_ITEM });
  if (!item) throw new Error('Item not found');
  return item;
}

async function marketItem(id: number) {
  const user = await requireUser();
  return findMarketItem(db, id, user.id);
}

/**
 * Runs a step with the item's row locked and its events read inside the lock, so the same step
 * sent from two tabs (or a double undo) is checked against what the first one saved.
 */
async function withLockedItem(
  id: number,
  step: (
    tx: Prisma.TransactionClient,
    item: Awaited<ReturnType<typeof findMarketItem>>,
  ) => Promise<MarketResult>,
) {
  const user = await requireUser();
  const result = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Item" WHERE id = ${id} AND "userId" = ${user.id} FOR UPDATE`;
    return step(tx, await findMarketItem(tx, id, user.id));
  });
  if (result.ok) refresh();
  return result;
}

/** Status and sale fields derived from the events. */
function itemFields(
  item: { listingOutdated: boolean; listing: { price: number } | null },
  events: MarketEvent[],
) {
  const before = statusBeforeMarket({
    listingOutdated: item.listingOutdated,
    hasListing: item.listing !== null,
  });
  return { status: statusFromEvents(events, before), ...soldFields(events) };
}

function refresh() {
  revalidatePath('/items', 'layout');
  revalidatePath('/analytics');
}

export async function recordEvent(itemId: number, values: EventInput): Promise<MarketResult> {
  const input = readEventInput(values);
  if (!input) return { ok: false, error: 'unknown' };
  return withLockedItem(itemId, async (tx, item) => {
    const { data, error } = checkEvent(input, {
      status: item.status,
      hasListing: item.listing !== null,
      listingPrice: item.listing?.price ?? null,
      events: item.events,
      today: today(),
    });
    if (!data) return { ok: false, error };

    const { postings, ...event } = data;
    const newPostings = postings
      .filter((posting) => !item.postings.some((other) => other.platform === posting.platform))
      .slice(0, Math.max(0, MAX_POSTINGS - item.postings.length));

    await tx.itemEvent.create({ data: { itemId, ...event } });
    await tx.posting.createMany({ data: newPostings.map((posting) => ({ itemId, ...posting })) });
    await tx.item.update({
      where: { id: itemId },
      data: itemFields(item, [...item.events, event]),
    });
    return { ok: true };
  });
}

/** Takes back the last step, e.g. "sold" tapped by mistake. */
export async function undoLastEvent(itemId: number): Promise<MarketResult> {
  return withLockedItem(itemId, async (tx, item) => {
    const last = sortEvents(item.events).at(-1);
    if (!last) return { ok: false, error: 'unknown' };
    const events = item.events.filter((event) => event.id !== last.id);

    await tx.itemEvent.delete({ where: { id: last.id } });
    // Never posted after all: drop its postings too.
    if (events.length === 0) await tx.posting.deleteMany({ where: { itemId } });
    await tx.item.update({ where: { id: itemId }, data: itemFields(item, events) });
    return { ok: true };
  });
}

/** Sends a READY listing back to the agent's queue. */
export async function reprocess(itemId: number): Promise<MarketResult> {
  return withLockedItem(itemId, async (tx, item) => {
    if (item.status !== 'READY') return { ok: false, error: 'unknown' };
    await tx.item.update({ where: { id: itemId }, data: { status: 'WAITING' } });
    return { ok: true };
  });
}

/** Adds a posting, or updates the URL of posting `id`. */
export async function savePosting(itemId: number, values: PostingInput): Promise<MarketResult> {
  const input = readPostingInput(values);
  if (!input) return { ok: false, error: 'unknown' };
  const item = await marketItem(itemId);
  const url = parseLink(input.url);
  if (url === 'invalid') return { ok: false, error: 'link' };

  if (input.id !== undefined) {
    const { count } = await db.posting.updateMany({
      where: { id: input.id, itemId },
      data: { url },
    });
    if (count === 0) return { ok: false, error: 'unknown' };
  } else {
    if (!isPlatform(input.platform) || item.postings.length >= MAX_POSTINGS) {
      return { ok: false, error: 'unknown' };
    }
    await db.posting.create({ data: { itemId, platform: input.platform, url } });
  }
  refresh();
  return { ok: true };
}

export async function removePosting(itemId: number, postingId: number): Promise<MarketResult> {
  if (!isId(postingId)) return { ok: false, error: 'unknown' };
  await marketItem(itemId);
  await db.posting.deleteMany({ where: { id: postingId, itemId } });
  refresh();
  return { ok: true };
}
