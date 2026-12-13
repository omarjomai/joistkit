import { ESLint } from 'eslint';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import tseslint from 'typescript-eslint';
import { describe, expect, it } from 'vitest';
import ds from '../index.js';

const eslint = new ESLint({
  overrideConfigFile: true,
  overrideConfig: [{ files: ['**/*.{ts,tsx}'], languageOptions: { parser: tseslint.parser } }, ...ds],
});

async function lint(code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath: 'page.tsx' });
  return (result?.messages ?? []).map((m) => m.message.split(':')[0] ?? '');
}

const jsx = (className: string) => `export const A = () => <div className="${className}" />;`;

describe('@joistkit/eslint-config-ds (contracts/design-system-packages.md, Rules)', () => {
  it.each([
    'ms-2 me-4 ps-3 pe-1 text-start text-end start-0 end-0',
    'border-s border-e rounded-s-lg rounded-e rounded-lg border-lime-500 border-red-500',
    'bg-surface text-primary w-12 left',
    'text-left-aligned-label',
  ])('passes logical, token-based classes: %s', async (cls) => {
    expect(await lint(jsx(cls))).toEqual([]);
  });

  it('passes a fragment link and a non-color hash', async () => {
    expect(await lint(`export const a = '#main'; export const b = 'issue #12'; export const c = '&#123;';`)).toEqual([]);
  });

  it.each([
    [`export const c = '#ff0000';`, 'ds/no-hex-color'],
    [`export const c = '#FFF';`, 'ds/no-hex-color'],
    [jsx('bg-[#123456]'), 'ds/no-hex-color'],
    ['export const c = `color: #00ff00aa`;', 'ds/no-hex-color'],
  ])('fails a hex color: %s', async (code, rule) => {
    expect(await lint(code)).toContain(rule);
  });

  it.each(['w-[13px]', 'p-4 mt-[2rem]', 'md:grid-cols-[1fr_2fr]'])('fails an arbitrary value: %s', async (cls) => {
    expect(await lint(jsx(cls))).toEqual(['ds/no-arbitrary-value']);
  });

  it.each(['ml-2', 'p-1 mr-4', 'pl-0', 'pr-6', 'left-0', 'right-2', 'text-left', 'text-right', 'border-l', 'border-r-2', 'rounded-l-lg', 'rounded-r', 'md:ml-4', '-ml-1'])(
    'fails a physical direction: %s',
    async (cls) => {
      expect(await lint(jsx(cls))).toEqual(['ds/no-physical-direction']);
    },
  );

  it('the starter components and patterns themselves pass the rules', async () => {
    const roots = ['../../components/src/', '../../patterns/src/'].map((p) => new URL(p, import.meta.url));
    const files = roots.flatMap((root) =>
      readdirSync(root)
        .filter((f) => f.endsWith('.tsx'))
        .map((f) => fileURLToPath(new URL(f, root))),
    );
    expect(files.length).toBeGreaterThan(3);
    const results = await eslint.lintFiles(files);
    expect(results.flatMap((r) => r.messages.map((m) => `${r.filePath}: ${m.message}`))).toEqual([]);
  });
});
