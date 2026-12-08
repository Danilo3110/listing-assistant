import { z } from 'zod';
import type { EventType, ItemStatus, Platform } from '@/generated/prisma/enums';
import { parseLink, parsePrice } from './item';

// Market events are the source of truth: status, current price and days on sale derive from
// them, so undo just deletes the last event. No server imports: Client Components use this too.

export type MarketEvent = { type: EventType; date: Date; price: number | null };

export const PLATFORM_KEYS: [Platform, ...Platform[]] = [
  'KUPUJEMPRODAJEM',
  'FACEBOOK',
  'INSTAGRAM',
  'OTHER',
];

/** PRICE is left out on purpose: it keeps the current status. */
const STATUS_AFTER: Partial<Record<EventType, ItemStatus>> = {
  POSTED: 'POSTED',
  RESUMED: 'POSTED',
  PAUSED: 'PAUSED',
  REMOVED: 'REMOVED',
  SOLD: 'SOLD',
};

/** Events allowed from each status. */
const NEXT: Record<ItemStatus, EventType[]> = {
  WAITING: ['POSTED', 'SOLD'],
  READY: ['POSTED', 'SOLD'],
  POSTED: ['PRICE', 'PAUSED', 'REMOVED', 'SOLD'],
  PAUSED: ['RESUMED', 'PRICE', 'REMOVED', 'SOLD'],
  REMOVED: ['RESUMED', 'SOLD'],
  SOLD: [],
};

export function nextEvents(status: ItemStatus, hasListing: boolean) {
  // POSTED needs a listing.
  return NEXT[status].filter((type) => type !== 'POSTED' || hasListing);
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** By day, then by id (recording order) within a day. */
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

export function statusBeforeMarket(item: { listingOutdated: boolean; hasListing: boolean }) {
  return item.hasListing && !item.listingOutdated ? 'READY' : 'WAITING';
}

/** The first asking price, or the listing's price if never posted. */
export function firstPrice(events: MarketEvent[], listingPrice: number | null) {
  return sortEvents(events).find((event) => event.type === 'POSTED')?.price ?? listingPrice;
}

/** The last POSTED or PRICE price, else the listing's price. */
export function currentPrice(events: MarketEvent[], listingPrice: number | null) {
  const priced = sortEvents(events).filter(
    (event) => (event.type === 'POSTED' || event.type === 'PRICE') && event.price !== null,
  );
  return priced.at(-1)?.price ?? listingPrice;
}

/** The day of the last status-changing event. */
export function statusSince(events: MarketEvent[]) {
  return sortEvents(events).findLast((event) => STATUS_AFTER[event.type])?.date ?? null;
}

export function firstDate(events: MarketEvent[], type: EventType) {
  return sortEvents(events).find((event) => event.type === type)?.date ?? null;
}

/** Whole calendar days (UTC), never negative. */
export function daysBetween(from: Date, to: Date) {
  return Math.max(0, Math.round((startOfDay(to) - startOfDay(from)) / DAY_MS));
}

function startOfDay(date: Date) {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

/**
 * Days actually on sale, without pauses and removals; counts up to `today` while still on sale.
 * Null if never posted.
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

/** Today's date in Europe/Belgrade, at UTC midnight like stored days. */
export function today(now = new Date()) {
  const day = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Belgrade',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  return new Date(`${day}T00:00:00Z`);
}

/** "2026-12-05" -> UTC midnight. Null for impossible dates like "2026-02-30". */
export function parseDay(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date;
}

/** A stored day as "2026-12-05", for date inputs. */
export function dayValue(date: Date) {
  return date.toISOString().slice(0, 10);
}

export type MarketErrorCode = 'unknown' | 'notWritten' | 'price' | 'samePrice' | 'date' | 'link';

/** Raw form values from the item page, as typed. */
export type EventInput = {
  type: string;
  date: string;
  price?: string;
  postings?: { platform: string; url: string }[];
  /** SOLD: where the buyer found it; empty if the owner doesn't say. */
  platform?: string;
};

const eventInputSchema = z.object({
  type: z.string().max(20),
  date: z.string().max(20),
  price: z.string().max(40).optional(),
  postings: z
    .array(z.object({ platform: z.string().max(40), url: z.string().max(2000) }))
    .max(20)
    .optional(),
  platform: z.string().max(40).optional(),
});

/** The item page's values as a Server Action received them, or null if they aren't. */
export function readEventInput(value: unknown): EventInput | null {
  const result = eventInputSchema.safeParse(value);
  return result.success ? result.data : null;
}

const postingInputSchema = z.object({
  id: z.int().positive().optional(),
  platform: z.string().max(40),
  url: z.string().max(2000),
});

export type PostingInput = z.infer<typeof postingInputSchema>;

export function readPostingInput(value: unknown): PostingInput | null {
  const result = postingInputSchema.safeParse(value);
  return result.success ? result.data : null;
}

export type EventContext = {
  status: ItemStatus;
  hasListing: boolean;
  listingPrice: number | null;
  events: MarketEvent[];
  today: Date;
};

export type CheckedEvent = MarketEvent & {
  platform: Platform | null;
  postings: { platform: Platform; url: string | null }[];
};

/** "8.500 din" -> 8500. Empty is null. */
export function parseAmount(value: string | undefined) {
  return parsePrice(value ?? '');
}

export function isPlatform(value: unknown): value is Platform {
  return PLATFORM_KEYS.includes(value as Platform);
}

/**
 * A step must be allowed from the current status, dated between the last event and today, and
 * carry a sensible price.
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

  let platform: Platform | null = null;
  if (type === 'SOLD' && input.platform) {
    if (!isPlatform(input.platform)) return { data: null, error: 'unknown' };
    platform = input.platform;
  }

  return { data: { type, date, price, platform, postings }, error: null };
}

/** Copied onto the item so lists and totals don't need the events. */
export function soldFields(events: MarketEvent[]) {
  const sold = events.find((event) => event.type === 'SOLD');
  return { soldPrice: sold?.price ?? null, soldAt: sold?.date ?? null };
}
