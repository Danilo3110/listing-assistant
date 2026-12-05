import { Fragment, createElement, type ReactNode } from 'react';
import { INTL_LOCALES, type Locale } from './config';
import type { Messages } from './messages/sr';
import type { Plural } from './types';

type Values = Record<string, string | number>;

/**
 * Everything a component needs to show text: the messages of one language and helpers that
 * fill in values and format numbers the way that language writes them.
 * Used on the server (getI18n) and in Client Components (useI18n) alike.
 */
export function createTranslator(locale: Locale, messages: Messages) {
  const intl = INTL_LOCALES[locale];
  const whole = new Intl.NumberFormat(intl, { maximumFractionDigits: 0 });
  const decimal = new Intl.NumberFormat(intl, { maximumFractionDigits: 1 });
  const rules = new Intl.PluralRules(intl);
  // Days are shown as they are in Serbia, where the owner is.
  const day = new Intl.DateTimeFormat(intl, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/Belgrade',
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

    /** Like format, but the values can be elements: "write {command}" with a <strong> inside. */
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

    /** "5. decembar 2026." in Serbian, "5 December 2026" in English. */
    date(value: Date) {
      return day.format(value);
    },

    /** A month of a chart, from "2026-12": "dec" in Serbian, "Dec" in English. */
    month(value: string) {
      return shortMonth.format(new Date(`${value}-01T00:00:00Z`));
    },

    /** "2026-12" -> "decembar 2026." in Serbian, "December 2026" in English. */
    monthYear(value: string) {
      return longMonth.format(new Date(`${value}-01T00:00:00Z`));
    },

    /** Axis ticks: 12500 -> "12,5 hilj." in Serbian, "12.5K" in English. */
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
