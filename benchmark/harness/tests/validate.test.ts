// bench validate-task (research R7, R8) with Docker, Mailpit and Playwright replaced by FakeDocker and
// seed checkouts replaced by marker files: which tree each spec folder ran on decides its outcome.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fingerprintOf, hashFiles, isValid, validateTask } from '../src/manifest.ts';
import type { ProcOptions, ProcResult } from '../src/proc.ts';
import { TaskValidation } from '../src/schemas.ts';
import { FakeDocker } from './fake-docker.ts';
import { writeContract } from './helpers.ts';

const proc = vi.hoisted(() => ({ run: undefined as undefined | ((cmd: string, args: string[], opts?: ProcOptions) => Promise<ProcResult>) }));
const materialized = vi.hoisted(() => [] as { start: string; dir: string; patch: string | undefined }[]);

vi.mock('../src/proc.ts', () => {
  const run = (cmd: string, args: string[], opts?: ProcOptions) => proc.run!(cmd, args, opts);
  const runOk = async (cmd: string, args: string[], opts?: ProcOptions) => {
    const r = await run(cmd, args, opts);
    if (r.code !== 0) throw new Error(`${cmd} ${args.join(' ')} failed (${r.code})`);
    return r.stdout;
  };
  return { run, runOk };
});

// A checkout is a folder with tree.txt naming what it holds, e.g. `S2-workflow@reference+reference.patch`.
vi.mock('../src/workspace.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/workspace.ts')>();
  const fs = await import('node:fs');
  const p = await import('node:path');
  return {
    ...actual,
    materializeStart: async (start: string, dir: string, patch?: string) => {
      materialized.push({ start, dir, patch });
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(p.join(dir, 'tree.txt'), patch ? `${start}+${p.basename(patch)}` : start);
    },
  };
});

const START = 'S2-workflow@T09';
const REFERENCE = 'S2-workflow@reference+reference.patch';

interface Scenario {
  acceptance: (tree: string, volume: string[]) => boolean;
  seed: (tree: string) => boolean;
  before: (tree: string) => boolean;
}

/** A well-built task: its check fails on the start state, passes on the reference, and the seed passes its suite. */
const good: Scenario = {
  acceptance: (tree) => tree === REFERENCE,
  seed: (tree) => tree === START,
  before: (tree) => tree === START,
};

let docker: FakeDocker;
let specRuns: string[];
const roots: string[] = [];

/** A throwaway kit root, removed after the test. */
function newRoot(): string {
  const root = mkdtempSync(path.join(os.tmpdir(), 'bench-validate-test-'));
  roots.push(root);
  return root;
}

afterEach(() => {
  vi.unstubAllGlobals();
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

beforeEach(async () => {
  const real = await vi.importActual<typeof import('../src/proc.ts')>('../src/proc.ts');
  docker = new FakeDocker(real.run);
  proc.run = docker.run;
  materialized.length = 0;
  specRuns = [];
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true })));
});

function play(s: Scenario): void {
  docker.playwright = (r) => {
    const tree = readFileSync(path.join(r.tree!, 'tree.txt'), 'utf8');
    const kind = r.specsDir.endsWith('.suite') ? 'seed' : path.basename(r.specsDir);
    specRuns.push(`${kind}@${tree === START ? 'start' : tree === REFERENCE ? 'reference' : tree}`);
    if (kind === 'before') {
      if (!s.before(tree)) return 1;
      r.volume.push('record saved before the change');
      return 0;
    }
    if (kind === 'seed') return s.seed(tree) ? 0 : 1;
    return s.acceptance(tree, r.volume) ? 0 : 1;
  };
}

/** A kit with change task T09 (start S2-workflow@T09, reference + patch) and the S2 seed suite. */
function kit(opts: { before?: boolean; suite?: boolean } = {}): string {
  const root = newRoot();
  const dir = writeContract(root, 'T09', 'change-feature', START, '{ seed: S2-workflow@reference, patch: reference.patch }');
  mkdirSync(path.join(dir, 'acceptance'), { recursive: true });
  writeFileSync(path.join(dir, 'acceptance', 'a.spec.ts'), '// AC1\n');
  writeFileSync(path.join(dir, 'reference.patch'), '');
  if (opts.before) {
    mkdirSync(path.join(dir, 'before'), { recursive: true });
    writeFileSync(path.join(dir, 'before', 'b.spec.ts'), '// saves records on the start state\n');
  }
  if (opts.suite !== false) {
    mkdirSync(path.join(root, 'seeds', 'S2-workflow.suite'), { recursive: true });
    writeFileSync(path.join(root, 'seeds', 'S2-workflow.suite', 's.spec.ts'), '// seed suite\n');
  }
  return root;
}

const stored = (root: string): Record<string, unknown> => JSON.parse(readFileSync(path.join(root, 'validation.json'), 'utf8')) as Record<string, unknown>;

