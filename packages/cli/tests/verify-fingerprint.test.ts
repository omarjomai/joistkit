// T016: the fingerprint of the checked files (FR-022; data-model.md "Fingerprint"). One line per
// file, "sha256 of the bytes, two spaces, path" as sha256sum prints it, sorted by path; the
// fingerprint is the sha256 of those lines. Files the root .gitignore ignores, .git/ and
// .joist/ are left out.
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { fingerprint, fingerprintLines } from '../src/fingerprint.ts';

const scratch = mkdtempSync(path.join(tmpdir(), 'joist-fingerprint-'));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));
const sha = (data: string | Buffer) => createHash('sha256').update(data).digest('hex');

let n = 0;
function tree(files: Record<string, string | Buffer>): string {
  const root = path.join(scratch, `tree-${++n}`);
  for (const [rel, data] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    writeFileSync(path.join(root, rel), data);
  }
  return root;
}

describe('the fingerprint of the checked files', () => {
  it('lists every file as "sha256, two spaces, path" with forward slashes, sorted by path in code-unit order', () => {
    const bytes = Buffer.from([0, 255, 13, 10, 7]);
    const root = tree({ 'b.txt': 'b\n', 'Z.txt': 'z\n', 'src/a.ts': 'export const a = 1;\r\n', 'src/deep/image.bin': bytes });
    expect(fingerprintLines(root)).toEqual([
      `${sha('z\n')}  Z.txt`,
      `${sha('b\n')}  b.txt`,
      `${sha('export const a = 1;\r\n')}  src/a.ts`,
      `${sha(bytes)}  src/deep/image.bin`,
    ]);
  });

  it('is the sha256 of those lines, each ended by a line feed (what `sha256sum` over the list gives)', () => {
    const root = tree({ 'one.txt': '1', 'two/2.txt': '2' });
    const lines = [`${sha('1')}  one.txt`, `${sha('2')}  two/2.txt`];
    expect(fingerprint(root)).toEqual({ files: 2, sha256: sha(lines.map((l) => `${l}\n`).join('')) });
  });

  it('leaves out what the root .gitignore ignores, and always .git/ and .joist/', () => {
    const root = tree({
      '.gitignore': ['# comment', '', 'node_modules/', 'dist/', '*.log', '!keep.log', '.env*', '/build', 'docs/**/draft.md', 'tmp?.txt'].join('\n'),
      'kept.ts': 'x',
      'node_modules/pkg/index.js': 'x',
      'apps/api/node_modules/pkg/index.js': 'x',
      'dist/out.js': 'x',
      'apps/api/dist/out.js': 'x',
      'app.log': 'x',
      'logs/other.log': 'x',
      'keep.log': 'x',
      '.env': 'x',
      '.env.local': 'x',
      'build/out.js': 'x',
      'apps/build/kept.js': 'x',
      'docs/a/b/draft.md': 'x',
      'docs/final.md': 'x',
      'tmp1.txt': 'x',
      'tmp10.txt': 'x',
      '.git/config': 'x',
      '.joist/verify-report.json': 'x',
      '.joist/tmp/lint.json': 'x',
    });
    expect(fingerprintLines(root).map((l) => l.slice(66))).toEqual(['.gitignore', 'apps/build/kept.js', 'docs/final.md', 'keep.log', 'kept.ts', 'tmp10.txt']);
  });

  it('without a .gitignore leaves out only .git/ and .joist/', () => {
    const root = tree({ 'a.txt': 'a', 'node_modules/x.js': 'x', '.git/HEAD': 'x', '.joist/x.json': 'x' });
    expect(fingerprintLines(root).map((l) => l.slice(66))).toEqual(['a.txt', 'node_modules/x.js']);
  });

  it('changes when a checked file changes, and not when an ignored file changes', () => {
    const root = tree({ '.gitignore': 'dist/\n', 'a.txt': 'a', 'dist/out.js': 'x' });
    const before = fingerprint(root);
    writeFileSync(path.join(root, 'dist/out.js'), 'changed');
    mkdirSync(path.join(root, '.joist'), { recursive: true });
    writeFileSync(path.join(root, '.joist/verify-report.md'), 'report');
    expect(fingerprint(root)).toEqual(before);
    writeFileSync(path.join(root, 'a.txt'), 'b');
    expect(fingerprint(root).sha256).not.toBe(before.sha256);
    writeFileSync(path.join(root, 'a.txt'), 'a');
    writeFileSync(path.join(root, 'new.txt'), '');
    expect(fingerprint(root).files).toBe(before.files + 1);
  });
});
