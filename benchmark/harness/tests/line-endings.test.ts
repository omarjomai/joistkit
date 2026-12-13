import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { BENCH_ROOT } from '../src/paths.ts';

const TEXT = /\.(sh|ts|mjs|json|md|ya?ml)$/;
const SKIP = new Set(['node_modules', 'results', 'test-results', 'playwright-report']);

function textFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (SKIP.has(e.name)) return [];
    const p = path.join(dir, e.name);
    return e.isDirectory() ? textFiles(p) : TEXT.test(e.name) ? [p] : [];
  });
}

describe('line endings', () => {
  // Shell scripts with CRLF fail in WSL with "syntax error near unexpected token $'do\r'"; files edited
  // on Windows can silently pick them up (found 2026-10-18).
  it('keeps every kit text file on LF', () => {
    const crlf = textFiles(BENCH_ROOT)
      .filter((f) => readFileSync(f, 'utf8').includes('\r'))
      .map((f) => path.relative(BENCH_ROOT, f));
    expect(crlf).toEqual([]);
  });
});
