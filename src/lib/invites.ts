import { createHash, randomBytes } from 'node:crypto';
import type { InviteKind } from '@/generated/prisma/enums';
import { db } from './db';

// One-time links the owner makes: an invitation to create an account (valid 7 days) or a link to
// set a new password (valid 24 hours). There is no email service, so the owner sends the link
// themselves. The link carries a random token and only its SHA-256 is stored.

export const INVITE_DAYS = 7;
export const RESET_HOURS = 24;

const HOUR_MS = 60 * 60 * 1000;

/** 32 random bytes, safe in a URL. */
export function newToken() {
  return randomBytes(32).toString('base64url');
}

/** The stored id of a token: its SHA-256, so the database alone can't be used to open a link. */
export function tokenId(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export function expiresAt(kind: InviteKind, now = new Date()) {
  const hours = kind === 'SIGNUP' ? INVITE_DAYS * 24 : RESET_HOURS;
  return new Date(now.getTime() + hours * HOUR_MS);
}

/** Tokens are 43 characters of base64url. Anything else is refused before a database lookup. */
export function isToken(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value);
}

/** The link's invite if it's still good: the right kind, not used and not expired. */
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

/**
 * Marks the invite used, unless someone got there first: of two requests with the same link,
 * only one gets true.
 */
export async function claimInvite(id: string, now = new Date()) {
  const { count } = await db.invite.updateMany({
    where: { id, usedAt: null, expiresAt: { gt: now } },
    data: { usedAt: now },
  });
  return count === 1;
}
