'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { APIError } from 'better-auth/api';
import { auth } from './auth';

// `email` is sent back so the form can show it again, the password never is.
export type SignInState = { error: 'missing' | 'credentials' | 'demo' | null; email: string };

export async function signIn(_previous: SignInState, formData: FormData): Promise<SignInState> {
  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  if (!email || !password) return { error: 'missing', email };

  try {
    // The nextCookies plugin (lib/auth.ts) sets the session cookie on this response.
    await auth.api.signInEmail({ body: { email, password }, headers: await headers() });
  } catch (error) {
    // Same answer for a wrong email and a wrong password, so it doesn't reveal which accounts exist.
    if (error instanceof APIError) return { error: 'credentials', email };
    throw error;
  }
  redirect('/items');
}

export async function signOut() {
  await auth.api.signOut({ headers: await headers() });
  redirect('/login');
}
