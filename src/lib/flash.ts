// A one-time notice for the next page, for actions that end in a redirect. The cookie carries only
// a key from this list; the page shows its text once and clears the cookie.

export const FLASH_COOKIE = 'flash';

export const FLASH_KEYS = ['itemDeleted', 'signedOut'] as const;

export type FlashKey = (typeof FLASH_KEYS)[number];

export function isFlashKey(value: unknown): value is FlashKey {
  return FLASH_KEYS.includes(value as FlashKey);
}
