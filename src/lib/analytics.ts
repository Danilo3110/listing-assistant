import type { Category, ItemStatus, Platform } from '@/generated/prisma/enums';
import {
  currentPrice,
  daysOnSale,
  firstDate,
  firstPrice,
  PLATFORM_KEYS,
  sortEvents,
  type MarketEvent,
} from './market';
import { suggestCut } from './pricing';

// Sales analytics from market events. Pure, so it's tested without a database.

export type AnalyticsItem = {
  id: number;
  title: string;
  category: Category;
  status: ItemStatus;
  originalPrice: number | null;
  listingPrice: number | null;
  minPrice: number | null;
  /** A SOLD event may say where the buyer came from. */
  events: (MarketEvent & { platform?: Platform | null })[];
  /** Where it was posted. */
  postings: Platform[];
};

export type MonthTotal = { month: string; earned: number; count: number };

export type CategoryTotal = {
  category: Category;
  sold: number;
  earned: number;
  avgDays: number | null;
  avgDiscount: number | null;
};

export type PlatformTotal = {
  platform: Platform;
  posted: number;
  sold: number;
  earned: number;
  avgDays: number | null;
};

/** The sales counted: everything, this calendar year, or the last 12 months. */
export const PERIODS = ['all', 'year', '12m'] as const;

export type Period = (typeof PERIODS)[number];

export function isPeriod(value: unknown): value is Period {
  return PERIODS.includes(value as Period);
}

type Sale = {
  item: AnalyticsItem;
  price: number | null;
  date: Date;
  month: string;
  days: number | null;
  first: number | null;
  /** The price was lowered before it sold. */
  cut: boolean;
  platform: Platform | null;
};

const MONTHS = 12;

const average = (values: number[]) =>
  values.length > 0 ? values.reduce((sum, value) => sum + value, 0) / values.length : null;

function median(values: number[]) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** Fraction off the first asking price: 0.15 is 15% off. */
function discount(sale: Sale) {
  if (sale.price === null || !sale.first) return null;
  return Math.max(0, (sale.first - sale.price) / sale.first);
}

/** The price went down before `until`. Raising it isn't a cut. */
function lowered(events: MarketEvent[], listingPrice: number | null, until: Date) {
  let last = listingPrice;
  for (const event of sortEvents(events)) {
    if (event.date > until) break;
    if (event.price === null) continue;
    if (event.type === 'PRICE' && last !== null && event.price < last) return true;
    if (event.type === 'POSTED' || event.type === 'PRICE') last = event.price;
  }
  return false;
}

const daysOf = (sales: Sale[]) => sales.flatMap((sale) => (sale.days === null ? [] : [sale.days]));

const earnedBy = (sales: Sale[]) => sales.reduce((sum, sale) => sum + (sale.price ?? 0), 0);

/** "2026-12" for each of the last `count` months up to the month of `today`, oldest first. */
export function lastMonths(today: Date, count = MONTHS) {
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(
      Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - (count - 1 - index), 1),
    );
    return date.toISOString().slice(0, 7);
  });
}

/** The first day the period counts, or null for everything. */
export function periodStart(period: Period, today: Date) {
  if (period === 'all') return null;
  const year = today.getUTCFullYear();
  return period === 'year'
    ? new Date(Date.UTC(year, 0, 1))
    : new Date(Date.UTC(year, today.getUTCMonth() - (MONTHS - 1), 1));
}

/** The chart's months: the period's, and at least a year for everything. */
function chartMonths(period: Period, today: Date, sales: Sale[]) {
  if (period === '12m') return lastMonths(today);
  if (period === 'year') return lastMonths(today, today.getUTCMonth() + 1);
  const oldest = sales.reduce<Date>(
    (found, sale) => (sale.date < found ? sale.date : found),
    today,
  );
  const span =
    (today.getUTCFullYear() - oldest.getUTCFullYear()) * 12 +
    today.getUTCMonth() -
    oldest.getUTCMonth() +
    1;
  return lastMonths(today, Math.max(MONTHS, span));
}

/** About four round ticks (1, 2, 2.5, 5 × 10ⁿ) from 0 up to at least `max`. */
export function niceTicks(max: number) {
  if (max <= 0) return [0];
  const rough = max / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((factor) => factor * power).find((s) => s >= rough) ?? rough;
  const count = Math.ceil(max / step);
  return Array.from({ length: count + 1 }, (_, index) => index * step);
}

