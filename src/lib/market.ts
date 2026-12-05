import type { EventType, ItemStatus, Platform } from '@/generated/prisma/enums';
import { parseLink } from './item';

// What happens to an item once it's on the market: posted, price cuts, pauses, sold. Each step is
// an event with the day the owner gives. The item's status, its current price and its days on
// sale all follow from the events, so undoing a step is just deleting the last event.
// No server imports: the item page and the analytics use these too.

export type MarketEvent = { type: EventType; date: Date; price: number | null };

export const PLATFORM_KEYS: [Platform, ...Platform[]] = [
  'KUPUJEMPRODAJEM',
  'FACEBOOK',
  'INSTAGRAM',
  'OTHER',
];

/** The status after each kind of event. A price change keeps the status it had. */
const STATUS_AFTER: Partial<Record<EventType, ItemStatus>> = {
  POSTED: 'POSTED',
  RESUMED: 'POSTED',
  PAUSED: 'PAUSED',
  REMOVED: 'REMOVED',
  SOLD: 'SOLD',
};

/** Which events can follow each status. */
const NEXT: Record<ItemStatus, EventType[]> = {
  WAITING: ['POSTED', 'SOLD'],
  READY: ['POSTED', 'SOLD'],
  POSTED: ['PRICE', 'PAUSED', 'REMOVED', 'SOLD'],
  PAUSED: ['RESUMED', 'PRICE', 'REMOVED', 'SOLD'],
  REMOVED: ['RESUMED', 'SOLD'],
  SOLD: [],
};