describe('validate-task', () => {
  it('passes a check that fails on the start state and passes on the reference, and writes the result', async () => {
    const root = kit();
    writeFileSync(path.join(root, 'validation.json'), JSON.stringify({ T01: { kept: true } }));
    play(good);
    const v = await validateTask('T09', root);

    expect(v).toMatchObject({ failsOnStart: true, passesOnReference: true, seedPasses: true, beforePasses: true, filesFingerprint: fingerprintOf(hashFiles(root)) });
    expect(v.acceptanceSeconds).toBeGreaterThanOrEqual(0);
    expect(isValid(v)).toBe(true);
    expect(specRuns).toEqual(['acceptance@start', 'seed@start', 'acceptance@reference']);
    expect(materialized.map((m) => [m.start, path.basename(m.dir), m.patch])).toEqual([
      ['S2-workflow@T09', 'start', undefined],
      ['S2-workflow@reference', 'reference', path.join(root, 'tasks', 'T09', 'reference.patch')],
    ]);
    const projects = new Set(docker.calls.filter((c) => c.args[0] === 'compose').map((c) => c.args[2]));
    expect(projects).toEqual(new Set(['validate-t09-start', 'validate-t09-seed', 'validate-t09-ref']));
    expect(docker.calls.find((c) => c.args[0] === 'run')!.args).toContain('43001:1025');
    expect(docker.leftoverImages()).toEqual([]); // the three builds leave no app image behind

    const all = stored(root);
    expect(TaskValidation.parse(all.T09)).toEqual(v);
    expect(all.T01).toEqual({ kept: true });
    expect(readFileSync(path.join(root, 'results', 'validation', 'T09.log'), 'utf8')).toMatch(/^validate-task T09 /);
  });

  it('fails a check that already passes on the start state', async () => {
    const root = kit();
    play({ ...good, acceptance: () => true });
    const v = await validateTask('T09', root);
    expect(v.failsOnStart).toBe(false);
    expect(isValid(v)).toBe(false);
  });

  it('fails a check that does not pass on the reference', async () => {
    const root = kit();
    play({ ...good, acceptance: () => false });
    const v = await validateTask('T09', root);
    expect(v).toMatchObject({ failsOnStart: true, passesOnReference: false });
    expect(isValid(v)).toBe(false);
  });

  it('requires the seed to pass its suite on a seeded start', async () => {
    const root = kit();
    play({ ...good, seed: () => false });
    const v = await validateTask('T09', root);
    expect(v.seedPasses).toBe(false);
    expect(isValid(v)).toBe(false);
  });

  it('refuses a seeded task whose seed suite is missing, and records nothing', async () => {
    const root = kit({ suite: false });
    play(good);
    await expect(validateTask('T09', root)).rejects.toThrow(/Seed suite missing: .*S2-workflow\.suite/);
    expect(existsSync(path.join(root, 'validation.json'))).toBe(false);
  });

  it('runs no seed suite for a create-app task that starts empty', async () => {
    const root = newRoot();
    const dir = writeContract(root, 'T01', 'create-app', 'empty', '{ seed: R1-orders@reference }');
    mkdirSync(path.join(dir, 'acceptance'), { recursive: true });
    play({ ...good, acceptance: (tree) => tree === 'R1-orders@reference' });
    const v = await validateTask('T01', root);
    expect(v).toMatchObject({ failsOnStart: true, passesOnReference: true, seedPasses: true, beforePasses: true });
    expect(specRuns).toEqual(['acceptance@empty', 'acceptance@R1-orders@reference']);
    expect(materialized.map((m) => [m.start, m.patch])).toEqual([
      ['empty', undefined],
      ['R1-orders@reference', undefined],
    ]);
  });
});

describe('validate-task with a before/ folder (research R8)', () => {
  /** AC3-style check: passes only on the reference, and only if the records saved before the change are still there. */
  const keepsRecords: Scenario = { ...good, acceptance: (tree, volume) => tree === REFERENCE && volume.includes('record saved before the change') };

  it('runs before/ on the start state in both checks and requires it to pass', async () => {
    const root = kit({ before: true });
    play(keepsRecords);
    const v = await validateTask('T09', root);

    expect(specRuns).toEqual(['before@start', 'acceptance@start', 'seed@start', 'before@start', 'acceptance@reference']);
    expect(docker.leftoverImages()).toEqual([]);
    expect(v).toMatchObject({ failsOnStart: true, passesOnReference: true, seedPasses: true, beforePasses: true });
    expect(isValid(v)).toBe(true);
    expect(TaskValidation.parse(stored(root).T09).beforePasses).toBe(true);
  });

  it('fails validation when the before step fails on the start state', async () => {
    const root = kit({ before: true });
    play({ ...keepsRecords, before: () => false });
    const v = await validateTask('T09', root);

    expect(specRuns).toEqual(['before@start', 'seed@start', 'before@start']);
    expect(v.beforePasses).toBe(false);
    expect(v.passesOnReference).toBe(false);
    expect(isValid(v)).toBe(false);
    expect(readFileSync(path.join(root, 'results', 'validation', 'T09.log'), 'utf8')).toMatch(/before step failed on the start state/);
  });

  it('refuses before/ specs on a task that starts empty', async () => {
    const root = newRoot();
    const dir = writeContract(root, 'T01', 'create-app', 'empty', '{ seed: R1-orders@reference }');
    mkdirSync(path.join(dir, 'before'), { recursive: true });
    await expect(validateTask('T01', root)).rejects.toThrow(/before\/ specs need a seeded start state/);
  });

  it('treats a stored result without the before step (older format) as not validated', () => {
    const old = { failsOnStart: true, passesOnReference: true, seedPasses: true, acceptanceSeconds: 1, filesFingerprint: 'x', at: 'y' };
    expect(isValid(old as unknown as TaskValidation)).toBe(false);
    expect(TaskValidation.safeParse(old).success).toBe(false);
  });
});
