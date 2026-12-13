// bench recheck (protocol §6): the guard that the files match manifest.json lives in recheck() itself,
// so every caller is guarded, not only the CLI. The common check set is a stub; the manifest, git
// bundles, run folders and events are real, in a throwaway kit.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CheckContext } from '../src/checks.ts';
import { appendEvent, readEvents } from '../src/events.ts';
import { BenchError, EXIT, writeJson } from '../src/io.ts';
import { recheck } from '../src/lifecycle.ts';
import { fingerprintOf, freeze, hashFiles } from '../src/manifest.ts';
import { parseRunId, runDir } from '../src/paths.ts';
import type { RunRecord, TaskValidation } from '../src/schemas.ts';
import { bundleWorkspace, initRepo, snapshot } from '../src/workspace.ts';
import { record, writeTaskSet } from './helpers.ts';

// paths.ts reads BENCH_ROOT when it loads, so the throwaway kit is set before the first import.
const kit = await vi.hoisted(async () => {
  const fs = await import('node:fs');
  const os = await import('node:os');
  const p = await import('node:path');
  const saved = { root: process.env.BENCH_ROOT, work: process.env.BENCH_WORK_DIR };
  const root = fs.mkdtempSync(p.join(os.tmpdir(), 'bench-lifecycle-kit-'));
  const work = fs.mkdtempSync(p.join(os.tmpdir(), 'bench-lifecycle-work-'));
  process.env.BENCH_ROOT = root;
  process.env.BENCH_WORK_DIR = work;
  return { root, work, saved };
});

const checkRuns = vi.hoisted(() => [] as unknown[]);

vi.mock('../src/checks.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/checks.ts')>()),
  runCommonChecks: async (c: unknown) => {
    checkRuns.push(c);
    return { passed: true, results: [] };
  },
}));

afterAll(() => {
  for (const [name, value] of [['BENCH_ROOT', kit.saved.root], ['BENCH_WORK_DIR', kit.saved.work]] as const) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
  rmSync(kit.root, { recursive: true, force: true });
  rmSync(kit.work, { recursive: true, force: true });
});

const IDS = Array.from({ length: 10 }, (_, i) => `T${String(i + 1).padStart(2, '0')}`);
const RUN = 'baseline-claude-code-T01-1';
const SMOKE_RUN = 'smoke-claude-code-SMOKE-1';
const T04_CHECK = path.join(kit.root, 'tasks', 'T04', 'acceptance', 'a.spec.ts');

/** What `bench validate-task --all` then `bench freeze` record when every task passes on the current files. */
function validateAndFreeze(kind: 'major' | 'patch'): string {
  const filesFingerprint = fingerprintOf(hashFiles(kit.root));
  const passed: TaskValidation = { failsOnStart: true, passesOnReference: true, seedPasses: true, beforePasses: true, acceptanceSeconds: 120, filesFingerprint, at: '2026-12-08T10:00:00.000Z' };
  writeFileSync(path.join(kit.root, 'validation.json'), JSON.stringify(Object.fromEntries(IDS.map((id) => [id, passed]))));
  return freeze(kind, kit.root).fingerprint;
}

/** A finished run: start and final commits in final.bundle, the start Semgrep report, `run.completed`. */
async function finishedRun(runId: string, over: Partial<RunRecord> = {}): Promise<{ dir: string; startCommit: string }> {
  const key = parseRunId(runId);
  const dir = runDir(key, kit.root);
  const ws = path.join(kit.work, 'workspaces', runId);
  mkdirSync(ws, { recursive: true });
  await initRepo(ws);
  writeFileSync(path.join(ws, 'app.txt'), 'start\n');
  const startCommit = await snapshot(ws, 'bench: start state');
  writeFileSync(path.join(ws, 'app.txt'), 'final\n');
  const finalCommit = await snapshot(ws, 'bench: final');
  await bundleWorkspace(ws, path.join(dir, 'evidence', 'final.bundle'));
  writeFileSync(path.join(dir, 'evidence', 'semgrep-start.json'), '{"results":[]}\n');
  writeJson(path.join(dir, 'run.json'), record({ runId, condition: key.condition, taskId: key.taskId, workspace: ws, startCommit, finalCommit, ...over }));
  appendEvent(dir, 'run.started');
  appendEvent(dir, 'run.completed');
  return { dir, startCommit };
}

