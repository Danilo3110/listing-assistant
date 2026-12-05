'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { hashPassword } from 'better-auth/crypto';
import { z } from 'zod';
import { auth } from './auth';
import { db } from './db';
import { claimInvite, expiresAt, findInvite, newToken, tokenId } from './invites';
import { DEFAULT_SETTINGS } from './items';
import { requestOrigin } from './origin';
import { requireUser } from './session';

// Only the owner makes links. Whoever has a link can use it once, without signing in.

async function requireOwner() {
  const user = await requireUser();
  if (user.role !== 'owner') notFound();
  return user;
}

export type LinkResult = { ok: true; url: string } | { ok: false };

/** A link that lets someone create an account: valid 7 days, once. */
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
  revalidatePath('/users');
  return { ok: true, url: `${await requestOrigin()}/join/${token}` };
}

/** A link that sets a new password for one of the accounts: valid 24 hours, once. */
export async function createResetLink(userId: string): Promise<LinkResult> {
  const owner = await requireOwner();
  const user = await db.user.findUnique({ where: { id: userId }, select: { role: true } });
  // The demo account's password is public and stays as it is.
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
  revalidatePath('/users');
  return { ok: true, url: `${await requestOrigin()}/reset/${token}` };
}

export async function revokeInvite(id: string) {
  const owner = await requireOwner();
  await db.invite.deleteMany({ where: { id, createdById: owner.id, usedAt: null } });
  revalidatePath('/users');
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

/** Creates the account the invitation is for and signs the new user in. */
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
  if (!(await claimInvite(invite.id))) return { errors: { form: 'invalid' }, values };

  const id = randomUUID();
  await db.user.create({
    data: {
      id,
      name,
      email,
      role: 'user',
      accounts: {
        create: {
          id: randomUUID(),
          accountId: id,
          providerId: 'credential',
          password: await hashPassword(password),
        },
      },
      settings: { create: DEFAULT_SETTINGS },
    },
  });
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
  if (!invite?.user || !(await claimInvite(invite.id))) return { errors: { form: 'invalid' } };

  const userId = invite.user.id;
  const hash = await hashPassword(password);
  const account = await db.account.findFirst({
    where: { userId, providerId: 'credential' },
    select: { id: true },
  });
  await db.$transaction([
    account
      ? db.account.update({ where: { id: account.id }, data: { password: hash } })
      : db.account.create({
          data: {
            id: randomUUID(),
            accountId: userId,
            providerId: 'credential',
            userId,
            password: hash,
          },
        }),
    db.session.deleteMany({ where: { userId } }),
  ]);
  redirect('/login?reset=1');
}
