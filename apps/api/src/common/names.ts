/**
 * Name search helpers. Tamil names are spelled many ways in English
 * (Sivalingam / Shivalingam, Murugan / Murukan, Selvarajah / Chelvarasa), so
 * besides a normalised copy of each name we store a sound-alike key that
 * folds the common transliteration differences together.
 */

const TAMIL_BLOCK = '஀-௿';

export function normalizeText(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(new RegExp(`[^a-z0-9${TAMIL_BLOCK}\\s]`, 'g'), ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const FOLDS: [RegExp, string][] = [
  [/zh/g, 'l'],
  [/sh/g, 's'],
  [/ch/g, 's'],
  [/th/g, 't'],
  [/dh/g, 't'],
  [/ph/g, 'p'],
  [/bh/g, 'p'],
  [/kh/g, 'k'],
  [/gh/g, 'k'],
  [/j/g, 's'],
  [/g/g, 'k'],
  [/d/g, 't'],
  [/b/g, 'p'],
  [/w/g, 'v'],
  [/f/g, 'p'],
  [/z/g, 's'],
  [/q/g, 'k'],
  [/x/g, 'ks'],
  [/c/g, 'k'],
  [/y/g, 'i'],
  [/ee/g, 'i'],
  [/oo/g, 'u'],
  [/ou/g, 'u'],
  [/h/g, ''],
  [/(.)\1+/g, '$1'],
];

/** Sound-alike key for one word written in English letters. */
export function phoneticWord(word: string): string {
  let w = normalizeText(word).replace(/[^a-z]/g, '');
  for (const [pattern, replacement] of FOLDS) w = w.replace(pattern, replacement);
  return w;
}

/** Sound-alike key for a whole name or query: each word folded, joined by spaces. */
export function phoneticKey(text: string): string {
  return normalizeText(text)
    .split(' ')
    .map(phoneticWord)
    .filter(Boolean)
    .join(' ');
}

export function searchFields(names: (string | null | undefined)[]): { searchText: string; searchKey: string } {
  const present = names.filter((n): n is string => Boolean(n && n.trim()));
  return {
    searchText: normalizeText(present.join(' ')),
    searchKey: phoneticKey(present.join(' ')),
  };
}

export function slugify(value: string): string {
  return (
    value
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'memorial'
  );
}
