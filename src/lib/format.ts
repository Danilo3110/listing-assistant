// Numbers and word forms are formatted by the translator (src/i18n/translator.ts), in the
// interface language. File names are the same in every language.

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
