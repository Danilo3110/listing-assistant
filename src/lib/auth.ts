import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { nextCookies } from 'better-auth/next-js';
import { twoFactor } from 'better-auth/plugins';
import { db } from './db';
import { lanAddresses } from './lan';
import { SITE_NAME, SITE_URL } from './site';

// Development: trust this machine's LAN addresses too, so a phone on the same Wi-Fi can sign in.
const devOrigins =
  process.env.NODE_ENV === 'development'
    ? ['localhost', ...lanAddresses()].map((host) => `http://${host}:5186`)
    : [];

export const auth = betterAuth({
  // Falls back to SITE_URL, so BETTER_AUTH_URL needn't be set on Vercel.
  baseURL: process.env.BETTER_AUTH_URL ?? SITE_URL,
  trustedOrigins: devOrigins,
  database: prismaAdapter(db, { provider: 'postgresql' }),
  emailAndPassword: {
    enabled: true,
    // No open sign-up: the owner comes from the seed, everyone else from an invite (invites.ts).
    disableSignUp: true,
  },
  user: {
    // Exposed on the session user. input: false stops clients from setting it.
    additionalFields: {
      role: { type: 'string', defaultValue: 'user', input: false },
    },
  },
  plugins: [
    twoFactor({ issuer: SITE_NAME }),
    // Lets Server Actions set cookies. Must stay last.
    nextCookies(),
  ],
});
