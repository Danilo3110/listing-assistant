'use client';

import { createContext, use, useMemo, type ReactNode } from 'react';
import type { Locale } from './config';
import type { Messages } from './messages/sr';
import { createTranslator, type Translator } from './translator';

const I18nContext = createContext<Translator | null>(null);

/**
 * The root layout passes in the messages of the current language, so Client Components get
 * them without either language being part of the JavaScript bundle.
 */
export function I18nProvider({
  locale,
  messages,
  children,
}: {
  locale: Locale;
  messages: Messages;
  children: ReactNode;
}) {
  const translator = useMemo(() => createTranslator(locale, messages), [locale, messages]);
  return <I18nContext value={translator}>{children}</I18nContext>;
}

export function useI18n() {
  const translator = use(I18nContext);
  if (!translator) throw new Error('useI18n() needs an <I18nProvider> above it.');
  return translator;
}
