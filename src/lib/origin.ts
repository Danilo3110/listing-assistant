import { headers } from 'next/headers';

/** The address the current request came to, e.g. "https://oglas-studio.vercel.app". */
export async function requestOrigin() {
  const list = await headers();
  const host = list.get('x-forwarded-host') ?? list.get('host') ?? '127.0.0.1:5186';
  const local = /^(localhost|127\.|10\.|192\.168\.|\[::1\])/.test(host);
  const proto = list.get('x-forwarded-proto') ?? (local ? 'http' : 'https');
  return `${proto}://${host}`;
}
