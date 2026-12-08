import { describe, expect, it } from 'vitest';
import type { MarketEvent } from './market';
import { CUT_AFTER_DAYS, daysAtPrice, suggestCut } from './pricing';

const day = (value: string) => new Date(`${value}T00:00:00Z`);
const event = (type: MarketEvent['type'], date: string, price: number | null = null) => ({
  type,
  date: day(date),
  price,
});
const today = day('2026-12-08');

describe('daysAtPrice', () => {
  it('counts from the posting, or from the last price change', () => {
    expect(daysAtPrice([event('POSTED', '2026-11-20', 8000)], today)).toBe(18);
    expect(
      daysAtPrice([event('POSTED', '2026-11-01', 8000), event('PRICE', '2026-12-01', 7000)], today),
    ).toBe(7);
  });

  it('leaves out pauses, and is null before posting', () => {
    const events = [
      event('POSTED', '2026-11-01', 8000),
      event('PAUSED', '2026-11-11'),
      event('RESUMED', '2026-12-01'),
    ];
    expect(daysAtPrice(events, today)).toBe(17);
    expect(daysAtPrice([], today)).toBeNull();
  });

  it('restarts at a price change made during a pause', () => {
    const events = [
      event('POSTED', '2026-11-01', 8000),
      event('PAUSED', '2026-11-11'),
      event('PRICE', '2026-11-20', 7000),
      event('RESUMED', '2026-12-01'),
    ];
    expect(daysAtPrice(events, today)).toBe(7);
  });
});

describe('suggestCut', () => {
  const item = (events: MarketEvent[], minPrice: number | null = null) => ({
    status: 'POSTED',
    events,
    listingPrice: 8000,
    minPrice,
  });
  const posted = (date: string, price = 8000) => [event('POSTED', date, price)];

  it('waits two weeks at one price', () => {
    expect(suggestCut(item(posted('2026-11-30')), today)).toBeNull();
    expect(CUT_AFTER_DAYS).toBe(14);
    expect(suggestCut(item(posted('2026-11-24')), today)).toEqual({ price: 7000, days: 14 });
  });

  it('takes about a tenth off, down to a round price', () => {
    expect(suggestCut(item(posted('2026-11-01', 4500)), today)?.price).toBe(4000);
    expect(suggestCut(item(posted('2026-11-01', 2500)), today)?.price).toBe(2200);
    expect(suggestCut(item(posted('2026-11-01', 26000)), today)?.price).toBe(23000);
    // The step of the new price: not past 2.880 down to 2.500.
    expect(suggestCut(item(posted('2026-11-01', 3200)), today)?.price).toBe(2800);
    expect(suggestCut(item(posted('2026-11-01', 21000)), today)?.price).toBe(18500);
  });

  it('never goes under the owner’s lowest price, and stops there', () => {
    expect(suggestCut(item(posted('2026-11-01'), 7500), today)?.price).toBe(7500);
    expect(suggestCut(item(posted('2026-11-01', 7500), 7500), today)).toBeNull();
  });

  it('is only for what is on sale now', () => {
    expect(suggestCut({ ...item(posted('2026-11-01')), status: 'PAUSED' }, today)).toBeNull();
  });
});
