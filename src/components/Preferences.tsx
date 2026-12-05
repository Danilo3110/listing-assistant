'use client';

import { useState, useTransition } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { setLocale } from '@/i18n/actions';
import { useI18n } from '@/i18n/client';
import { LOCALES, THEME_COOKIE, THEMES, type Theme } from '@/i18n/config';
import { iconButton } from './styles';

const THEME_ICONS = { system: Monitor, light: Sun, dark: Moon };
const YEAR_SECONDS = 60 * 60 * 24 * 365;

/** Switches the theme at once and keeps it in a cookie, so the server renders it next time. */
function applyTheme(theme: Theme) {
  const root = document.documentElement;
  if (theme === 'system') delete root.dataset.theme;
  else root.dataset.theme = theme;
  document.cookie = `${THEME_COOKIE}=${theme}; path=/; max-age=${YEAR_SECONDS}; samesite=lax`;
}

/** Language (SR / EN) and theme (device, light, dark), for the header. */
export default function Preferences({ theme: savedTheme }: { theme: Theme }) {
  const { locale, m } = useI18n();
  const [theme, setTheme] = useState(savedTheme);
  const [pending, startTransition] = useTransition();
  const ThemeIcon = THEME_ICONS[theme];

  function nextTheme() {
    const next = THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length];
    setTheme(next);
    applyTheme(next);
  }

  return (
    <div className="flex items-center gap-1">
      <div
        role="group"
        aria-label={m.prefs.language}
        className="flex rounded-full border border-line-strong p-0.5"
      >
        {LOCALES.map((option) => (
          <button
            key={option}
            type="button"
            lang={option}
            title={m.prefs.languageNames[option]}
            aria-label={m.prefs.languageNames[option]}
            aria-pressed={locale === option}
            disabled={pending}
            onClick={() => startTransition(() => setLocale(option))}
            className="min-h-8 min-w-9 cursor-pointer rounded-full px-2 text-[0.75rem] font-extrabold text-muted uppercase transition hover:text-ink disabled:cursor-progress aria-pressed:bg-ink aria-pressed:text-paper"
          >
            {option}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={nextTheme}
        title={m.prefs.themes[theme]}
        aria-label={m.prefs.themes[theme]}
        className={iconButton}
      >
        <ThemeIcon size={18} aria-hidden="true" />
      </button>
    </div>
  );
}
