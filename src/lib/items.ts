import { notFound } from 'next/navigation';
import type { Prisma } from '@/generated/prisma/client';
import type { ItemStatus } from '@/generated/prisma/enums';
import type { AnalyticsItem } from './analytics';
import {
  FEATURE_KEYS,
  MEASUREMENT_KEYS,
  STATUS_KEYS,
  type FeatureKey,
  type MeasurementKey,
} from './catalog';
import { db } from './db';
import type { ItemFormValues } from './item';
import { requireUser } from './session';

// Everything the pages read. Each function starts with requireUser() and only ever looks at the
// signed-in user's own items, so one owner never sees another's.

export function isStatus(value: unknown): value is ItemStatus {
  return STATUS_KEYS.includes(value as ItemStatus);
}

// The JSON columns are written only through validateItem() and the agent API, both validated,
// but they are still read defensively: a bad value is skipped instead of breaking the page.

/** Keys come back in the catalog's order (chest, shoulders, …): jsonb doesn't keep the saved order. */
export function readMeasurements(value: Prisma.JsonValue) {
  const result: Partial<Record<MeasurementKey, number>> = {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) return result;
  for (const key of MEASUREMENT_KEYS) {
    const cm = value[key];
    if (typeof cm === 'number') result[key] = cm;
  }
  return result;
}

/** Known feature keys only, in the catalog's order. */
export function readFeatures(value: string[]) {
  return FEATURE_KEYS.filter((key) => value.includes(key)) satisfies FeatureKey[];
}

export function readCustomMeasurements(value: Prisma.JsonValue) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return [];
    const { label, cm } = entry;
    return typeof label === 'string' && typeof cm === 'number' ? [{ label, cm }] : [];
  });
}

export type Comparable = { title: string; price: number | null; url: string | null };

export function readComparables(value: Prisma.JsonValue): Comparable[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return [];
    const { title, price, url } = entry;
    if (typeof title !== 'string') return [];
    return [
      {
        title,
        price: typeof price === 'number' ? price : null,
        url: typeof url === 'string' && /^https?:\/\//.test(url) ? url : null,
      },
    ];
  });
}

export async function getItemList(status?: ItemStatus) {
  const user = await requireUser();
  const items = await db.item.findMany({
    where: { userId: user.id, ...(status ? { status } : {}) },
    orderBy: { createdAt: 'desc' },
    include: {
      // FINAL sorts after ORIGINAL in the enum, so descending puts the listing's cover first.
      photos: {
        orderBy: [{ kind: 'desc' }, { position: 'asc' }],
        take: 1,
        select: { id: true },
      },
      listing: { select: { title: true, price: true } },
      events: { select: { id: true, type: true, date: true, price: true } },
      _count: { select: { photos: { where: { kind: 'ORIGINAL' } } } },
    },
  });
  return items.map(({ photos, _count, ...item }) => ({
    ...item,
    coverId: photos[0]?.id ?? null,
    photoCount: _count.photos,
  }));
}

export async function getStats() {
  const user = await requireUser();
  const [groups, sold] = await Promise.all([
    db.item.groupBy({ by: ['status'], where: { userId: user.id }, _count: { _all: true } }),
    db.item.aggregate({
      where: { userId: user.id, status: 'SOLD' },
      _sum: { soldPrice: true },
    }),
  ]);
  const counts = Object.fromEntries(STATUS_KEYS.map((status) => [status, 0])) as Record<
    ItemStatus,
    number
  >;
  for (const group of groups) counts[group.status] = group._count._all;
  const total = STATUS_KEYS.reduce((sum, status) => sum + counts[status], 0);
  return { counts, total, earned: sold._sum.soldPrice ?? 0 };
}

/** What the analytics are worked out from: every item with its market events. */
export async function getAnalyticsItems(): Promise<AnalyticsItem[]> {
  const user = await requireUser();
  const items = await db.item.findMany({
    where: { userId: user.id },
    select: {
      id: true,
      name: true,
      category: true,
      status: true,
      originalPrice: true,
      listing: { select: { title: true, price: true } },
      events: { select: { id: true, type: true, date: true, price: true } },
    },
  });
  return items.map(({ name, listing, ...item }) => ({
    ...item,
    title: listing?.title || name,
    listingPrice: listing?.price ?? null,
  }));
}

export async function getItem(id: number) {
  const user = await requireUser();
  const item = await db.item.findFirst({
    where: { id, userId: user.id },
    include: {
      photos: {
        orderBy: { position: 'asc' },
        select: { id: true, kind: true, position: true, width: true, height: true },
      },
      listing: true,
      events: {
        orderBy: [{ date: 'asc' }, { id: 'asc' }],
        select: { id: true, type: true, date: true, price: true },
      },
      postings: { orderBy: { createdAt: 'asc' }, select: { id: true, platform: true, url: true } },
    },
  });
  if (!item) notFound();
  return {
    ...item,
    measurements: readMeasurements(item.measurements),
    customMeasurements: readCustomMeasurements(item.customMeasurements),
    features: readFeatures(item.features),
    originals: item.photos.filter((photo) => photo.kind === 'ORIGINAL'),
    finals: item.photos.filter((photo) => photo.kind === 'FINAL'),
    listing: item.listing
      ? { ...item.listing, comparables: readComparables(item.listing.comparables) }
      : null,
  };
}

export type ItemDetails = Awaited<ReturnType<typeof getItem>>;

export function toFormValues(item: ItemDetails): ItemFormValues {
  const measurements: ItemFormValues['measurements'] = {};
  for (const [key, cm] of Object.entries(item.measurements)) {
    measurements[key as MeasurementKey] = String(cm).replace('.', ',');
  }
  const price = (value: number | null) => (value ? String(value) : '');
  return {
    name: item.name,
    brand: item.brand ?? '',
    model: item.model ?? '',
    category: item.category,
    size: item.size ?? '',
    fit: item.fit ?? '',
    condition: item.condition ?? '',
    color: item.color ?? '',
    material: item.material ?? '',
    measurements,
    customMeasurements: item.customMeasurements.map(({ label, cm }) => ({
      label,
      cm: String(cm).replace('.', ','),
    })),
    features: item.features,
    defects: item.defects ?? '',
    notes: item.notes ?? '',
    productLink: item.productLink ?? '',
    purchase: item.purchase ?? '',
    priceEstimate: price(item.priceEstimate),
    minPrice: price(item.minPrice),
    originalPrice: price(item.originalPrice),
    priceFixed: item.priceFixed,
    exchange: item.exchange,
  };
}

export const DEFAULT_SETTINGS = {
  city: '',
  pickup: true,
  shipping: true,
  fitHeight: '',
  fitWeight: '',
  build: '',
  footer: '',
};

export type SettingsValues = typeof DEFAULT_SETTINGS;

export async function getSettings(): Promise<SettingsValues> {
  const user = await requireUser();
  const settings = await db.settings.findUnique({
    where: { userId: user.id },
    select: {
      city: true,
      pickup: true,
      shipping: true,
      fitHeight: true,
      fitWeight: true,
      build: true,
      footer: true,
    },
  });
  return settings ?? DEFAULT_SETTINGS;
}
