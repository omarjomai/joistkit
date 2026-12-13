// An organization's slug (FR-007): from its name, lower case, Latin letters and digits joined by
// `-`; `org` when the name has none (an Arabic name, say); when taken, `-` and 4 random characters.
import { randomBytes } from 'node:crypto';

export function slugFrom(name: string): string {
  const base = name
    .normalize('NFKD')
    // Accents become their base letter: "é" is "e" and a combining mark, which is dropped.
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '');
  return base === '' ? 'org' : base;
}

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';

/** The base with `-` and 4 random characters, for a taken slug. */
export function withSuffix(base: string): string {
  const suffix = [...randomBytes(4)].map((b) => ALPHABET[b % ALPHABET.length]).join('');
  return `${base}-${suffix}`;
}
