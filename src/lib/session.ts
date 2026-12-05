import { cache } from 'react';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from './auth';
import { resetDemoIfDue } from './demo-reset';
import { requestOrigin } from './origin';

// The proxy only looks for a session cookie. The real check happens here, on every page,
// Server Action and route handler that touches someone's items.

/**
 * The signed-in user, or a redirect to the sign-in page. cache() shares one lookup per request.
 * For the demo account it's also where the nightly reset happens, before anything is read.
 */
export const requireUser = cache(async () => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect('/login');
  if (session.user.role === 'demo') {
    await resetDemoIfDue(session.user.id, await requestOrigin());
  }
  return session.user;
});

/** For route handlers, which answer 401 instead of redirecting. */
export async function getUser() {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user ?? null;
}
