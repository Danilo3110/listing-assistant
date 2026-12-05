import { createHash, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import type { Prisma } from '@/generated/prisma/client';

// The listings are written outside the app, by an AI agent in a chat (`npm run agent`).
// That script talks to /api/agent/* with a bearer token from the AGENT_TOKEN variable.

/**
 * The agent works on the owner's items only. People the owner invited write their listings in
 * the app themselves, so their items and photos are never sent to the agent.
 */
export const AGENT_ITEMS = { user: { role: 'owner' } } satisfies Prisma.ItemWhereInput;

const MIN_TOKEN_LENGTH = 32;

/** True when the request carries the agent token. Compared in constant time. */
export function isAgentRequest(request: Request, expected = process.env.AGENT_TOKEN) {
  if (!expected || expected.length < MIN_TOKEN_LENGTH) return false;
  const match = /^Bearer\s+(\S+)$/.exec(request.headers.get('authorization') ?? '');
  if (!match) return false;
  const digest = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(match[1]), digest(expected));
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
