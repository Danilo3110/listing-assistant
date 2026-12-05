import { createHash, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import type { Prisma } from '@/generated/prisma/client';
import { stableJson } from './format';

// Listings are written outside the app by an AI agent (`npm run agent`), which calls
// /api/agent/* with AGENT_TOKEN as a bearer token.

/** Owner's items only: invited users' items and photos are never sent to the agent. */
export const AGENT_ITEMS = { user: { role: 'owner' } } satisfies Prisma.ItemWhereInput;

const MIN_TOKEN_LENGTH = 32;

/** Constant-time check of the bearer token. */
export function isAgentRequest(request: Request, expected = process.env.AGENT_TOKEN) {
  if (!expected || expected.length < MIN_TOKEN_LENGTH) return false;
  const match = /^Bearer\s+(\S+)$/.exec(request.headers.get('authorization') ?? '');
  if (!match) return false;
  const digest = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(match[1]), digest(expected));
}

/** What a listing is written from. A change to any of it while the agent works is a conflict. */
export const AGENT_SOURCE = {
  name: true,
  category: true,
  size: true,
  fit: true,
  condition: true,
  color: true,
  material: true,
  measurements: true,
  customMeasurements: true,
  brand: true,
  model: true,
  productLink: true,
  purchase: true,
  originalPrice: true,
  priceEstimate: true,
  minPrice: true,
  priceFixed: true,
  exchange: true,
  features: true,
  defects: true,
  notes: true,
  photos: { where: { kind: 'ORIGINAL' }, orderBy: { position: 'asc' }, select: { id: true } },
  listing: {
    select: {
      title: true,
      description: true,
      price: true,
      priceNote: true,
      comparables: true,
      productName: true,
      productUrl: true,
      kpCategory: true,
      ownerEdited: true,
    },
  },
} satisfies Prisma.ItemSelect;

type Fields<T> = { [K in keyof T]: unknown };

const DETAIL_KEYS = Object.keys(AGENT_SOURCE).filter(
  (key) => key !== 'photos' && key !== 'listing',
);
const LISTING_KEYS = Object.keys(AGENT_SOURCE.listing.select);

function pick(value: Record<string, unknown>, keys: string[]) {
  return Object.fromEntries(keys.map((key) => [key, value[key]]));
}

/**
 * A short fingerprint of what the agent pulled. Market steps don't change it, so recording a sale
 * while the agent works is fine; an edit to the item, its photos or the listing text is not.
 */
export function sourceVersion(
  item: Fields<Omit<typeof AGENT_SOURCE, 'photos' | 'listing'>> & {
    photos: { id: string }[];
    listing: Fields<typeof AGENT_SOURCE.listing.select> | null;
  },
) {
  const source = {
    ...pick(item, DETAIL_KEYS),
    photos: item.photos.map((photo) => photo.id),
    listing: item.listing && pick(item.listing, LISTING_KEYS),
  };
  return createHash('sha256').update(stableJson(source)).digest('hex').slice(0, 16);
}

export function unauthorized() {
  return Response.json({ error: 'Missing or wrong agent token.' }, { status: 401 });
}

const httpUrl = z.url({ protocol: /^https?$/ });

export const listingSchema = z.object({
  title: z.string().trim().min(5).max(100),
  description: z.string().trim().min(20).max(5000),
  price: z.int().min(1).max(10_000_000),
  priceNote: z.string().trim().max(1500).nullish(),
  comparables: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(200),
        price: z.int().positive().nullish(),
        url: httpUrl.nullish(),
      }),
    )
    .max(20)
    .default([]),
  productName: z.string().trim().max(200).nullish(),
  productUrl: httpUrl.nullish(),
  /** Where to post it on KP, e.g. "Odeća | Muška › Jakne i šuškavci". */
  kpCategory: z.string().trim().max(120).nullish(),
});

export type ListingInput = z.infer<typeof listingSchema>;
