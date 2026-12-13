// FR-004: no `any` in the package's public signatures. The source uses no `any` at all, so the
// emitted declarations cannot contain one either.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const src = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../src');
const files = readdirSync(src, { recursive: true, withFileTypes: true }).filter((d) => d.isFile() && d.name.endsWith('.ts')).map((d) => path.join(d.parentPath, d.name));

describe('no any (FR-004)', () => {
  it('finds no `any` type in the package source', () => {
    const hits = files.flatMap((f) =>
      readFileSync(f, 'utf8')
        .split('\n')
        .map((line, i) => ({ f: path.relative(src, f), i: i + 1, code: line.replace(/\/\/.*$/, '').replace(/^\s*\*.*$/, '') }))
        .filter((l) => /(:\s*any\b|<any\b|\bas any\b|any\[\]|,\s*any\b)/.test(l.code))
        .map((l) => `${l.f}:${l.i}`),
    );
    expect(files.length).toBeGreaterThan(10);
    expect(hits).toEqual([]);
  });
});