export function nextEvents(status: ItemStatus, hasListing: boolean) {
  // Posting needs a listing to post, written by the agent or by the owner.
  return NEXT[status].filter((type) => type !== 'POSTED' || hasListing);
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Events in the order they happened: by day, then in the order they were recorded. */
export function sortEvents<T extends MarketEvent & { id?: number }>(events: T[]) {
  return [...events].sort(
    (a, b) => a.date.getTime() - b.date.getTime() || (a.id ?? 0) - (b.id ?? 0),
  );
}

/** The status the events lead to, or `before` (WAITING or READY) when there are none. */
export function statusFromEvents(events: MarketEvent[], before: ItemStatus): ItemStatus {
  let status = before;
  for (const event of sortEvents(events)) status = STATUS_AFTER[event.type] ?? status;
  return status;
}

/** The status an item has before it reaches the market, from its listing. */
export function statusBeforeMarket(item: { listingOutdated: boolean; hasListing: boolean }) {
  return item.hasListing && !item.listingOutdated ? 'READY' : 'WAITING';
}

/** The price it was first offered at, or the listing's price when it wasn't posted. */
export function firstPrice(events: MarketEvent[], listingPrice: number | null) {
  return sortEvents(events).find((event) => event.type === 'POSTED')?.price ?? listingPrice;
}

/** The asking price now: the last price set by posting it or by a price change. */
export function currentPrice(events: MarketEvent[], listingPrice: number | null) {
  const priced = sortEvents(events).filter(
    (event) => (event.type === 'POSTED' || event.type === 'PRICE') && event.price !== null,
  );
  return priced.at(-1)?.price ?? listingPrice;
}

export function firstDate(events: MarketEvent[], type: EventType) {
  return sortEvents(events).find((event) => event.type === type)?.date ?? null;
}

/** Whole days between two days. */
export function daysBetween(from: Date, to: Date) {
  return Math.max(0, Math.round((startOfDay(to) - startOfDay(from)) / DAY_MS));
}

function startOfDay(date: Date) {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

/**
 * Days the item was actually on sale: from posting to the sale, without pauses and the time it
 * was taken down. Still on sale: counted up to `today`. Null when it was never posted.
 */
export function daysOnSale(events: MarketEvent[], today: Date) {
  let total = 0;
  let since: Date | null = null;
  let posted = false;
  for (const event of sortEvents(events)) {
    if ((event.type === 'POSTED' || event.type === 'RESUMED') && !since) {
      since = event.date;
      posted = true;
    } else if (event.type === 'PAUSED' || event.type === 'REMOVED' || event.type === 'SOLD') {
      if (since) total += daysBetween(since, event.date);
      since = null;
    }
  }
  if (since) total += daysBetween(since, today);
  return posted ? total : null;
}

/** Today as a calendar day in Serbia, where the owner is, at midnight UTC like stored dates. */
export function today(now = new Date()) {
  const day = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Belgrade',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  return new Date(`${day}T00:00:00Z`);
}

/** "2026-12-05" from a date input, as a stored day. Null when it isn't a real date. */
export function parseDay(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date;
}

/** A stored day as a date input wants it: "2026-12-05". */
export function dayValue(date: Date) {
  return date.toISOString().slice(0, 10);
}

/** Why a step was refused. The item page shows it in the owner's language. */
export type MarketErrorCode = 'unknown' | 'notWritten' | 'price' | 'samePrice' | 'date' | 'link';

/** What the owner sends from the item page: the values of the step's form, as typed. */
export type EventInput = {
  type: string;
  date: string;
  price?: string;
  postings?: { platform: string; url: string }[];
};

export type EventContext = {
  status: ItemStatus;
  hasListing: boolean;
  listingPrice: number | null;
  events: MarketEvent[];
  today: Date;
};

export type CheckedEvent = MarketEvent & { postings: { platform: Platform; url: string | null }[] };

const MAX_PRICE = 10_000_000;

/** "8.500 din" -> 8500. Empty is null. */
export function parseAmount(value: string | undefined): number | null | 'invalid' {
  const text = (value ?? '').replace(/din\.?|rsd/gi, '').replace(/[\s.]/g, '');
  if (!text) return null;
  if (!/^\d+$/.test(text)) return 'invalid';
  const amount = Number(text);
  return amount >= 1 && amount <= MAX_PRICE ? amount : 'invalid';
}

export function isPlatform(value: unknown): value is Platform {
  return PLATFORM_KEYS.includes(value as Platform);
}

/**
 * Checks a step before it's saved: it has to be possible from the current status, its day can't
 * be in the future or before the step before it, and the prices have to make sense.
 */
export function checkEvent(
  input: EventInput,
  context: EventContext,
): { data: CheckedEvent; error: null } | { data: null; error: MarketErrorCode } {
  const type = input.type as EventType;
  if (type === 'POSTED' && !context.hasListing && NEXT[context.status].includes('POSTED')) {
    return { data: null, error: 'notWritten' };
  }
  if (!nextEvents(context.status, context.hasListing).includes(type)) {
    return { data: null, error: 'unknown' };
  }

  const date = parseDay(input.date);
  const last = sortEvents(context.events).at(-1);
  if (!date || date > context.today || (last && date < last.date)) {
    return { data: null, error: 'date' };
  }

  const amount = parseAmount(input.price);
  if (amount === 'invalid') return { data: null, error: 'price' };
  let price: number | null = null;
  if (type === 'POSTED') price = amount ?? context.listingPrice;
  else if (type === 'SOLD') price = amount;
  else if (type === 'PRICE') {
    if (amount === null) return { data: null, error: 'price' };
    if (amount === currentPrice(context.events, context.listingPrice)) {
      return { data: null, error: 'samePrice' };
    }
    price = amount;
  }

  const postings: CheckedEvent['postings'] = [];
  if (type === 'POSTED') {
    for (const posting of input.postings ?? []) {
      if (!isPlatform(posting.platform)) return { data: null, error: 'unknown' };
      if (postings.some((other) => other.platform === posting.platform)) continue;
      const url = parseLink(posting.url);
      if (url === 'invalid') return { data: null, error: 'link' };
      postings.push({ platform: posting.platform, url });
    }
  }

  return { data: { type, date, price, postings }, error: null };
}

/** The sale's price and day, kept on the item too so lists and totals don't need the events. */
export function soldFields(events: MarketEvent[]) {
  const sold = events.find((event) => event.type === 'SOLD');
  return { soldPrice: sold?.price ?? null, soldAt: sold?.date ?? null };
}
