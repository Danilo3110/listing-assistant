import { describe, expect, it } from 'vitest';
import { computeAnalytics, lastMonths, niceTicks, type AnalyticsItem } from './analytics';
import type { Platform } from '@/generated/prisma/enums';
import type { MarketEvent } from './market';

const day = (value: string) => new Date(`${value}T00:00:00Z`);
const TODAY = day('2026-12-05');

type Step = [MarketEvent['type'], string, number?, Platform?];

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
    minPrice: null,
    postings: ['KUPUJEMPRODAJEM'],
    ...rest,
    events: events.map(([type, date, price, platform]) => ({
      type,
      date: day(date),
      price: price ?? null,
      platform: platform ?? null,
    })),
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
    postings: ['KUPUJEMPRODAJEM', 'FACEBOOK'],
    events: [
      ['POSTED', '2026-09-01', 6000],
      ['SOLD', '2026-09-05', 6000, 'FACEBOOK'],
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
    expect(data.longest).toEqual([{ id: 3, title: 'Stvar 3', days: 10, price: 4500, cut: null }]);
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

  it('tells how much of what was posted sold, and whether it took a lower price', () => {
    expect(data).toMatchObject({ postedCount: 3, postedSold: 2 });
    expect(data.fullPrice).toEqual({ count: 1, avgDays: 4 });
    expect(data.afterCut).toEqual({ count: 1, avgDays: 20 });
  });

  it('splits the sales by where they came from', () => {
    expect(data.byPlatform).toEqual([
      { platform: 'KUPUJEMPRODAJEM', posted: 3, sold: 1, earned: 8000, avgDays: 20 },
      { platform: 'FACEBOOK', posted: 1, sold: 1, earned: 6000, avgDays: 4 },
    ]);
    expect(data.unknownPlatform).toBe(0);
  });

  it('does not count a higher price as a cut', () => {
    const raised = computeAnalytics(
      [
        item(8, {
          status: 'SOLD',
          events: [
            ['POSTED', '2026-11-01', 4000],
            ['PRICE', '2026-11-10', 4500],
            ['SOLD', '2026-11-20', 4500],
          ],
        }),
      ],
      TODAY,
    );
    expect(raised.fullPrice.count).toBe(1);
    expect(raised.afterCut.count).toBe(0);
  });

  it('counts by place what was on sale in the period, even if posted before it', () => {
    const early = item(10, {
      status: 'SOLD',
      events: [
        ['POSTED', '2025-12-10', 5000],
        ['SOLD', '2026-01-15', 5000],
      ],
    });
    const gone = item(11, {
      status: 'REMOVED',
      events: [
        ['POSTED', '2025-05-01', 5000],
        ['REMOVED', '2025-06-01'],
      ],
    });
    const year = computeAnalytics([early, gone], TODAY, 'year');
    expect(year.byPlatform).toEqual([
      { platform: 'KUPUJEMPRODAJEM', posted: 1, sold: 1, earned: 5000, avgDays: 36 },
    ]);
    expect(year.postedCount).toBe(0);
  });

  it('suggests a lower price for what has sat at one price too long', () => {
    const stale = computeAnalytics(
      [item(6, { status: 'POSTED', minPrice: 4200, events: [['POSTED', '2026-11-01', 5000]] })],
      TODAY,
    );
    expect(stale.longest[0].cut).toEqual({ price: 4500, days: 34 });
  });

  it('counts only the sales of the chosen period', () => {
    const older = item(7, {
      status: 'SOLD',
      events: [
        ['POSTED', '2025-03-01', 5000],
        ['SOLD', '2025-03-10', 5000],
      ],
    });
    const all = computeAnalytics([...ITEMS, older], TODAY);
    expect(all).toMatchObject({ soldCount: 3, earned: 19000 });
    expect(all.months[0].month).toBe('2025-03');
    expect(all.months).toHaveLength(22);
    const year = computeAnalytics([...ITEMS, older], TODAY, 'year');
    expect(year).toMatchObject({ soldCount: 2, earned: 14000, postedCount: 3 });
    expect(year.months.map((m) => m.month).slice(0, 2)).toEqual(['2026-01', '2026-02']);
    expect(computeAnalytics([older], day('2026-02-10'), '12m').soldCount).toBe(1);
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
