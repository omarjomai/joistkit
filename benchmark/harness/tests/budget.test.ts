import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { assertWithinBudget, readBudget, setBudget, spentUsd } from '../src/budget.ts';
import { t } from './helpers.ts';

const PRICES = {
  currency: 'USD',
  unit: 'per million tokens',
  source: 'test',
  date: '2026-10-18',
  models: { m: { inputPerMTok: 3, outputPerMTok: 15, cacheReadPerMTok: 0, cacheWritePerMTok: 0 } },
};

/** One Claude Code attempt whose transcript costs $3 + $1.50 = $4.50. */
function recordAttempt(root: string, task: string, attempt: number): void {
  const evidence = path.join(root, 'results', 'baseline', 'claude-code', task, `attempt-${attempt}`, 'evidence');
  mkdirSync(evidence, { recursive: true });
  writeFileSync(path.join(evidence, 'prices.json'), JSON.stringify(PRICES));
  const message = { type: 'assistant', message: { id: `${task}-${attempt}`, model: 'm', content: [], usage: { input_tokens: 1_000_000, output_tokens: 100_000 } } };
  writeFileSync(path.join(evidence, 'transcript.raw.jsonl'), JSON.stringify({ at: t(0), data: message }));
}

describe('spend cap (analysis R4)', () => {
  it('refuses to run before a budget is set', () => {
    const root = mkdtempSync(path.join(os.tmpdir(), 'bench-budget-'));
    expect(() => assertWithinBudget('baseline', root)).toThrow(/No budget for baseline/);
  });

  it('sums every attempt, restarts included, and keeps the budget history', () => {
    const root = mkdtempSync(path.join(os.tmpdir(), 'bench-budget-'));
    recordAttempt(root, 'T01', 1);
    recordAttempt(root, 'T01', 2);
    recordAttempt(root, 'T02', 1);
    expect(spentUsd('baseline', root)).toBe(13.5);

    setBudget('baseline', 20, 'estimate from smoke runs', root);
    expect(assertWithinBudget('baseline', root)).toEqual({ usd: 20, spentUsd: 13.5 });

    setBudget('baseline', 13.5, 'tightened', root);
    expect(() => assertWithinBudget('baseline', root)).toThrow(/Budget reached for baseline: \$13.5 spent of \$13.5/);
    expect(readBudget('baseline', root)?.history.map((h) => h.usd)).toEqual([20, 13.5]);
  });

  it('rejects budgets for smoke runs and non-positive amounts', () => {
    const root = mkdtempSync(path.join(os.tmpdir(), 'bench-budget-'));
    expect(() => setBudget('smoke', 5, 'x', root)).toThrow(/no budget/);
    expect(() => setBudget('baseline', 0, 'x', root)).toThrow(/positive/);
  });
});
