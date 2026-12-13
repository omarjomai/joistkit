// Task-set fingerprinting, validation and freezing (FR-001, FR-005, FR-009, research R7).
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadAgentConfig } from './agents/index.ts';
import { runAcceptance } from './checks.ts';
import { BenchError, EXIT, nowIso, readJson, writeJson } from './io.ts';
import { BENCH_ROOT } from './paths.ts';
import { AGENTS, Prices, TaskSetManifest, TaskValidation, type Category } from './schemas.ts';
import { BENCHMARK_TASK_IDS, loadBenchmarkTasks, loadTask, type Task } from './tasks.ts';
import { materializeStart } from './workspace.ts';

/** Everything that defines the benchmark. SMOKE is excluded; it never enters the frozen set. */
const COVERED = ['tasks', 'seeds', 'config', 'stack-profile.md', 'review-checklist.md', 'playwright.config.ts'];
const EXCLUDED = /^tasks\/SMOKE\//;

const sha256 = (data: string | Buffer): string => `sha256:${createHash('sha256').update(data).digest('hex')}`;

function listFiles(root: string, rel: string): string[] {
  const abs = path.join(root, rel);
  if (!existsSync(abs)) return [];
  if (statSync(abs).isFile()) return [rel];
  return readdirSync(abs)
    .sort()
    .flatMap((name) => listFiles(root, `${rel}/${name}`));
}

export function hashFiles(root = BENCH_ROOT): Record<string, string> {
  const files: Record<string, string> = {};
  for (const rel of COVERED.flatMap((c) => listFiles(root, c)).filter((f) => !EXCLUDED.test(f)).sort()) {
    files[rel] = sha256(readFileSync(path.join(root, rel)));
  }
  return files;
}

export const fingerprintOf = (files: Record<string, string>): string => sha256(JSON.stringify(Object.entries(files).sort()));

const manifestFile = (root: string) => path.join(root, 'manifest.json');
const validationFile = (root: string) => path.join(root, 'validation.json');

export interface SetCheck {
  ok: boolean;
  fingerprint: string;
  mismatches: string[];
}

export function verifySet(root = BENCH_ROOT): SetCheck {
  if (!existsSync(manifestFile(root))) return { ok: false, fingerprint: '', mismatches: ['manifest.json missing (run bench freeze)'] };
  const manifest = readJson(manifestFile(root), TaskSetManifest);
  const current = hashFiles(root);
  const mismatches = [
    ...Object.keys(manifest.files).filter((f) => current[f] === undefined).map((f) => `removed ${f}`),
    ...Object.keys(current).filter((f) => manifest.files[f] === undefined).map((f) => `added ${f}`),
    ...Object.keys(current).filter((f) => manifest.files[f] !== undefined && manifest.files[f] !== current[f]).map((f) => `changed ${f}`),
  ];
  return { ok: mismatches.length === 0, fingerprint: manifest.fingerprint, mismatches };
}

const EXPECTED_COUNTS: Partial<Record<Category, number>> = { 'create-app': 3, 'add-feature': 4, 'change-feature': 3 };
const TARGET_MIX = { generic: 40, partlyReusable: 30, domainSpecific: 30 } as const;

/** FR-001 split, FR-005 mix (weighted by time box = expected effort), FR-006 left to review. */
export function checkSetRules(tasks: readonly Task[]): string[] {
  const problems: string[] = [];
  const ids = tasks.map((t) => t.meta.id).sort();
  if (JSON.stringify(ids) !== JSON.stringify([...BENCHMARK_TASK_IDS])) problems.push(`expected tasks T01–T10, found ${ids.join(', ') || 'none'}`);
  for (const [category, expected] of Object.entries(EXPECTED_COUNTS)) {
    const n = tasks.filter((t) => t.meta.category === category).length;
    if (n !== expected) problems.push(`${category}: ${n} tasks, expected ${expected}`);
  }
  const weight = tasks.reduce((s, t) => s + t.meta.timeBoxMinutes, 0);
  if (weight > 0) {
    for (const key of Object.keys(TARGET_MIX) as (keyof typeof TARGET_MIX)[]) {
      const avg = tasks.reduce((s, t) => s + (t.meta.effortMix?.[key] ?? 0) * t.meta.timeBoxMinutes, 0) / weight;
      if (Math.abs(avg - TARGET_MIX[key]) > 10) problems.push(`effort mix ${key} is ${avg.toFixed(1)}%, target ${TARGET_MIX[key]}% ± 10`);
    }
  }
  return problems;
}

/** plan.md Performance Goals: one acceptance check run, before phase and both builds included (research R8). */
const ACCEPTANCE_LIMIT_SECONDS = 600;

/**
 * Acceptance must fail on the start state and pass on the reference; the seed must pass its suite.
 * With a `before/` folder, both checks first run it on the start state, and it must pass there.
 */