beforeEach(() => {
  for (const d of [kit.root, kit.work]) for (const entry of readdirSync(d)) rmSync(path.join(d, entry), { recursive: true, force: true });
  checkRuns.length = 0;
  writeTaskSet(kit.root);
  mkdirSync(path.join(kit.root, 'tasks', 'SMOKE'), { recursive: true });
  writeFileSync(
    path.join(kit.root, 'tasks', 'SMOKE', 'contract.md'),
    '---\nid: SMOKE\ncategory: smoke\ntitle: Hello benchmark\nstart: empty\ntimeBoxMinutes: 30\nuiVocabulary:\n  en: ["Hello benchmark"]\n---\n\n## Goal\n\nSmoke task.\n',
  );
});

const MISMATCH = 'Task set does not match manifest; freeze the fix before rechecking: changed tasks/T04/acceptance/a.spec.ts';

describe('bench recheck: files must match the manifest (protocol §6)', () => {
  it('refuses when a check was changed but not frozen, before restoring or checking anything', async () => {
    validateAndFreeze('major');
    const { dir } = await finishedRun(RUN);
    writeFileSync(T04_CHECK, '// fixed but not frozen\n');

    const error = await recheck(RUN).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(BenchError);
    expect((error as BenchError).message).toBe(MISMATCH);
    expect((error as BenchError).exitCode).toBe(EXIT.protocol);
    expect(checkRuns).toEqual([]);
    expect(existsSync(path.join(kit.work, 'rechecks'))).toBe(false);
    expect(readEvents(dir).map((e) => e.type)).toEqual(['run.started', 'run.completed']);
  });

  it('keeps the CLI message and exit code', async () => {
    validateAndFreeze('major');
    await finishedRun(RUN);
    writeFileSync(T04_CHECK, '// fixed but not frozen\n');
    const cli = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'cli.ts');
    let status = 0;
    let stderr = '';
    try {
      execFileSync(process.execPath, [cli, 'recheck', RUN], { env: { ...process.env, BENCH_ROOT: kit.root, BENCH_WORK_DIR: kit.work }, stdio: 'pipe' });
    } catch (e) {
      const failure = e as { status: number; stderr: Buffer };
      status = failure.status;
      stderr = failure.stderr.toString();
    }
    expect(status).toBe(EXIT.protocol);
    expect(stderr.trim()).toBe(MISMATCH);
    expect(existsSync(path.join(kit.work, 'rechecks'))).toBe(false);
  });

  it('rechecks once the fix is frozen, and records the fingerprint of the set it ran on', async () => {
    validateAndFreeze('major');
    const { dir, startCommit } = await finishedRun(RUN);
    writeFileSync(T04_CHECK, '// fixed and frozen\n');
    const fixed = validateAndFreeze('patch');

    expect(await recheck(RUN)).toBe(true);
    expect(checkRuns).toHaveLength(1);
    expect(checkRuns[0]).toMatchObject({ startCommit, project: `recheck-${RUN}-1`, lane: 'claude-code', checkIndex: 1 } satisfies Partial<CheckContext>);
    expect(readEvents(dir).at(-1)).toMatchObject({ type: 'run.rechecked', data: { index: 1, passed: true, manifestFingerprint: fixed } });
  });

  it('does not guard smoke runs, which are outside the task set', async () => {
    validateAndFreeze('major');
    const { dir } = await finishedRun(SMOKE_RUN, { category: 'smoke', timeBoxMinutes: 30, manifestFingerprint: null });
    writeFileSync(T04_CHECK, '// fixed but not frozen\n');

    expect(await recheck(SMOKE_RUN)).toBe(true);
    expect(checkRuns).toHaveLength(1);
    expect(readEvents(dir).at(-1)?.type).toBe('run.rechecked');
  });
});
