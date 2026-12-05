'use server';

import { cookies } from 'next/headers';
import { isLocale, LOCALE_COOKIE } from './config';

const YEAR_SECONDS = 60 * 60 * 24 * 365;

/** Saves the language. Setting a cookie in a Server Action renders the current page again. */
export async function setLocale(locale: unknown) {
  if (!isLocale(locale)) return;
  (await cookies()).set(LOCALE_COOKIE, locale, {
    maxAge: YEAR_SECONDS,
    path: '/',
    sameSite: 'lax',
  });
}
