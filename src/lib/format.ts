// Numbers and plurals are formatted by src/i18n/translator.ts; file names don't depend on language.

const SERBIAN_LETTERS: Record<string, string> = { č: 'c', ć: 'c', š: 's', ž: 'z', đ: 'dj' };

/** "Zimska jakna Columbia, L" -> "zimska-jakna-columbia-l", for file and folder names. */
export function slugify(text: string, fallback = 'stvar') {
  const slug = text
    .toLowerCase()
    .replace(/[čćšžđ]/g, (letter) => SERBIAN_LETTERS[letter])
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50)
    .replace(/-+$/, '');
  return slug || fallback;
}

/** JSON with object keys sorted, so equal data gives equal text whatever the key order. */
export function stableJson(value: unknown) {
  return JSON.stringify(value, (_key, part: unknown) =>
    part && typeof part === 'object' && !Array.isArray(part)
      ? Object.fromEntries(Object.entries(part).sort(([a], [b]) => (a < b ? -1 : 1)))
      : part,
  );
}