export function computeAnalytics(items: AnalyticsItem[], today: Date, period: Period = 'all') {
  const start = periodStart(period, today);
  const inPeriod = (date: Date | null) => date !== null && (!start || date >= start);

  const sales: Sale[] = items.flatMap((item) => {
    const sold = item.events.find((event) => event.type === 'SOLD');
    if (!sold || !inPeriod(sold.date)) return [];
    return [
      {
        item,
        price: sold.price,
        date: sold.date,
        month: sold.date.toISOString().slice(0, 7),
        days: daysOnSale(item.events, today),
        first: firstPrice(item.events, item.listingPrice),
        cut: lowered(item.events, item.listingPrice, sold.date),
        // Without an answer, the only place it was posted is where it sold.
        platform: sold.platform ?? (item.postings.length === 1 ? item.postings[0] : null),
      },
    ];
  });
  const priced = sales.filter((sale) => sale.price !== null);
  const earned = earnedBy(priced);

  const onSale = items
    .filter((item) => item.status === 'POSTED')
    .map((item) => ({
      id: item.id,
      title: item.title,
      days: daysOnSale(item.events, today) ?? 0,
      price: currentPrice(item.events, item.listingPrice),
      cut: suggestCut(item, today),
    }));

  const months: MonthTotal[] = chartMonths(period, today, sales).map((month) => {
    const inMonth = sales.filter((sale) => sale.month === month);
    return { month, earned: earnedBy(inMonth), count: inMonth.length };
  });

  const days = daysOf(sales);
  const discounts = sales.flatMap((sale) => {
    const value = discount(sale);
    return value === null ? [] : [value];
  });
  const compared = priced.filter((sale) => sale.first);
  const withOriginal = priced.filter((sale) => sale.item.originalPrice);
  const paidNew = withOriginal.reduce((sum, sale) => sum + (sale.item.originalPrice ?? 0), 0);

  // Sell-through: of what went on sale in the period, how much has sold by now.
  const posted = items.filter((item) => inPeriod(firstDate(item.events, 'POSTED')));
  // By place: everything that was on sale at some point of the period, so a sale in it is
  // always among what was posted, even if it went up earlier.
  const listed = items.filter(
    (item) =>
      firstDate(item.events, 'POSTED') !== null &&
      (item.status === 'POSTED' ||
        item.status === 'PAUSED' ||
        inPeriod(sortEvents(item.events).at(-1)?.date ?? null)),
  );
  const cutSales = sales.filter((sale) => sale.cut);
  const fullSales = sales.filter((sale) => !sale.cut);

  const categories = new Map<Category, Sale[]>();
  for (const sale of sales) {
    categories.set(sale.item.category, [...(categories.get(sale.item.category) ?? []), sale]);
  }
  const byCategory: CategoryTotal[] = [...categories].map(([category, list]) => ({
    category,
    sold: list.length,
    earned: earnedBy(list),
    avgDays: average(daysOf(list)),
    avgDiscount: average(
      list.flatMap((sale) => {
        const value = discount(sale);
        return value === null ? [] : [value];
      }),
    ),
  }));
  byCategory.sort((a, b) => b.earned - a.earned || b.sold - a.sold);

  const byPlatform: PlatformTotal[] = PLATFORM_KEYS.map((platform) => {
    const list = sales.filter((sale) => sale.platform === platform);
    return {
      platform,
      posted: listed.filter((item) => item.postings.includes(platform)).length,
      sold: list.length,
      earned: earnedBy(list),
      avgDays: average(daysOf(list)),
    };
  }).filter((row) => row.posted > 0 || row.sold > 0);

  return {
    period,
    earned,
    soldCount: sales.length,
    avgPrice: priced.length > 0 ? earned / priced.length : null,
    onSaleCount: onSale.length,
    onSaleValue: onSale.reduce((sum, item) => sum + (item.price ?? 0), 0),
    months,
    avgDays: average(days),
    medianDays: median(days),
    longest: [...onSale].sort((a, b) => b.days - a.days).slice(0, 5),
    postedCount: posted.length,
    postedSold: posted.filter((item) => item.status === 'SOLD').length,
    fullPrice: { count: fullSales.length, avgDays: average(daysOf(fullSales)) },
    afterCut: { count: cutSales.length, avgDays: average(daysOf(cutSales)) },
    avgDiscount: average(discounts),
    discountedShare:
      discounts.length > 0
        ? discounts.filter((value) => value > 0).length / discounts.length
        : null,
    avgFirst: average(compared.map((sale) => sale.first ?? 0)),
    avgSold: average(compared.map((sale) => sale.price ?? 0)),
    recovered: paidNew > 0 ? earnedBy(withOriginal) / paidNew : null,
    byCategory,
    byPlatform,
    unknownPlatform: sales.filter((sale) => sale.platform === null).length,
  };
}

export type Analytics = ReturnType<typeof computeAnalytics>;
