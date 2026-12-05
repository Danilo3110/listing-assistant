import { NextResponse, type NextRequest } from 'next/server';
import { getSessionCookie } from 'better-auth/cookies';

// Pages that need a signed-in user.
export const PRIVATE_PATHS = ['/items', '/analytics', '/settings', '/users'];

export function isPrivatePath(pathname: string) {
  return PRIVATE_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

// A quick check that a session cookie exists, so visitors go straight to the sign-in page.
// It can't tell if the session is still valid: every page and action checks that itself
// (see requireUser in lib/session.ts).
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (isPrivatePath(pathname) && !getSessionCookie(request)) {
    return NextResponse.redirect(new URL('/login', request.url));
  }
  if (pathname === '/login' && getSessionCookie(request)) {
    return NextResponse.redirect(new URL('/items', request.url));
  }
}

export const config = {
  matcher: ['/items/:path*', '/analytics/:path*', '/settings/:path*', '/users/:path*', '/login'],
};
