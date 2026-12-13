// `bench plan` (FR-016, FR-017, research R12), `bench plan --adopt-manifest` and `bench status`.
import { randomInt } from 'node:crypto';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { deriveState, readEvents } from './events.ts';
import { BenchError, nowIso, readJson, writeJson } from './io.ts';
import { machineInfo } from './machine.ts';
import { verifySet } from './manifest.ts';
import { BENCH_ROOT, resultsDir, runDir, type RunKey } from './paths.ts';
import { AGENTS, RunPlan, RunRecord, TaskSetManifest, type Agent, type Condition } from './schemas.ts';
import { loadBenchmarkTasks } from './tasks.ts';

const planFile = (condition: Condition, root?: string) => path.join(resultsDir(condition, root), 'plan.json');

export function readPlan(condition: Condition, root?: string): RunPlan {
  if (!existsSync(planFile(condition, root))) throw new BenchError(`No plan for ${condition}; run bench plan --condition ${condition}`);
  return readJson(planFile(condition, root), RunPlan);
}

/** Deterministic PRNG so the recorded seed reproduces the order. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffledOrders(taskIds: readonly string[], seed: number): Record<Agent, string[]> {
  const rand = mulberry32(seed);
  const order = {} as Record<Agent, string[]>;
  for (const agent of AGENTS) {
    const ids = [...taskIds];
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [ids[i], ids[j]] = [ids[j]!, ids[i]!];
    }
    order[agent] = ids;
  }
  return order;
}

/** The frozen task set, refused unless every file still matches manifest.json. */
function frozenSet(root: string): { fingerprint: string; version: string } {
  const set = verifySet(root);
  if (!set.ok) throw new BenchError(`Task set does not match manifest: ${set.mismatches.join(', ')}`);
  return { fingerprint: set.fingerprint, version: readJson(path.join(root, 'manifest.json'), TaskSetManifest).version };
}

export async function createPlan(condition: Condition, seed?: number, root = BENCH_ROOT): Promise<RunPlan> {
  if (condition === 'smoke') throw new BenchError('Smoke runs are not planned', 2);
  if (existsSync(planFile(condition, root))) throw new BenchError(`${planFile(condition, root)} already exists; plans are never regenerated`);
  const set = frozenSet(root);
  const prngSeed = seed ?? randomInt(0, 2 ** 31 - 1);
  const plan = RunPlan.parse({
    condition,
    prngSeed,
    createdAt: nowIso(),
    manifestFingerprint: set.fingerprint,
    manifestVersion: set.version,
    manifestHistory: [],
    machine: await machineInfo(),
    order: shuffledOrders(loadBenchmarkTasks(root).map((t) => t.meta.id), prngSeed),
  });
  writeJson(planFile(condition, root), plan);
  return plan;
}

/**
 * Moves an existing plan to the task set frozen after a check fix (protocol §6): same seed, order and
 * machine; the replaced fingerprint and version are kept in `manifestHistory` with the reason.
 * Runs made on them count in the report only once rechecked on the new set (report.ts).
 */
export function adoptManifest(condition: Condition, reason: string, root = BENCH_ROOT): RunPlan {
  if (condition === 'smoke') throw new BenchError('Smoke runs are not planned', 2);
  if (!reason.trim()) throw new BenchError('--adopt-manifest needs --reason', 2);
  const plan = readPlan(condition, root);
  const set = frozenSet(root);
  if (set.fingerprint === plan.manifestFingerprint) throw new BenchError(`The ${condition} plan already uses task set ${plan.manifestVersion} (${set.fingerprint})`);
  const adopted = RunPlan.parse({
    ...plan,
    manifestFingerprint: set.fingerprint,
    manifestVersion: set.version,
    manifestHistory: [...plan.manifestHistory, { fingerprint: plan.manifestFingerprint, version: plan.manifestVersion, replacedAt: nowIso(), reason: reason.trim() }],
  });
  writeJson(planFile(condition, root), adopted);
  return adopted;
}

export interface StatusRow {
  agent: Agent;
  taskId: string;
  runId: string | null;
  state: string;
  elapsedMinutes: number | null;
  timeBoxMinutes: number | null;
}

export function status(condition: Condition): { rows: StatusRow[]; next: Partial<Record<Agent, string>> } {
  const plan = readPlan(condition);
  const rows: StatusRow[] = [];
  const next: Partial<Record<Agent, string>> = {};
  for (const agent of AGENTS) {
    for (const taskId of plan.order[agent] ?? []) {
      let attempt = 1;
      while (existsSync(runDir({ condition, agent, taskId, attempt: attempt + 1 }))) attempt++;
      const key: RunKey = { condition, agent, taskId, attempt };
      const dir = runDir(key);
      if (!existsSync(dir)) {
        rows.push({ agent, taskId, runId: null, state: 'not started', elapsedMinutes: null, timeBoxMinutes: null });
        next[agent] ??= taskId;
        continue;
      }
      const events = readEvents(dir);
      const record = readJson(path.join(dir, 'run.json'), RunRecord);
      const started = events.find((e) => e.type === 'run.started');
      rows.push({
        agent,
        taskId,
        runId: record.runId,
        state: deriveState(events),
        elapsedMinutes: started ? Math.round((Date.now() - Date.parse(started.at)) / 60000) : null,
        timeBoxMinutes: record.timeBoxMinutes,
      });
    }
  }
  return { rows, next };
}
