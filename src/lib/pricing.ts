import { currentPrice, sortEvents, daysBetween, type MarketEvent } from './market';

// When an ad has sat at one price for a while, a lower one usually sells it. No server imports:
// the item page's Client Components use this too.

/** Days on sale at the same price before a lower one is suggested. */
export const CUT_AFTER_DAYS = 14;

/** How much lower, before rounding down to a round price. */
const CUT = 0.1;

/** Round steps buyers see in ads: 2.300, 6.500, 24.000. */
function step(price: number) {
  return price < 3000 ? 100 : price < 20000 ? 500 : 1000;
}

/**
 * Days on sale since the price last changed (or since posting), without pauses and removals.
 * Null if never posted.
 */
export function daysAtPrice(events: MarketEvent[], today: Date) {
  let total = 0;
  let since: Date | null = null;
  let posted = false;
  for (const event of sortEvents(events)) {
    if (event.type === 'POSTED' || event.type === 'RESUMED') {
      since ??= event.date;
      posted = true;
    } else if (event.type === 'PRICE') {
      total = 0;
      if (since) since = event.date;
    } else if (since) {
      total += daysBetween(since, event.date);
      since = null;
    }
  }
  if (since) total += daysBetween(since, today);
  return posted ? total : null;
}

export type PriceCut = { price: number; days: number };

/**
 * A lower price for an ad on sale for CUT_AFTER_DAYS at one price: about 10% off, rounded down,
 * and never under the owner's lowest price. Null when it isn't time yet or there's no room.
 */
export function suggestCut(
  item: {
    status: string;
    events: MarketEvent[];
    listingPrice: number | null;
    minPrice: number | null;
  },
  today: Date,
): PriceCut | null {
  if (item.status !== 'POSTED') return null;
  const days = daysAtPrice(item.events, today);
  const now = currentPrice(item.events, item.listingPrice);
  if (days === null || days < CUT_AFTER_DAYS || !now) return null;

  // The step suits the new price: 3.200 goes to 2.800, not past 2.880 to 2.500.
  const target = now * (1 - CUT);
  const size = step(target);
  let price = Math.floor(target / size) * size;
  if (price >= now) price = now - size;
  if (item.minPrice && price < item.minPrice) price = item.minPrice;
  return price > 0 && price < now ? { price, days } : null;
}
