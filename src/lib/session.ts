import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from './auth';
import { resetDemoIfDue } from './demo-reset';
import { requestOrigin } from './origin';

// The real session check; the proxy only looks for the cookie.

/**
 * Request headers with the current cookies. When a Server Action replaces the session cookie
 * (2FA on/off), the re-render in the same request sees it in cookies() but not in headers().
 */
async function currentHeaders() {
  const current = new Headers(await headers());
  current.set('cookie', (await cookies()).toString());
  return current;
}

/** The signed-in user, or a redirect to /login. Runs the demo's nightly reset before any read. */
export const requireUser = cache(async () => {
  const session = await auth.api.getSession({ headers: await currentHeaders() });
  if (!session) redirect('/login');
  if (session.user.role === 'demo') {
    await resetDemoIfDue(session.user.id, await requestOrigin());
  }
  return session.user;
});

/** For route handlers: null instead of a redirect, so they can answer 401. */
export async function getUser() {
  const session = await auth.api.getSession({ headers: await currentHeaders() });
  return session?.user ?? null;
}
