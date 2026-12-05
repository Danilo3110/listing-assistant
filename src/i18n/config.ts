// The interface speaks Serbian and English. Listings themselves are always written in Serbian,
// because that's what buyers on KupujemProdajem read.

export const LOCALES = ['sr', 'en'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'sr';
export const LOCALE_COOKIE = 'locale';

/** Locale tags for Intl: Serbian in Latin script, and English with day-month dates. */
export const INTL_LOCALES: Record<Locale, string> = { sr: 'sr-Latn-RS', en: 'en-GB' };

export function isLocale(value: unknown): value is Locale {
  return LOCALES.includes(value as Locale);
}

/** Picks a supported language from an Accept-Language header, e.g. "en-US,en;q=0.9,sr;q=0.8". */
export function localeFromHeader(header: string | null): Locale {
  if (!header) return DEFAULT_LOCALE;
  const ranked = header
    .split(',')
    .map((part) => {
      const [tag, ...params] = part.trim().split(';');
      const quality = Number(
        params.find((param) => param.trim().startsWith('q='))?.split('=')[1] ?? 1,
      );
      return {
        language: tag.toLowerCase().split('-')[0],
        quality: Number.isNaN(quality) ? 0 : quality,
      };
    })
    .sort((a, b) => b.quality - a.quality);
  // Serbian, Croatian, Bosnian and Montenegrin speakers all read the Serbian interface.
  for (const { language } of ranked) {
    if (['sr', 'hr', 'bs', 'cnr', 'sh'].includes(language)) return 'sr';
    if (language === 'en') return 'en';
  }
  return DEFAULT_LOCALE;
}

export const THEMES = ['system', 'light', 'dark'] as const;
export type Theme = (typeof THEMES)[number];
export const THEME_COOKIE = 'theme';

export function isTheme(value: unknown): value is Theme {
  return THEMES.includes(value as Theme);
}
