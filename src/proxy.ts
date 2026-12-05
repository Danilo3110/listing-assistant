import { NextResponse, type NextRequest } from 'next/server';
import { getSessionCookie } from 'better-auth/cookies';

export const PRIVATE_PATHS = ['/items', '/analytics', '/settings', '/admin', '/users'];

export function isPrivatePath(pathname: string) {
  return PRIVATE_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

// Only checks that a session cookie exists, not that it's valid: requireUser (lib/session.ts)
// does that on every page and action.
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (isPrivatePath(pathname) && !getSessionCookie(request)) {
    return NextResponse.redirect(new URL('/login', request.url));
  }
}

export const config = {
  matcher: [
    '/items/:path*',
    '/analytics/:path*',
    '/settings/:path*',
    '/admin/:path*',
    '/users/:path*',
  ],
};
