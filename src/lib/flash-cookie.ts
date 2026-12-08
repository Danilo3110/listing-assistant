import { cookies } from 'next/headers';
import { FLASH_COOKIE, type FlashKey } from './flash';

/** For Server Actions that redirect. Readable by the page's script, which clears it. */
export async function setFlash(key: FlashKey) {
  (await cookies()).set(FLASH_COOKIE, key, { maxAge: 60, path: '/', sameSite: 'lax' });
}