export async function validateTask(id: string, root = BENCH_ROOT): Promise<TaskValidation> {
  const task = loadTask(id, root);
  if (!task.meta.reference) throw new BenchError(`${id} has no reference`);
  const beforeSpecs = path.join(task.dir, 'before');
  const hasBefore = existsSync(beforeSpecs);
  if (hasBefore && task.meta.start === 'empty') throw new BenchError(`${id}: before/ specs need a seeded start state`);
  const work = mkdtempSync(path.join(os.tmpdir(), `bench-validate-${id}-`));
  // Kept after the run (outside the frozen files) so a failed validation can be diagnosed.
  const logFile = path.join(root, 'results', 'validation', `${id}.log`);
  mkdirSync(path.dirname(logFile), { recursive: true });
  writeFileSync(logFile, `validate-task ${id} ${nowIso()}\n`);
  const specsDir = path.join(task.dir, 'acceptance');
  try {
    const startDir = path.join(work, 'start');
    await materializeStart(task.meta.start, startDir);
    const before = hasBefore ? { appDir: startDir, specsDir: beforeSpecs } : undefined;
    const onStart = await runAcceptance({ appDir: startDir, specsDir, project: `validate-${id}-start`, lane: 'validate', logFile, before });
    const failsOnStart = !onStart.passed;

    let seedPasses = true;
    if (task.meta.start !== 'empty') {
      const suite = path.join(root, 'seeds', `${task.meta.start.split('@')[0]}.suite`);
      if (!existsSync(suite)) throw new BenchError(`Seed suite missing: ${suite}`);
      seedPasses = (await runAcceptance({ appDir: startDir, specsDir: suite, project: `validate-${id}-seed`, lane: 'validate', logFile })).passed;
    }

    const refDir = path.join(work, 'reference');
    const patch = task.meta.reference.patch ? path.join(task.dir, task.meta.reference.patch) : undefined;
    await materializeStart(task.meta.reference.seed, refDir, patch);
    const t0 = Date.now();
    const onReference = await runAcceptance({ appDir: refDir, specsDir, project: `validate-${id}-ref`, lane: 'validate', logFile, before });
    const acceptanceSeconds = Math.round((Date.now() - t0) / 1000);

    const result: TaskValidation = {
      failsOnStart,
      passesOnReference: onReference.passed && acceptanceSeconds <= ACCEPTANCE_LIMIT_SECONDS,
      seedPasses,
      beforePasses: !hasBefore || (onStart.before === 'passed' && onReference.before === 'passed'),
      acceptanceSeconds,
      filesFingerprint: fingerprintOf(hashFiles(root)),
      at: nowIso(),
    };
    const all = existsSync(validationFile(root)) ? (JSON.parse(readFileSync(validationFile(root), 'utf8')) as Record<string, TaskValidation>) : {};
    writeJson(validationFile(root), { ...all, [id]: result });
    return result;
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

/** What `validate-task` passes and `freeze` requires; an entry without `beforePasses` predates the before step. */
export const isValid = (v: TaskValidation | undefined): boolean => !!v && v.failsOnStart && v.passesOnReference && v.seedPasses && v.beforePasses === true;

function bump(version: string, kind: 'major' | 'minor' | 'patch'): string {
  const [maj = 0, min = 0, pat = 0] = version.split('.').map(Number);
  if (kind === 'major') return `${maj + 1}.0.0`;
  if (kind === 'minor') return `${maj}.${min + 1}.0`;
  return `${maj}.${min}.${pat + 1}`;
}

export function freeze(kind: 'major' | 'minor' | 'patch' = 'major', root = BENCH_ROOT): TaskSetManifest {
  const tasks = loadBenchmarkTasks(root);
  const problems = checkSetRules(tasks);

  const files = hashFiles(root);
  const fingerprint = fingerprintOf(files);
  const validation = existsSync(validationFile(root))
    ? (JSON.parse(readFileSync(validationFile(root), 'utf8')) as Record<string, TaskValidation>)
    : {};
  for (const t of tasks) {
    const v = validation[t.meta.id];
    if (!isValid(v)) problems.push(`${t.meta.id} not validated or failed validation`);
    else if (v!.filesFingerprint !== fingerprint) problems.push(`${t.meta.id} validated before the latest file changes; re-run validate-task`);
  }

  const prices = readJson(path.join(root, 'config', 'prices.json'), Prices);
  for (const agent of AGENTS) {
    const config = loadAgentConfig(agent, path.join(root, 'config'));
    if (!config.model) problems.push(`${agent}: model not pinned`);
    else if (!prices.models[config.model]) problems.push(`${agent}: no price for model ${config.model}`);
  }
  if (!existsSync(path.join(root, 'config', 'semgrep-rules.yml'))) problems.push('config/semgrep-rules.yml missing');
  if (problems.length) throw new BenchError(`Cannot freeze:\n- ${problems.join('\n- ')}`, EXIT.failed);

  const previous = existsSync(manifestFile(root)) ? readJson(manifestFile(root), TaskSetManifest).version : null;
  const manifest: TaskSetManifest = {
    version: previous ? bump(previous, kind) : '1.0.0',
    frozenAt: nowIso(),
    files,
    fingerprint,
    validation: Object.fromEntries(tasks.map((t) => [t.meta.id, validation[t.meta.id]!])),
  };
  writeJson(manifestFile(root), manifest);
  return manifest;
}
