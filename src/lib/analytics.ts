import type { Category, ItemStatus } from '@/generated/prisma/enums';
import { currentPrice, daysOnSale, firstPrice, type MarketEvent } from './market';

// Sales analytics, worked out from each item's market events (see src/lib/market.ts). Pure, so
// it's tested without a database.

export type AnalyticsItem = {
  id: number;
  title: string;
  category: Category;
  status: ItemStatus;
  originalPrice: number | null;
  listingPrice: number | null;
  events: MarketEvent[];
};

export type MonthTotal = { month: string; earned: number; count: number };

export type CategoryTotal = {
  category: Category;
  sold: number;
  earned: number;
  avgDays: number | null;
  avgDiscount: number | null;
};

type Sale = {
  item: AnalyticsItem;
  price: number | null;
  month: string;
  days: number | null;
  first: number | null;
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

/** How much lower the sale price was than the first asking price: 0.15 is 15% off. */
function discount(sale: Sale) {
  if (sale.price === null || !sale.first) return null;
  return Math.max(0, (sale.first - sale.price) / sale.first);
}

/** "2026-12" for each of the last `count` months up to the month of `today`, oldest first. */
export function lastMonths(today: Date, count = MONTHS) {
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(
      Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - (count - 1 - index), 1),
    );
    return date.toISOString().slice(0, 7);
  });
}

/** Round steps (1, 2, 2.5, 5 × 10ⁿ) from 0 past the largest value, about four of them. */
export function niceTicks(max: number) {
  if (max <= 0) return [0];
  const rough = max / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((factor) => factor * power).find((s) => s >= rough) ?? rough;
  const count = Math.ceil(max / step);
  return Array.from({ length: count + 1 }, (_, index) => index * step);
}

export function computeAnalytics(items: AnalyticsItem[], today: Date) {
  const sales: Sale[] = items.flatMap((item) => {
    const sold = item.events.find((event) => event.type === 'SOLD');
    if (!sold) return [];
    return [
      {
        item,
        price: sold.price,
        month: sold.date.toISOString().slice(0, 7),
        days: daysOnSale(item.events, today),
        first: firstPrice(item.events, item.listingPrice),
      },
    ];
  });
  const priced = sales.filter((sale) => sale.price !== null);
  const earned = priced.reduce((sum, sale) => sum + (sale.price ?? 0), 0);

  const onSale = items
    .filter((item) => item.status === 'POSTED')
    .map((item) => ({
      id: item.id,
      title: item.title,
      days: daysOnSale(item.events, today) ?? 0,
      price: currentPrice(item.events, item.listingPrice),
    }));

  const months: MonthTotal[] = lastMonths(today).map((month) => {
    const inMonth = priced.filter((sale) => sale.month === month);
    return {
      month,
      earned: inMonth.reduce((sum, sale) => sum + (sale.price ?? 0), 0),
      count: sales.filter((sale) => sale.month === month).length,
    };
  });

  const days = sales.flatMap((sale) => (sale.days === null ? [] : [sale.days]));
  const discounts = sales.flatMap((sale) => {
    const value = discount(sale);
    return value === null ? [] : [value];
  });
  const compared = priced.filter((sale) => sale.first);
  const withOriginal = priced.filter((sale) => sale.item.originalPrice);
  const paidNew = withOriginal.reduce((sum, sale) => sum + (sale.item.originalPrice ?? 0), 0);

  const categories = new Map<Category, Sale[]>();
  for (const sale of sales) {
    categories.set(sale.item.category, [...(categories.get(sale.item.category) ?? []), sale]);
  }
  const byCategory: CategoryTotal[] = [...categories].map(([category, list]) => ({
    category,
    sold: list.length,
    earned: list.reduce((sum, sale) => sum + (sale.price ?? 0), 0),
    avgDays: average(list.flatMap((sale) => (sale.days === null ? [] : [sale.days]))),
    avgDiscount: average(
      list.flatMap((sale) => {
        const value = discount(sale);
        return value === null ? [] : [value];
      }),
    ),
  }));
  byCategory.sort((a, b) => b.earned - a.earned || b.sold - a.sold);

  return {
    earned,
    soldCount: sales.length,
    avgPrice: priced.length > 0 ? earned / priced.length : null,
    onSaleCount: onSale.length,
    onSaleValue: onSale.reduce((sum, item) => sum + (item.price ?? 0), 0),
    months,
    avgDays: average(days),
    medianDays: median(days),
    longest: [...onSale].sort((a, b) => b.days - a.days).slice(0, 5),
    avgDiscount: average(discounts),
    discountedShare:
      discounts.length > 0
        ? discounts.filter((value) => value > 0).length / discounts.length
        : null,
    avgFirst: average(compared.map((sale) => sale.first ?? 0)),
    avgSold: average(compared.map((sale) => sale.price ?? 0)),
    recovered:
      paidNew > 0 ? withOriginal.reduce((sum, s) => sum + (s.price ?? 0), 0) / paidNew : null,
    byCategory,
  };
}

export type Analytics = ReturnType<typeof computeAnalytics>;
