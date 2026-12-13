// SC-002 and FR-008: the fixture pages are built only from page primitives, and each page's
// not-applicable no-permission entry agrees with the API description.
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { pages } from '../fixture/notes/web/pages.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const pagesDir = path.resolve(here, '../fixture/notes/web/pages');
const pageFiles = readdirSync(pagesDir).map((f) => path.join(pagesDir, f));
const description = JSON.parse(readFileSync(path.resolve(here, '../../../primitives/tests/fixture/web/generated/openapi.json'), 'utf8')) as {
  paths: Record<string, Record<string, { security?: unknown[] }>>;
};

describe('fixture pages are built only from page primitives (SC-002)', () => {
  it('has the three example pages', () => {
    expect(pageFiles.map((f) => path.basename(f)).sort()).toEqual(['new-note.tsx', 'note-detail.tsx', 'notes-list.tsx']);
  });
  it.each(pageFiles.map((f) => [path.basename(f), f]))('%s has no request call, no API type and no JSX markup', (_name, file) => {
    const source = readFileSync(file, 'utf8');
    expect(source).not.toMatch(/\bfetch\s*\(|XMLHttpRequest|\baxios\b/);
    expect(source).not.toMatch(/^\s*(export\s+)?(interface|type)\s+\w+/m);
    expect(source).not.toMatch(/<[A-Za-z]/);
    expect(source).toMatch(/define(List|Form|Detail)Page\(/);
  });
});

describe('not-applicable states agree with the API description (FR-008)', () => {
  const isPublic = (operation: string) => Object.values(description.paths[operation] ?? {}).every((o) => Array.isArray(o.security) && o.security.length === 0);
  it.each(pages.map((p) => [p.id, p] as const))('%s records no-permission as not applicable exactly when all its operations are public', (_id, page) => {
    expect(page.operations.every((op) => description.paths[op] !== undefined)).toBe(true);
    const allPublic = page.operations.every(isPublic);
    expect(page.notApplicable['no-permission'] !== undefined).toBe(allPublic);
  });
  it('form pages record loading and empty as not applicable', () => {
    for (const page of pages.filter((p) => p.kind === 'form')) expect(Object.keys(page.notApplicable)).toEqual(expect.arrayContaining(['loading', 'empty']));
  });
});
