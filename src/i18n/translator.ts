import { Fragment, createElement, type ReactNode } from 'react';
import { INTL_LOCALES, type Locale } from './config';
import type { Messages } from './messages/sr';
import type { Plural } from './types';

type Values = Record<string, string | number>;

/** Messages plus locale-aware formatters, shared by getI18n (server) and useI18n (client). */
export function createTranslator(locale: Locale, messages: Messages) {
  const intl = INTL_LOCALES[locale];
  const whole = new Intl.NumberFormat(intl, { maximumFractionDigits: 0 });
  const decimal = new Intl.NumberFormat(intl, { maximumFractionDigits: 1 });
  const rules = new Intl.PluralRules(intl);
  // Dates show in Serbian time, where the owner is.
  const zone = { timeZone: 'Europe/Belgrade' } as const;
  const day = new Intl.DateTimeFormat(intl, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    ...zone,
  });
  const weekday = new Intl.DateTimeFormat(intl, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    ...zone,
  });
  const shortDay = new Intl.DateTimeFormat(intl, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...zone,
  });
  const time = new Intl.DateTimeFormat(intl, {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    ...zone,
  });
  const shortMonth = new Intl.DateTimeFormat(intl, { month: 'short', timeZone: 'UTC' });
  const longMonth = new Intl.DateTimeFormat(intl, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const compact = new Intl.NumberFormat(intl, { notation: 'compact', maximumFractionDigits: 1 });
  const percent = new Intl.NumberFormat(intl, { style: 'percent', maximumFractionDigits: 0 });

  /** "Slika {number}" + { number: 2 } -> "Slika 2". Unknown placeholders are left as they are. */
  function format(template: string, values: Values = {}) {
    return template.replace(/\{(\w+)\}/g, (match, key: string) =>
      key in values ? String(values[key]) : match,
    );
  }

  return {
    locale,
    m: messages,
    format,

    /** Picks the word form for `count` and fills in {count}. */
    plural(forms: Plural, count: number, values: Values = {}) {
      const rule = rules.select(count);
      const template =
        (rule === 'one' ? forms.one : rule === 'few' ? forms.few : undefined) ?? forms.other;
      return format(template, { count: whole.format(count), ...values });
    },

    /** Like format, but values may be React elements. */
    rich(template: string, values: Record<string, ReactNode>) {
      return template.split(/(\{\w+\})/).map((part, index) => {
        const key = /^\{(\w+)\}$/.exec(part)?.[1];
        return createElement(Fragment, { key: index }, key && key in values ? values[key] : part);
      });
    },

    /** 4500 -> "4.500 din" in Serbian, "4,500 RSD" in English. */
    price(value: number) {
      return format(messages.common.price, { amount: whole.format(value) });
    },

    /** 60.5 -> "60,5" in Serbian, "60.5" in English. */
    cm(value: number) {
      return decimal.format(value);
    },

    date(value: Date, { withWeekday = false } = {}) {
      return (withWeekday ? weekday : day).format(value);
    },

    shortDate(value: Date) {
      return shortDay.format(value);
    },

    dateTime(value: Date, { long = false } = {}) {
      const date = long ? weekday.format(value) : shortDay.format(value);
      return format(messages.common.dateTime, { date, time: time.format(value) });
    },

    /** 412_300_000 -> "412 MB", 1_000_000_000 -> "1 GB". */
    bytes(value: number) {
      return value >= 1e9 ? `${decimal.format(value / 1e9)} GB` : `${whole.format(value / 1e6)} MB`;
    },

    /** "2026-12" -> "dec" in Serbian, "Dec" in English. */
    month(value: string) {
      return shortMonth.format(new Date(`${value}-01T00:00:00Z`));
    },

    /** "2026-12" -> "decembar 2026." in Serbian, "December 2026" in English. */
    monthYear(value: string) {
      return longMonth.format(new Date(`${value}-01T00:00:00Z`));
    },

    /** 12500 -> "12,5 hilj." in Serbian, "12.5K" in English. */
    compact(value: number) {
      return value < 10_000 ? whole.format(value) : compact.format(value);
    },

    /** 0.12 -> "12%". */
    percent(value: number) {
      return percent.format(value);
    },
  };
}

export type Translator = ReturnType<typeof createTranslator>;
