import { toNextJsHandler } from 'better-auth/next-js';
import { auth } from '@/lib/auth';

// Sign-in runs through Server Actions, so only these Better Auth endpoints stay open: nobody can
// change a password or email, or delete an account, over HTTP (the demo password is public).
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
