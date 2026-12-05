// Absolute address of the app. On Vercel the production domain is known automatically,
// locally it falls back to the dev server.
export const SITE_URL =
  process.env.SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : 'http://127.0.0.1:5186');

export const SITE_NAME = 'Oglas Studio';
