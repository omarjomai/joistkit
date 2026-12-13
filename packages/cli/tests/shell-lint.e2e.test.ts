// T046: the design-system lint config is wired into a generated shell (quickstart V8, SC-006).
// Each seeded violation in the start page fails `pnpm lint` and names its rule.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { exec, freshScratch, generate, ok } from './e2e-helpers.ts';

let shell: string;
let page: string;
let original: string;
beforeAll(() => {
  shell = generate('acme-portal', freshScratch('lint'));
  ok('pnpm', ['install', '--frozen-lockfile'], shell);
  page = path.join(shell, 'apps/web/src/start-page.tsx');
  original = readFileSync(page, 'utf8');
});

describe('design-system lint in a generated shell (V8)', () => {
  it('the fresh shell passes lint', () => {
    ok('pnpm', ['lint'], shell);
  });

  it.each([
    ['className="ml-2"', 'ds/no-physical-direction'],
    ['className="w-[13px]"', 'ds/no-arbitrary-value'],
    ['data-color="#ff0000"', 'ds/no-hex-color'],
  ])('%s fails lint with %s', (attribute, rule) => {
    const seeded = original.replace('<div>\n        <StatusBadge', `<div ${attribute}>\n        <StatusBadge`);
    expect(seeded).not.toBe(original);
    writeFileSync(page, seeded);
    try {
      const r = exec('pnpm', ['lint'], shell);
      expect(r.code).not.toBe(0);
      expect(r.out).toContain(rule);
    } finally {
      writeFileSync(page, original);
    }
  });
});
