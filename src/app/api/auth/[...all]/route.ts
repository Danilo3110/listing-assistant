import { toNextJsHandler } from 'better-auth/next-js';
import { auth } from '@/lib/auth';

// The app signs in and out through Server Actions (src/lib/auth-actions.ts), and accounts are
// made from invitation links. Of Better Auth's HTTP endpoints only these stay open, so nobody can
// change a password or an email, or delete an account, through them. That matters most for the
// demo account, whose password is public.
const OPEN = new Set(['/api/auth/get-session', '/api/auth/sign-out', '/api/auth/ok']);

const handler = toNextJsHandler(auth);

function only(method: (request: Request) => Promise<Response>) {
  return (request: Request) =>
    OPEN.has(new URL(request.url).pathname)
      ? method(request)
      : Response.json({ error: 'Not found.' }, { status: 404 });
}

export const GET = only(handler.GET);
export const POST = only(handler.POST);
