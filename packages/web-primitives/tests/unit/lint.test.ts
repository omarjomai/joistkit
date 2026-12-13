// SC-005: the page patterns, Button and the fixture pages pass the design-system lint, and no page
// or pattern sets a text direction by hand (the app sets dir on <html>).
import ds from '../../../design-system/eslint-config/index.js';
import { ESLint } from 'eslint';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import tseslint from 'typescript-eslint';
import { describe, expect, it } from 'vitest';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const list = (dir: string) => readdirSync(path.join(root, dir), { recursive: true, withFileTypes: true }).filter((d) => d.isFile() && /\.tsx?$/.test(d.name)).map((d) => path.join(d.parentPath, d.name));
const files = [
  ...list('packages/design-system/patterns/src'),
  ...list('packages/design-system/components/src'),
  ...list('packages/web-primitives/src'),
  ...list('packages/web-primitives/tests/fixture/notes/web'),
];

const eslint = new ESLint({
  cwd: root,
  overrideConfigFile: true,
  overrideConfig: [{ files: ['**/*.{ts,tsx}'], languageOptions: { parser: tseslint.parser } }, ...ds],
});

describe('design-system lint on patterns and pages (SC-005)', () => {
  it('checks the new sources', () => {
    expect(files.length).toBeGreaterThan(20);
  });
  it('finds 0 design-system findings', async () => {
    const results = await eslint.lintFiles(files);
    const messages = results.flatMap((r) => r.messages.map((m) => `${path.relative(root, r.filePath)}:${m.line} ${m.message}`));
    expect(messages).toEqual([]);
  });
  it('sets no text direction by hand', () => {
    const hits = files.filter((f) => /\bdir=|direction\s*:|\b(ltr|rtl)\b['"]/.test(readFileSync(f, 'utf8')));
    expect(hits.map((f) => path.relative(root, f))).toEqual([]);
  });
});
