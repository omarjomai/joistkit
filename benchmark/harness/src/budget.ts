// Spend cap for a measured condition (analysis R4). `bench run` refuses to start a baseline or
// codebase attempt without a budget, or once recorded spend has reached it. Spend is recomputed from
// every attempt's evidence (restarts included), the same way the cost metric is.
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { adapters } from './agents/index.ts';
import { BenchError, nowIso, readJson, writeJson } from './io.ts';
import { cost } from './metrics/cost.ts';
import { round } from './metrics/quality.ts';
import { BENCH_ROOT, resultsDir } from './paths.ts';
import { AGENTS, Budget, Prices, type Condition } from './schemas.ts';

const budgetFile = (condition: Condition, root: string) => path.join(resultsDir(condition, root), 'budget.json');

export function readBudget(condition: Condition, root = BENCH_ROOT): Budget | null {
  const file = budgetFile(condition, root);
  return existsSync(file) ? readJson(file, Budget) : null;
}

/** Sets or changes the cap; every change is kept in `history`. */
export function setBudget(condition: Condition, usd: number, note: string, root = BENCH_ROOT): Budget {
  if (condition === 'smoke') throw new BenchError('Smoke runs have no budget', 2);
  if (!(usd > 0)) throw new BenchError('--usd must be a positive number', 2);
  const previous = readBudget(condition, root);
  const budget = Budget.parse({ usd, history: [...(previous?.history ?? []), { at: nowIso(), usd, note }] });
  writeJson(budgetFile(condition, root), budget);
  return budget;
}

/** API-equivalent spend of every attempt recorded for the condition, from evidence only. */
export function spentUsd(condition: Condition, root = BENCH_ROOT): number {
  let total = 0;
  for (const agent of AGENTS) {
    const agentDir = path.join(resultsDir(condition, root), agent);
    if (!existsSync(agentDir)) continue;
    for (const task of readdirSync(agentDir, { withFileTypes: true }).filter((d) => d.isDirectory())) {
      for (const attempt of readdirSync(path.join(agentDir, task.name)).filter((d) => /^attempt-\d+$/.test(d))) {
        const evidence = path.join(agentDir, task.name, attempt, 'evidence');
        const pricesFile = path.join(evidence, 'prices.json');
        if (!existsSync(pricesFile)) continue;
        total += cost(adapters[agent].normalize(evidence).usage, readJson(pricesFile, Prices)).usd;
      }
    }
  }
  return round(total, 4);
}

export interface BudgetStatus {
  usd: number;
  spentUsd: number;
}

export function assertWithinBudget(condition: Condition, root = BENCH_ROOT): BudgetStatus {
  const budget = readBudget(condition, root);
  if (!budget) throw new BenchError(`No budget for ${condition}: set one with bench budget --condition ${condition} --usd <amount>`);
  const spent = spentUsd(condition, root);
  if (spent >= budget.usd) {
    throw new BenchError(`Budget reached for ${condition}: $${spent} spent of $${budget.usd}. Raise it with bench budget if intended`);
  }
  return { usd: budget.usd, spentUsd: spent };
}
