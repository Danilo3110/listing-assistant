'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { APIError } from 'better-auth/api';
import { auth } from './auth';
import { setFlash } from './flash-cookie';
import {
  clearSignInFailures,
  clientIp,
  isSignInLocked,
  recordSignInFailure,
} from './sign-in-limit';

// The email is echoed back to refill the form; the password never is.
export type SignInState = {
  error: 'missing' | 'credentials' | 'locked' | 'demo' | null;
  email: string;
};

export async function signIn(_previous: SignInState, formData: FormData): Promise<SignInState> {
  const email = String(formData.get('email') ?? '')
    .trim()
    .toLowerCase();
  const password = String(formData.get('password') ?? '');
  if (!email || !password) return { error: 'missing', email };

  const requestHeaders = await headers();
  const ip = clientIp(requestHeaders);
  if (await isSignInLocked(email, ip)) return { error: 'locked', email };

  let needsCode = false;
  try {
    const result = await auth.api.signInEmail({
      body: { email, password },
      headers: requestHeaders,
    });
    // With 2FA on, Better Auth sets a short-lived 2FA cookie instead of a session.
    needsCode = 'twoFactorRedirect' in result && result.twoFactorRedirect === true;
  } catch (error) {
    // One answer for a wrong email or password, so accounts can't be enumerated.
    if (!(error instanceof APIError)) throw error;
    await recordSignInFailure(email, ip);
    return { error: 'credentials', email };
  }
  await clearSignInFailures(email);
  redirect(needsCode ? '/login/code' : '/items');
}

export type CodeState = { error: 'code' | 'locked' | 'expired' | null };

/** Second sign-in step: an authenticator (TOTP) code or a backup code. */
export async function verifyCode(_previous: CodeState, formData: FormData): Promise<CodeState> {
  const code = String(formData.get('code') ?? '').replace(/\s/g, '');
  const backup = formData.get('mode') === 'backup';
  const trustDevice = formData.get('trust') === 'on';
  if (!code) return { error: 'code' };

  try {
    const body = { code, trustDevice };
    if (backup) await auth.api.verifyBackupCode({ body, headers: await headers() });
    else await auth.api.verifyTOTP({ body, headers: await headers() });
  } catch (error) {
    if (!(error instanceof APIError)) throw error;
    // Better Auth: 10 wrong codes lock the account for 15 minutes, 5 end this sign-in.
    if (error.status === 'TOO_MANY_REQUESTS') return { error: 'locked' };
    const reason = error.body?.code;
    if (reason === 'INVALID_TWO_FACTOR_COOKIE' || reason === 'TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE') {
      return { error: 'expired' };
    }
    return { error: 'code' };
  }
  redirect('/items');
}

export async function signOut() {
  await auth.api.signOut({ headers: await headers() });
  await setFlash('signedOut');
  redirect('/login');
}
