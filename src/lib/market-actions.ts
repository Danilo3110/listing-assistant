'use server';

import { revalidatePath } from 'next/cache';
import { db } from './db';
import { parseLink } from './item';
import {
  checkEvent,
  isPlatform,
  sortEvents,
  soldFields,
  statusBeforeMarket,
  statusFromEvents,
  today,
  type EventInput,
  type MarketErrorCode,
  type MarketEvent,
} from './market';
import { requireUser } from './session';

// Steps on the market: posted, price cuts, pauses, sold. Like every Server Action, each one checks
// the session and that the item belongs to the signed-in user.

export type MarketResult = { ok: true } | { ok: false; error: MarketErrorCode };

const MAX_POSTINGS = 8;

async function marketItem(id: number) {
  const user = await requireUser();
  const item = await db.item.findFirst({
    where: { id, userId: user.id },
    select: {
      id: true,
      status: true,
      listingOutdated: true,
      listing: { select: { price: true } },
      events: { select: { id: true, type: true, date: true, price: true } },
      postings: { select: { id: true, platform: true } },
    },
  });
  if (!item) throw new Error('Item not found');
  return item;
}

/** The item's status and sale after its events changed. */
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

/** Records a step with the day the owner gave (today by default) and moves the status along. */
export async function recordEvent(itemId: number, input: EventInput): Promise<MarketResult> {
  const item = await marketItem(itemId);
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

  await db.$transaction([
    db.itemEvent.create({ data: { itemId, ...event } }),
    db.posting.createMany({ data: newPostings.map((posting) => ({ itemId, ...posting })) }),
    db.item.update({ where: { id: itemId }, data: itemFields(item, [...item.events, event]) }),
  ]);
  refresh();
  return { ok: true };
}

/** Takes back the last step, e.g. "sold" tapped by mistake. */
export async function undoLastEvent(itemId: number): Promise<MarketResult> {
  const item = await marketItem(itemId);
  const last = sortEvents(item.events).at(-1);
  if (!last) return { ok: false, error: 'unknown' };
  const events = item.events.filter((event) => event.id !== last.id);

  await db.$transaction([
    db.itemEvent.delete({ where: { id: last.id } }),
    // Not posted after all: the places it was "posted" on go too.
    ...(events.length === 0 ? [db.posting.deleteMany({ where: { itemId } })] : []),
    db.item.update({ where: { id: itemId }, data: itemFields(item, events) }),
  ]);
  refresh();
  return { ok: true };
}

/** A written listing that isn't posted yet goes back to the queue, to be processed again. */
export async function reprocess(itemId: number): Promise<MarketResult> {
  const item = await marketItem(itemId);
  if (item.status !== 'READY') return { ok: false, error: 'unknown' };
  await db.item.update({ where: { id: itemId }, data: { status: 'WAITING' } });
  refresh();
  return { ok: true };
}

/** Adds a place the item is advertised on, or changes the link of one (with `id`). */
export async function savePosting(
  itemId: number,
  input: { id?: number; platform: string; url: string },
): Promise<MarketResult> {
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
  await marketItem(itemId);
  await db.posting.deleteMany({ where: { id: postingId, itemId } });
  refresh();
  return { ok: true };
}
