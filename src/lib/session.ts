import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { auth } from './auth';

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

/** One session read per render, shared by the layout's menu and the page. */
const currentSession = cache(async () => auth.api.getSession({ headers: await currentHeaders() }));

/** The signed-in user, or a redirect to /login. */
export const requireUser = cache(async () => {
  const session = await currentSession();
  if (!session) redirect('/login');
  return session.user;
});

/** Null instead of a redirect: for route handlers (401) and optional checks like the menu. */
export async function getUser() {
  return (await currentSession())?.user ?? null;
}

/** The app's admin, i.e. the owner. Anyone else gets a 404, as if the page didn't exist. */
export async function requireOwner() {
  const user = await requireUser();
  if (user.role !== 'owner') notFound();
  return user;
}
