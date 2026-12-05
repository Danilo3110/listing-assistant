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
  };
}

export type Translator = ReturnType<typeof createTranslator>;
