import { describe, expect, it } from 'vitest';
import {
  readEventInput,
  readPostingInput,
  checkEvent,
  currentPrice,
  daysOnSale,
  firstPrice,
  nextEvents,
  parseAmount,
  parseDay,
  soldFields,
  statusSince,
  statusBeforeMarket,
  statusFromEvents,
  today,
  type EventContext,
  type MarketEvent,
} from './market';

const day = (value: string) => new Date(`${value}T00:00:00Z`);
const event = (type: MarketEvent['type'], date: string, price: number | null = null) => ({
  type,
  date: day(date),
  price,
});

describe('nextEvents', () => {
  it('offers posting only once a listing is written', () => {
    expect(nextEvents('READY', true)).toEqual(['POSTED', 'SOLD']);
    expect(nextEvents('WAITING', false)).toEqual(['SOLD']);
  });

  it('follows the item through the market and stops at the sale', () => {
    expect(nextEvents('POSTED', true)).toEqual(['PRICE', 'PAUSED', 'REMOVED', 'SOLD']);
    expect(nextEvents('PAUSED', true)).toEqual(['RESUMED', 'PRICE', 'REMOVED', 'SOLD']);
    expect(nextEvents('REMOVED', true)).toEqual(['RESUMED', 'SOLD']);
    expect(nextEvents('SOLD', true)).toEqual([]);
  });
});

describe('statusFromEvents', () => {
  it('takes the status of the last step that sets one', () => {
    const events = [
      event('POSTED', '2026-11-01', 5000),
      event('PAUSED', '2026-11-10'),
      event('PRICE', '2026-11-12', 4500),
    ];
    expect(statusFromEvents(events, 'READY')).toBe('PAUSED');
  });

  it('falls back to the status before the market when there are no steps', () => {
    expect(statusFromEvents([], 'READY')).toBe('READY');
    expect(statusBeforeMarket({ hasListing: true, listingOutdated: false })).toBe('READY');
    expect(statusBeforeMarket({ hasListing: true, listingOutdated: true })).toBe('WAITING');
    expect(statusBeforeMarket({ hasListing: false, listingOutdated: false })).toBe('WAITING');
  });
});

describe('statusSince', () => {
  it('dates the status from the step that set it, not from a later price change', () => {
    const events = [
      event('POSTED', '2026-11-01', 5000),
      event('PAUSED', '2026-11-10'),
      event('PRICE', '2026-11-12', 4500),
    ];
    expect(statusSince(events)).toEqual(day('2026-11-10'));
    expect(statusSince([])).toBeNull();
  });
});

describe('prices', () => {
  const events = [event('POSTED', '2026-11-01', 8500), event('PRICE', '2026-11-10', 7500)];

  it('knows the first asking price and the one now', () => {
    expect(firstPrice(events, 9000)).toBe(8500);
    expect(currentPrice(events, 9000)).toBe(7500);
  });

  it('uses the listing’s price before the item is posted', () => {
    expect(firstPrice([], 9000)).toBe(9000);
    expect(currentPrice([], null)).toBeNull();
  });
});

describe('daysOnSale', () => {
  it('counts the days from posting to the sale', () => {
    const events = [event('POSTED', '2026-11-20', 7500), event('SOLD', '2026-12-03', 6500)];
    expect(daysOnSale(events, day('2026-12-05'))).toBe(13);
  });

  it('leaves out the days it was paused or taken down', () => {
    const events = [
      event('POSTED', '2026-11-01'),
      event('PAUSED', '2026-11-11'),
      event('RESUMED', '2026-11-21'),
      event('REMOVED', '2026-11-26'),
    ];
    expect(daysOnSale(events, day('2026-12-05'))).toBe(15);
  });

  it('counts up to today while it’s still on sale, and nothing before it was posted', () => {
    expect(daysOnSale([event('POSTED', '2026-12-01')], day('2026-12-05'))).toBe(4);
    expect(daysOnSale([event('SOLD', '2026-12-01')], day('2026-12-05'))).toBeNull();
  });
});

describe('today', () => {
  it('is the calendar day in Serbia, at midnight UTC like stored days', () => {
    // 23:30 UTC on 4 December is already 5 December in Belgrade (UTC+1).
    expect(today(new Date('2026-12-04T23:30:00Z')).toISOString()).toBe('2026-12-05T00:00:00.000Z');
    expect(today(new Date('2026-07-01T21:59:00Z')).toISOString()).toBe('2026-07-01T00:00:00.000Z');
  });
});

describe('parseDay and parseAmount', () => {
  it('reads date inputs and refuses days that don’t exist', () => {
    expect(parseDay('2026-12-05')?.toISOString()).toBe('2026-12-05T00:00:00.000Z');
    expect(parseDay('2026-02-30')).toBeNull();
    expect(parseDay('5.12.2026')).toBeNull();
  });

  it('reads prices with dots, spaces and the currency', () => {
    expect(parseAmount('8.500 din')).toBe(8500);
    expect(parseAmount(' 7 000 RSD')).toBe(7000);
    expect(parseAmount('')).toBeNull();
    expect(parseAmount('0')).toBe('invalid');
    expect(parseAmount('pet hiljada')).toBe('invalid');
  });
});

