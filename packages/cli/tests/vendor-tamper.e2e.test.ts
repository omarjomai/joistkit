// T051 (003), extended in 004, 004b and 005: every vendored package (the design-system packages, the
// primitives packages and the check package) is pinned by the lockfile (research R4, constitution I). Changing one byte of
// a vendored .tgz must make the frozen install fail, so an edited vendored package cannot pass CI.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { exec, freshScratch, generate } from './e2e-helpers.ts';

let shell: string;
beforeAll(() => {
  shell = generate('acme-portal', freshScratch('tamper'));
});

const vendored = () =>
  readdirSync(path.join(shell, 'vendor'), { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .flatMap((d) => readdirSync(path.join(shell, 'vendor', d.name)).map((f) => path.join('vendor', d.name, f)))
    .sort();

describe('vendored packages are integrity-pinned', () => {
  it('vendors the design-system, primitives and check packages', () => {
    expect(vendored().map((f) => path.basename(f).replace(/-\d+\.\d+\.\d+\.tgz$/, ''))).toEqual([
      // Sorted by path: vendor/design-system/ before vendor/joistkit/.
      'joistkit-ds-components',
      'joistkit-ds-patterns',
      'joistkit-ds-tokens',
      'joistkit-eslint-config-ds',
      'joistkit-checks',
      'joistkit-primitives',
      'joistkit-web-primitives',
    ]);
  });

  it('a one-byte change to any vendored .tgz fails pnpm install --frozen-lockfile', () => {
    for (const rel of vendored()) {
      const tgz = path.join(shell, rel);
      const original = readFileSync(tgz);
      const bytes = Buffer.from(original);
      // Flip a byte inside the gzip stream (past the 10-byte header), so the archive content changes.
      bytes[Math.floor(bytes.length / 2)] = (bytes[Math.floor(bytes.length / 2)] as number) ^ 0xff;
      writeFileSync(tgz, bytes);
      try {
        const r = exec('pnpm', ['install', '--frozen-lockfile'], shell);
        expect(r.code, rel).not.toBe(0);
        console.log(`tamper ${rel}: pnpm said: ${r.out.split('\n').filter((l) => /ERR|integrity|tarball|EINTEGRITY/i.test(l)).slice(0, 2).join(' | ')}`);
      } finally {
        writeFileSync(tgz, original);
      }
    }
  });
});
