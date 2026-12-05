import { describe, expect, it } from 'vitest';
import { computeAnalytics, lastMonths, niceTicks, type AnalyticsItem } from './analytics';
import type { MarketEvent } from './market';

const day = (value: string) => new Date(`${value}T00:00:00Z`);
const TODAY = day('2026-12-05');

type Step = [MarketEvent['type'], string, number?];

function item(
  id: number,
  overrides: Partial<Omit<AnalyticsItem, 'events'>> & { events?: Step[] } = {},
): AnalyticsItem {
  const { events = [], ...rest } = overrides;
  return {
    id,
    title: `Stvar ${id}`,
    category: 'JACKET',
    status: 'READY',
    originalPrice: null,
    listingPrice: null,
    ...rest,
    events: events.map(([type, date, price]) => ({ type, date: day(date), price: price ?? null })),
  };
}

const ITEMS = [
  item(1, {
    status: 'SOLD',
    originalPrice: 20000,
    events: [
      ['POSTED', '2026-11-01', 10000],
      ['PRICE', '2026-11-11', 9000],
      ['SOLD', '2026-11-21', 8000],
    ],
  }),
  item(2, {
    status: 'SOLD',
    category: 'SNEAKERS',
    events: [
      ['POSTED', '2026-09-01', 6000],
      ['SOLD', '2026-09-05', 6000],
    ],
  }),
  item(3, { status: 'POSTED', listingPrice: 4500, events: [['POSTED', '2026-11-25', 4500]] }),
  item(4, { status: 'READY', listingPrice: 3000 }),
];

describe('computeAnalytics', () => {
  const data = computeAnalytics(ITEMS, TODAY);

  it('adds up what was sold and what is on sale now', () => {
    expect(data).toMatchObject({
      earned: 14000,
      soldCount: 2,
      avgPrice: 7000,
      onSaleCount: 1,
      onSaleValue: 4500,
    });
  });

  it('totals the earnings of each of the last 12 months', () => {
    expect(data.months).toHaveLength(12);
    expect(data.months[0].month).toBe('2026-01');
    expect(data.months.at(-1)).toEqual({ month: '2026-12', earned: 0, count: 0 });
    expect(data.months.find((m) => m.month === '2026-11')).toEqual({
      month: '2026-11',
      earned: 8000,
      count: 1,
    });
  });

  it('measures the time to sell and lists what has been on sale longest', () => {
    expect(data.avgDays).toBe(12); // 20 and 4 days
    expect(data.medianDays).toBe(12);
    expect(data.longest).toEqual([{ id: 3, title: 'Stvar 3', days: 10, price: 4500 }]);
  });

  it('works out the discounts against the first asking price', () => {
    expect(data.avgDiscount).toBeCloseTo(0.1); // 20% and 0%
    expect(data.discountedShare).toBe(0.5);
    expect(data.avgFirst).toBe(8000);
    expect(data.avgSold).toBe(7000);
    expect(data.recovered).toBeCloseTo(0.4); // 8000 of the 20000 paid
  });

  it('breaks the sales down by kind, the best-earning first', () => {
    expect(data.byCategory).toEqual([
      { category: 'JACKET', sold: 1, earned: 8000, avgDays: 20, avgDiscount: 0.2 },
      { category: 'SNEAKERS', sold: 1, earned: 6000, avgDays: 4, avgDiscount: 0 },
    ]);
  });

  it('has nothing to average when nothing was sold', () => {
    const empty = computeAnalytics([item(9)], TODAY);
    expect(empty).toMatchObject({
      earned: 0,
      soldCount: 0,
      avgPrice: null,
      avgDays: null,
      avgDiscount: null,
      recovered: null,
    });
  });

  it('counts a sale without a price, but not in the money', () => {
    const unpriced = computeAnalytics(
      [item(5, { status: 'SOLD', events: [['SOLD', '2026-12-01']] })],
      TODAY,
    );
    expect(unpriced).toMatchObject({ soldCount: 1, earned: 0, avgPrice: null, avgDays: null });
  });
});

describe('lastMonths', () => {
  it('goes back across the new year', () => {
    expect(lastMonths(day('2026-02-10'), 3)).toEqual(['2025-12', '2026-01', '2026-02']);
  });
});

describe('niceTicks', () => {
  it('picks round steps up past the largest value', () => {
    expect(niceTicks(6500)).toEqual([0, 2000, 4000, 6000, 8000]);
    expect(niceTicks(23000)).toEqual([0, 10000, 20000, 30000]);
    expect(niceTicks(0)).toEqual([0]);
  });
});
