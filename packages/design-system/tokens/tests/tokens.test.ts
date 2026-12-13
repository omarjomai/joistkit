import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { colorTokens, radiusTokens } from '../src/index.ts';

// A path string, not a URL: the jsdom test environment replaces the global URL class.
const css = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../tokens.css'), 'utf8');

describe('@joistkit/ds-tokens', () => {
  it('defines every named color token in tokens.css, and nothing else', () => {
    const defined = [...css.matchAll(/--color-([a-z-]+):/g)].map((m) => m[1]);
    expect(defined.sort()).toEqual([...colorTokens].sort());
  });

  it('defines every radius token', () => {
    for (const r of radiusTokens) expect(css).toContain(`--radius-${r}:`);
  });

  it('is a Tailwind @theme block', () => {
    expect(css).toMatch(/@theme\s*\{/);
  });
});
