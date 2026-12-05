import { cache } from 'react';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from './auth';

// The proxy only looks for a session cookie. The real check happens here, on every page,
// Server Action and route handler that touches someone's items.

/** The signed-in user, or a redirect to the sign-in page. cache() shares one lookup per request. */
export const requireUser = cache(async () => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect('/login');
  return session.user;
});

/** For route handlers, which answer 401 instead of redirecting. */
export async function getUser() {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user ?? null;
}
