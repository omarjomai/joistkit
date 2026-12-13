import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

// The fingerprint of the files a verify run checked (FR-022; data-model.md "Fingerprint"): one
// line per file, "sha256 of the bytes, two spaces, path", sorted by path; the fingerprint is the
// sha256 of those lines. Files the root .gitignore ignores, .git/ and .joist/ are left out.
// A reviewer can reproduce it with `sha256sum`.

const ALWAYS_OUT = ['.git/', '.joist/'];
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0); // code-unit order, not locale order

/** The patterns of a .gitignore file that the templates use: comments, !, a trailing or leading /, *, ** and ?. */
function ignoreMatcher(lines: string[]): (rel: string, isDir: boolean) => boolean {
  const rules: { re: RegExp; negate: boolean; dirOnly: boolean }[] = [];
  for (const raw of lines) {
    let p = raw.trim();
    if (p === '' || p.startsWith('#')) continue;
    const negate = p.startsWith('!');
    if (negate) p = p.slice(1);
    const dirOnly = p.endsWith('/');
    if (dirOnly) p = p.slice(0, -1);
    const anchored = p.includes('/');
    if (p.startsWith('/')) p = p.slice(1);
    let re = '';
    for (let i = 0; i < p.length; i++) {
      const c = p[i] as string;
      if (c === '*' && p[i + 1] === '*') {
        const slashAfter = p[i + 2] === '/';
        re += slashAfter ? '(?:.*/)?' : '.*';
        i += slashAfter ? 2 : 1;
      } else if (c === '*') re += '[^/]*';
      else if (c === '?') re += '[^/]';
      else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
    }
    rules.push({ re: new RegExp(`^${anchored ? '' : '(?:.*/)?'}${re}$`), negate, dirOnly });
  }
  return (rel, isDir) => {
    let ignored = false;
    for (const rule of rules) if ((!rule.dirOnly || isDir) && rule.re.test(rel)) ignored = !rule.negate;
    return ignored;
  };
}

/** One "sha256  path" line per checked file, sorted by path. */
export function fingerprintLines(root: string): string[] {
  const gitignore = path.join(root, '.gitignore');
  const ignored = ignoreMatcher([...(existsSync(gitignore) ? readFileSync(gitignore, 'utf8').split(/\r?\n/) : []), ...ALWAYS_OUT]);
  const files: string[] = [];
  const walk = (rel: string) => {
    for (const entry of readdirSync(path.join(root, rel), { withFileTypes: true })) {
      const r = rel === '' ? entry.name : `${rel}/${entry.name}`;
      if (entry.isDirectory()) {
        if (!ignored(r, true)) walk(r);
      } else if (entry.isFile() && !ignored(r, false)) files.push(r);
    }
  };
  walk('');
  return files.sort(compare).map((file) => `${createHash('sha256').update(readFileSync(path.join(root, file))).digest('hex')}  ${file}`);
}

export interface Fingerprint {
  files: number;
  sha256: string;
}

export function fingerprint(root: string): Fingerprint {
  const lines = fingerprintLines(root);
  return { files: lines.length, sha256: createHash('sha256').update(lines.map((line) => `${line}\n`).join('')).digest('hex') };
}
