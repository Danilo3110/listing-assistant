// The public demo account. Its sign-in is published on purpose (README and the sign-in page), so
// people can try the app: it can change everything except photos, and its sample items are put
// back every night (src/lib/demo-reset.ts).

export const DEMO_EMAIL = 'demo@oglas-studio.example';
export const DEMO_PASSWORD = 'probaj-demo';
export const DEMO_NAME = 'Demo';

/** Sample photos are shared by every reset: they live under this prefix and are never deleted. */
export const DEMO_PREFIX = 'demo/';
