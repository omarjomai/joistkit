// Shared line rules for changed lines, attribution, rework and start-state text (research R5, R6).
import { readFileSync } from 'node:fs';
import { BENCH_ROOT } from '../paths.ts';
import path from 'node:path';

/** Blank or punctuation/operator-only lines carry no authorship signal. */
export function isTrivial(line: string): boolean {
  return /^[\s{}()[\];,.:<>/\\*'"`|&=+\-!?#~^%$@]*$/.test(line);
}

export const normalizeLine = (line: string): string => line.trim();

export function meaningfulLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map(normalizeLine)
    .filter((l) => !isTrivial(l));
}

/** Minimal glob matcher for the ignore list: `**`, `*`, `?` on forward-slash paths. */
export function globToRegExp(glob: string): RegExp {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i]!;
    if (c === '*' && glob[i + 1] === '*') {
      const slash = glob[i + 2] === '/';
      re += slash ? '(?:.*/)?' : '.*';
      i += slash ? 2 : 1;
    } else if (c === '*') re += '[^/]*';
    else if (c === '?') re += '[^/]';
    else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`);
}

export type PathFilter = (filePath: string) => boolean;

export function ignoreFilter(patterns: readonly string[]): PathFilter {
  const regexes = patterns.map(globToRegExp);
  return (filePath) => {
    const p = filePath.replace(/\\/g, '/').replace(/^\.\//, '');
    return regexes.some((r) => r.test(p));
  };
}

export function loadIgnore(configDir = path.join(BENCH_ROOT, 'config')): PathFilter {
  const { patterns } = JSON.parse(readFileSync(path.join(configDir, 'ignore.json'), 'utf8')) as { patterns: string[] };
  return ignoreFilter(patterns);
}

export interface DiffFile {
  path: string;
  added: string[];
  removed: string[];
  binary: boolean;
}

/** Parses `git diff --unified=0` output. */
export function parseUnifiedDiff(diff: string): DiffFile[] {
  const files: DiffFile[] = [];
  let current: DiffFile | null = null;
  for (const line of diff.split(/\r?\n/)) {
    if (line.startsWith('diff --git ')) {
      const m = / b\/(.*)$/.exec(line);
      current = { path: m?.[1] ?? '', added: [], removed: [], binary: false };
      files.push(current);
    } else if (!current) continue;
    else if (line.startsWith('+++ ')) {
      if (line !== '+++ /dev/null') current.path = line.slice(4).replace(/^b\//, '');
    } else if (line.startsWith('--- ')) continue;
    else if (line.startsWith('Binary files ')) current.binary = true;
    else if (line.startsWith('+')) current.added.push(line.slice(1));
    else if (line.startsWith('-')) current.removed.push(line.slice(1));
  }
  return files;
}
