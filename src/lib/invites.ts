import { createHash, randomBytes } from 'node:crypto';
import type { Prisma } from '@/generated/prisma/client';
import type { InviteKind } from '@/generated/prisma/enums';
import { db } from './db';

// One-time sign-up and password-reset links. There is no email service: the owner shares them.

export const INVITE_DAYS = 7;
export const RESET_HOURS = 24;

const HOUR_MS = 60 * 60 * 1000;

export function newToken() {
  return randomBytes(32).toString('base64url');
}

/** Only the SHA-256 is stored, so a database leak can't open links. */
export function tokenId(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export function expiresAt(kind: InviteKind, now = new Date()) {
  const hours = kind === 'SIGNUP' ? INVITE_DAYS * 24 : RESET_HOURS;
  return new Date(now.getTime() + hours * HOUR_MS);
}

/** 43 base64url characters; anything else is refused without a database lookup. */
export function isToken(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value);
}

/** The invite if it has this kind and is unused and unexpired. */
export async function findInvite(token: string, kind: InviteKind, now = new Date()) {
  if (!isToken(token)) return null;
  const invite = await db.invite.findUnique({
    where: { id: tokenId(token) },
    select: {
      id: true,
      kind: true,
      expiresAt: true,
      usedAt: true,
      user: { select: { id: true, email: true, name: true } },
    },
  });
  if (!invite || invite.kind !== kind || invite.usedAt || invite.expiresAt <= now) return null;
  return invite;
}

/** Atomically marks the invite used: of two concurrent requests, only one gets true. */
export async function claimInvite(
  id: string,
  now = new Date(),
  client: Prisma.TransactionClient = db,
) {
  const { count } = await client.invite.updateMany({
    where: { id, usedAt: null, expiresAt: { gt: now } },
    data: { usedAt: now },
  });
  return count === 1;
}
