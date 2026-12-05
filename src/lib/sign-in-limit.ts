import { db } from './db';

// Server Actions bypass Better Auth's rate limiter, so failed sign-ins are counted here, in the
// database every serverless instance shares.

const WINDOW_MS = 15 * 60 * 1000;
const LIMITS = {
  /** Per IP and account. */
  emailAndIp: 5,
  /** Per IP, across accounts. */
  ip: 20,
  /** Per account, across IPs. High so a stranger can't lock the owner out. */
  email: 50,
};

/** The client IP as Vercel sets it ("local" otherwise). Spoofable when not behind a proxy. */
export function clientIp(headers: Headers) {
  return (
    headers.get('x-real-ip') ?? headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local'
  );
}

export async function isSignInLocked(email: string, ip: string, now = new Date()) {
  const createdAt = { gte: new Date(now.getTime() - WINDOW_MS) };
  const [both, byIp, byEmail] = await Promise.all([
    db.signInFailure.count({ where: { email, ip, createdAt } }),
    db.signInFailure.count({ where: { ip, createdAt } }),
    db.signInFailure.count({ where: { email, createdAt } }),
  ]);
  return both >= LIMITS.emailAndIp || byIp >= LIMITS.ip || byEmail >= LIMITS.email;
}

export async function recordSignInFailure(email: string, ip: string, now = new Date()) {
  await db.$transaction([
    db.signInFailure.create({ data: { email, ip, createdAt: now } }),
    db.signInFailure.deleteMany({
      where: { createdAt: { lt: new Date(now.getTime() - WINDOW_MS) } },
    }),
  ]);
}

export async function clearSignInFailures(email: string) {
  await db.signInFailure.deleteMany({ where: { email } });
}
