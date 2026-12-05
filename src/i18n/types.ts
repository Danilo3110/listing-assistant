/**
 * Word forms by count. Serbian has three ("1 slika", "2 slike", "5 slika"), English two.
 * `{count}` in the text is replaced by the formatted number.
 */
export type Plural = { one: string; few?: string; other: string };

export const plural = (one: string, few: string, other: string): Plural => ({ one, few, other });
