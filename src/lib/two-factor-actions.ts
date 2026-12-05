'use server';

import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { APIError } from 'better-auth/api';
import { renderSVG } from 'uqr';
import { auth } from './auth';
import { requireUser } from './session';

// FormData instead of arguments keeps passwords out of the dev server log.

export type TwoFactorSetup =
  | { ok: true; qr: string; secret: string; backupCodes: string[] }
  | { ok: false; error: 'password' };

async function requireOwnAccount() {
  const user = await requireUser();
  // The demo password is public: a code set there would lock everyone else out.
  if (user.role === 'demo') notFound();
}

/** Checks the password and returns the TOTP setup. 2FA is on once confirmTwoFactor succeeds. */
export async function startTwoFactor(formData: FormData): Promise<TwoFactorSetup> {
  await requireOwnAccount();
  const password = String(formData.get('password') ?? '');
  let setup;
  try {
    setup = await auth.api.enableTwoFactor({
      body: { password, method: 'totp' },
      headers: await headers(),
    });
  } catch (error) {
    if (error instanceof APIError) return { ok: false, error: 'password' };
    throw error;
  }
  if (setup.method !== 'totp') throw new Error('Expected an authenticator app setup.');
  const { totpURI, backupCodes } = setup;
  const secret = new URL(totpURI).searchParams.get('secret') ?? '';
  return { ok: true, qr: renderSVG(totpURI, { border: 2 }), secret, backupCodes };
}

export async function confirmTwoFactor(formData: FormData) {
  await requireOwnAccount();
  const code = String(formData.get('code') ?? '').replace(/\s/g, '');
  try {
    await auth.api.verifyTOTP({ body: { code }, headers: await headers() });
  } catch (error) {
    if (error instanceof APIError) return { ok: false };
    throw error;
  }
  revalidatePath('/settings');
  return { ok: true };
}

export async function turnOffTwoFactor(formData: FormData) {
  await requireOwnAccount();
  const password = String(formData.get('password') ?? '');
  try {
    await auth.api.disableTwoFactor({ body: { password }, headers: await headers() });
  } catch (error) {
    if (error instanceof APIError) return { ok: false };
    throw error;
  }
  revalidatePath('/settings');
  return { ok: true };
}
