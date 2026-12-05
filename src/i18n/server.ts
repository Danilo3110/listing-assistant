import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import {
  isLocale,
  isTheme,
  localeFromHeader,
  LOCALE_COOKIE,
  THEME_COOKIE,
  type Locale,
  type Theme,
} from './config';
import { en } from './messages/en';
import { sr, type Messages } from './messages/sr';
import { createTranslator } from './translator';

export const MESSAGES: Record<Locale, Messages> = { sr, en };

/** The language picked with the switcher, or else the browser's preferred one. */
export const getLocale = cache(async (): Promise<Locale> => {
  const saved = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (isLocale(saved)) return saved;
  return localeFromHeader((await headers()).get('accept-language'));
});

export const getI18n = cache(async () => {
  const locale = await getLocale();
  return createTranslator(locale, MESSAGES[locale]);
});

/** "system" follows the device's light or dark setting through CSS alone. */
export async function getTheme(): Promise<Theme> {
  const saved = (await cookies()).get(THEME_COOKIE)?.value;
  return isTheme(saved) ? saved : 'system';
}
