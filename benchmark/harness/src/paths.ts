import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Agent, Condition } from './schemas.ts';

/** benchmark/ folder. Overridable for tests. */
export const BENCH_ROOT = process.env.BENCH_ROOT ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

export const benchPath = (...parts: string[]): string => path.join(BENCH_ROOT, ...parts);

/**
 * Root of all agent work, outside benchmark/ and outside the operator's home (research R2).
 * Each agent has its own subtree, group-owned by that agent's user, that the other agent cannot read.
 */
export const workRoot = (): string => process.env.BENCH_WORK_DIR ?? '/srv/bench-work';

export const agentRoot = (agent: Agent): string => path.join(workRoot(), agent);

/** Agent configuration home (CLAUDE_CONFIG_DIR / CODEX_HOME): empty at setup, readable by the harness. */
export const agentHome = (agent: Agent): string => path.join(agentRoot(agent), 'home');

export const agentRunsDir = (agent: Agent): string => path.join(agentRoot(agent), 'runs');

/** Operator-only scratch for rechecks; agents never see it. */
export const recheckRoot = (): string => path.join(workRoot(), 'rechecks');

export const operatorHome = (): string => os.homedir();

export const runIdOf = (condition: Condition, agent: Agent, taskId: string, attempt: number): string =>
  `${condition}-${agent}-${taskId}-${attempt}`;

export interface RunKey {
  condition: Condition;
  agent: Agent;
  taskId: string;
  attempt: number;
}

export function parseRunId(runId: string): RunKey {
  const parts = runId.split('-');
  const attempt = Number(parts.pop());
  const taskId = parts.pop();
  const condition = parts.shift();
  const agent = parts.join('-');
  if (!taskId || !condition || !agent || !Number.isInteger(attempt)) throw new Error(`Invalid run id: ${runId}`);
  return { condition: condition as Condition, agent: agent as Agent, taskId, attempt };
}

export const resultsDir = (condition: Condition, root = BENCH_ROOT): string => path.join(root, 'results', condition);

export const taskResultsDir = (condition: Condition, agent: Agent, taskId: string, root = BENCH_ROOT): string =>
  path.join(resultsDir(condition, root), agent, taskId);

export const runDir = (key: RunKey, root = BENCH_ROOT): string =>
  path.join(taskResultsDir(key.condition, key.agent, key.taskId, root), `attempt-${key.attempt}`);

export const evidenceDir = (key: RunKey, root = BENCH_ROOT): string => path.join(runDir(key, root), 'evidence');
