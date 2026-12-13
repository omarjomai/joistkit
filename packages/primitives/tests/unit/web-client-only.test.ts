// SC-002: the fixture's web code reaches the API only through the generated client: no direct
// request calls and no hand-written API types.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../fixture/web');
const files = readdirSync(web, { recursive: true, withFileTypes: true })
  .filter((d) => d.isFile() && /\.(ts|tsx)$/.test(d.name))
  .map((d) => path.join(d.parentPath, d.name));
const handWritten = files.filter((f) => !f.includes(`${path.sep}generated${path.sep}`));

describe('web source uses only the generated client (SC-002)', () => {
  it('has hand-written web files to check', () => {
    expect(handWritten.map((f) => path.basename(f))).toEqual(['notes-client.ts']);
  });
  it('finds 0 direct request calls in hand-written web code; only the generated client calls fetch', () => {
    const calls = (f: string) => /\bfetch\s*\(|XMLHttpRequest|\baxios\b/.test(readFileSync(f, 'utf8'));
    expect(handWritten.filter(calls)).toEqual([]);
    expect(files.filter(calls).map((f) => path.basename(f))).toEqual(['api.ts']);
  });
  it('finds 0 hand-written API types', () => {
    const hits = handWritten.filter((f) => /^\s*(export\s+)?(interface|type)\s+\w+/m.test(readFileSync(f, 'utf8')));
    expect(hits).toEqual([]);
  });
});
