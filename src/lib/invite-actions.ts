'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { hashPassword } from 'better-auth/crypto';
import { z } from 'zod';
import { Prisma } from '@/generated/prisma/client';
import { isKey } from './action-input';
import { auth } from './auth';
import { db } from './db';
import { claimInvite, expiresAt, findInvite, newToken, tokenId } from './invites';
import { DEFAULT_SETTINGS } from './items';
import { requestOrigin } from './origin';
import { requireOwner } from './session';

// Only the owner creates links; anyone holding one can use it once without signing in.

export type LinkResult = { ok: true; url: string } | { ok: false };

export async function createInvite(): Promise<LinkResult> {
  const owner = await requireOwner();
  const token = newToken();
  await db.invite.create({
    data: {
      id: tokenId(token),
      kind: 'SIGNUP',
      createdById: owner.id,
      expiresAt: expiresAt('SIGNUP'),
    },
  });
  revalidatePath('/admin/users');
  return { ok: true, url: `${await requestOrigin()}/join/${token}` };
}

export async function createResetLink(userId: string): Promise<LinkResult> {
  const owner = await requireOwner();
  if (!isKey(userId)) return { ok: false };
  const user = await db.user.findUnique({ where: { id: userId }, select: { role: true } });
  // The demo password is public and must not change.
  if (!user || user.role === 'demo') return { ok: false };
  const token = newToken();
  await db.invite.create({
    data: {
      id: tokenId(token),
      kind: 'RESET',
      userId,
      createdById: owner.id,
      expiresAt: expiresAt('RESET'),
    },
  });
  revalidatePath('/admin/users');
  return { ok: true, url: `${await requestOrigin()}/reset/${token}` };
}

export async function revokeInvite(id: string) {
  const owner = await requireOwner();
  if (!isKey(id)) return;
  await db.invite.deleteMany({ where: { id, createdById: owner.id, usedAt: null } });
  revalidatePath('/admin/users');
}

export type JoinErrorCode = 'name' | 'email' | 'emailTaken' | 'password' | 'mismatch' | 'invalid';
export type JoinErrors = Partial<
  Record<'name' | 'email' | 'password' | 'passwordAgain' | 'form', JoinErrorCode>
>;
export type JoinState = { errors: JoinErrors; values: { name: string; email: string } };

const passwordSchema = z.string().min(8).max(128);

function readPasswords(formData: FormData, errors: JoinErrors) {
  const password = String(formData.get('password') ?? '');
  const again = String(formData.get('passwordAgain') ?? '');
  if (!passwordSchema.safeParse(password).success) errors.password = 'password';
  else if (password !== again) errors.passwordAgain = 'mismatch';
  return password;
}

/** Creates the invited account and signs the new user in. */
export async function joinWithInvite(
  token: string,
  _previous: JoinState,
  formData: FormData,
): Promise<JoinState> {
  const name = String(formData.get('name') ?? '')
    .trim()
    .slice(0, 80);
  const email = String(formData.get('email') ?? '')
    .trim()
    .toLowerCase();
  const values = { name, email };
  const errors: JoinErrors = {};
  if (!name) errors.name = 'name';
  if (!z.email().safeParse(email).success || email.length > 200) errors.email = 'email';
  const password = readPasswords(formData, errors);
  if (Object.keys(errors).length > 0) return { errors, values };

  const invite = await findInvite(token, 'SIGNUP');
  if (!invite) return { errors: { form: 'invalid' }, values };
  if (await db.user.findUnique({ where: { email }, select: { id: true } })) {
    return { errors: { email: 'emailTaken' }, values };
  }

  const id = randomUUID();
  const hash = await hashPassword(password);
  let joined;
  try {
    // Claimed with the account in one transaction: a failed sign-up leaves the invite unused.
    joined = await db.$transaction(async (tx) => {
      if (!(await claimInvite(invite.id, new Date(), tx))) return false;
      await tx.user.create({
        data: {
          id,
          name,
          email,
          role: 'user',
          accounts: {
            create: { id: randomUUID(), accountId: id, providerId: 'credential', password: hash },
          },
          settings: { create: DEFAULT_SETTINGS },
        },
      });
      return true;
    });
  } catch (error) {
    // The same email signed up a moment ago.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return { errors: { email: 'emailTaken' }, values };
    }
    throw error;
  }
  if (!joined) return { errors: { form: 'invalid' }, values };
  // The nextCookies plugin (lib/auth.ts) sets the session cookie on this response.
  await auth.api.signInEmail({ body: { email, password }, headers: await headers() });
  redirect('/items');
}

export type ResetState = { errors: JoinErrors };

/** Sets the new password and signs the account out everywhere. */
export async function resetWithLink(
  token: string,
  _previous: ResetState,
  formData: FormData,
): Promise<ResetState> {
  const errors: JoinErrors = {};
  const password = readPasswords(formData, errors);
  if (Object.keys(errors).length > 0) return { errors };

  const invite = await findInvite(token, 'RESET');
  if (!invite?.user) return { errors: { form: 'invalid' } };

  const userId = invite.user.id;
  const hash = await hashPassword(password);
  // Claimed with the new password in one transaction: a failed save leaves the link usable.
  const changed = await db.$transaction(async (tx) => {
    if (!(await claimInvite(invite.id, new Date(), tx))) return false;
    const account = await tx.account.findFirst({
      where: { userId, providerId: 'credential' },
      select: { id: true },
    });
    if (account) {
      await tx.account.update({ where: { id: account.id }, data: { password: hash } });
    } else {
      await tx.account.create({
        data: {
          id: randomUUID(),
          accountId: userId,
          providerId: 'credential',
          userId,
          password: hash,
        },
      });
    }
    await tx.session.deleteMany({ where: { userId } });
    return true;
  });
  if (!changed) return { errors: { form: 'invalid' } };
  redirect('/login?reset=1');
}