describe('checkEvent', () => {
  const context = (overrides: Partial<EventContext> = {}): EventContext => ({
    status: 'READY',
    hasListing: true,
    listingPrice: 8000,
    events: [],
    today: day('2026-12-05'),
    ...overrides,
  });

  it('posts at the listing’s price when no price is typed, with the places it’s on', () => {
    const { data } = checkEvent(
      {
        type: 'POSTED',
        date: '2026-12-01',
        price: '',
        postings: [
          { platform: 'KUPUJEMPRODAJEM', url: 'kupujemprodajem.com/oglas/1' },
          { platform: 'KUPUJEMPRODAJEM', url: '' },
          { platform: 'FACEBOOK', url: '' },
        ],
      },
      context(),
    );
    expect(data).toEqual({
      type: 'POSTED',
      date: day('2026-12-01'),
      price: 8000,
      platform: null,
      postings: [
        { platform: 'KUPUJEMPRODAJEM', url: 'https://kupujemprodajem.com/oglas/1' },
        { platform: 'FACEBOOK', url: null },
      ],
    });
  });

  it('refuses posting without a listing and steps the status doesn’t allow', () => {
    const waiting = context({ status: 'WAITING', hasListing: false });
    expect(checkEvent({ type: 'POSTED', date: '2026-12-01' }, waiting).error).toBe('notWritten');
    expect(checkEvent({ type: 'PAUSED', date: '2026-12-01' }, context()).error).toBe('unknown');
    expect(checkEvent({ type: 'ARCHIVED', date: '2026-12-01' }, context()).error).toBe('unknown');
  });

  it('refuses a day in the future or before the previous step', () => {
    const posted = context({ status: 'POSTED', events: [event('POSTED', '2026-11-20', 8000)] });
    expect(checkEvent({ type: 'SOLD', date: '2026-12-06' }, posted).error).toBe('date');
    expect(checkEvent({ type: 'SOLD', date: '2026-11-19' }, posted).error).toBe('date');
    expect(checkEvent({ type: 'SOLD', date: '2026-11-20' }, posted).error).toBeNull();
  });

  it('needs a new price for a price change, and a different one', () => {
    const posted = context({ status: 'POSTED', events: [event('POSTED', '2026-11-20', 8000)] });
    expect(checkEvent({ type: 'PRICE', date: '2026-12-01', price: '' }, posted).error).toBe(
      'price',
    );
    expect(checkEvent({ type: 'PRICE', date: '2026-12-01', price: '8.000' }, posted).error).toBe(
      'samePrice',
    );
    expect(checkEvent({ type: 'PRICE', date: '2026-12-01', price: '7000' }, posted).data).toEqual({
      type: 'PRICE',
      date: day('2026-12-01'),
      price: 7000,
      platform: null,
      postings: [],
    });
  });

  it('lets a sale be saved without its price, but not with a wrong one', () => {
    const posted = context({ status: 'POSTED', events: [event('POSTED', '2026-11-20', 8000)] });
    expect(checkEvent({ type: 'SOLD', date: '2026-12-01', price: '' }, posted).data?.price).toBe(
      null,
    );
    expect(checkEvent({ type: 'SOLD', date: '2026-12-01', price: '-5' }, posted).error).toBe(
      'price',
    );
  });

  it('keeps where a sale came from, and only for a sale', () => {
    const posted = context({ status: 'POSTED', events: [event('POSTED', '2026-11-20', 8000)] });
    const sold = (platform: string) =>
      checkEvent({ type: 'SOLD', date: '2026-12-01', price: '7000', platform }, posted);
    expect(sold('FACEBOOK').data?.platform).toBe('FACEBOOK');
    expect(sold('').data?.platform).toBeNull();
    expect(sold('EBAY').error).toBe('unknown');
    expect(
      checkEvent({ type: 'PRICE', date: '2026-12-01', price: '7000', platform: 'FACEBOOK' }, posted)
        .data?.platform,
    ).toBeNull();
  });

  it('refuses links that aren’t web addresses', () => {
    const { error } = checkEvent(
      {
        type: 'POSTED',
        date: '2026-12-01',
        postings: [{ platform: 'OTHER', url: 'javascript:x' }],
      },
      context(),
    );
    expect(error).toBe('link');
  });
});

describe('soldFields', () => {
  it('copies the sale onto the item, or clears it when there is none', () => {
    expect(soldFields([event('SOLD', '2026-12-03', 6500)])).toEqual({
      soldPrice: 6500,
      soldAt: day('2026-12-03'),
    });
    expect(soldFields([event('POSTED', '2026-12-01', 6500)])).toEqual({
      soldPrice: null,
      soldAt: null,
    });
  });
});

describe('readEventInput and readPostingInput', () => {
  it('pass the item page’s values through', () => {
    const event = {
      type: 'POSTED',
      date: '2026-12-05',
      price: '8.000',
      postings: [{ platform: 'KUPUJEMPRODAJEM', url: '' }],
    };
    expect(readEventInput(event)).toEqual(event);
    expect(readPostingInput({ id: 3, platform: 'OTHER', url: 'https://x.rs' })).toEqual({
      id: 3,
      platform: 'OTHER',
      url: 'https://x.rs',
    });
  });

  it('refuse what the page never sends', () => {
    expect(readEventInput(null)).toBeNull();
    expect(readEventInput({ type: 'SOLD', date: '2026-12-05', price: 7000 })).toBeNull();
    expect(readEventInput({ type: 'POSTED', date: '2026-12-05', postings: 'kp' })).toBeNull();
    expect(readPostingInput({ id: 'x', platform: 'OTHER', url: '' })).toBeNull();
  });
});
