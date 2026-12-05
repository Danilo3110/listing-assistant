import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { nextCookies } from 'better-auth/next-js';
import { db } from './db';
import { lanAddresses } from './lan';
import { SITE_URL } from './site';

// In development the app is also opened from a phone, through this computer's local address.
const devOrigins =
  process.env.NODE_ENV === 'development'
    ? ['localhost', ...lanAddresses()].map((host) => `http://${host}:5186`)
    : [];

export const auth = betterAuth({
  // Same address as the app, so on Vercel BETTER_AUTH_URL doesn't have to be set by hand.
  baseURL: process.env.BETTER_AUTH_URL ?? SITE_URL,
  trustedOrigins: devOrigins,
  database: prismaAdapter(db, { provider: 'postgresql' }),
  emailAndPassword: {
    enabled: true,
    // The owner's account comes from `npm run db:seed`, everyone else's from an invitation link
    // (src/lib/invites.ts). There is no open sign-up.
    disableSignUp: true,
  },
  user: {
    // On the session's user, so pages know who may invite people and who has the demo account.
    // input: false keeps it out of anything a browser sends.
    additionalFields: {
      role: { type: 'string', defaultValue: 'user', input: false },
    },
  },
  // Lets Server Actions set the session cookie (sign in, sign out).
  plugins: [nextCookies()],
});
