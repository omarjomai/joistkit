// The acceptance runner (research R8) and the common check set's acceptance step, with Docker,
// Mailpit and Playwright replaced by FakeDocker. git and tar run for real.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BEFORE_STATE_ENV, LANE_BASE, mailpitImage, runAcceptance, runCommonChecks } from '../src/checks.ts';
import { readJson } from '../src/io.ts';
import { benchPath } from '../src/paths.ts';
import type { ProcOptions, ProcResult } from '../src/proc.ts';
import { Images } from '../src/schemas.ts';
import { bundleWorkspace, initRepo, restoreFromBundle, snapshot } from '../src/workspace.ts';
import { FakeDocker } from './fake-docker.ts';

const proc = vi.hoisted(() => ({ run: undefined as undefined | ((cmd: string, args: string[], opts?: ProcOptions) => Promise<ProcResult>) }));

vi.mock('../src/proc.ts', () => {
  const run = (cmd: string, args: string[], opts?: ProcOptions) => proc.run!(cmd, args, opts);
  const runOk = async (cmd: string, args: string[], opts?: ProcOptions) => {
    const r = await run(cmd, args, opts);
    if (r.code !== 0) throw new Error(`${cmd} ${args.join(' ')} failed (${r.code}): ${r.stderr.trim()}`);
    return r.stdout;
  };
  return { run, runOk };
});

let docker: FakeDocker;
let tmp: string;

beforeEach(async () => {
  const real = await vi.importActual<typeof import('../src/proc.ts')>('../src/proc.ts');
  docker = new FakeDocker(real.run);
  proc.run = docker.run;
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true })));
  tmp = mkdtempSync(path.join(os.tmpdir(), 'bench-acceptance-test-'));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  rmSync(tmp, { recursive: true, force: true });
});

const dirs = () => {
  const start = path.join(tmp, 'start');
  const candidate = path.join(tmp, 'candidate');
  const specs = path.join(tmp, 'task', 'acceptance');
  const before = path.join(tmp, 'task', 'before');
  for (const d of [start, candidate, specs, before]) mkdirSync(d, { recursive: true });
  return { start, candidate, specs, before, log: path.join(tmp, 'acceptance.log') };
};

describe('runAcceptance without a before phase', () => {
  it.each(['claude-code', 'codex', 'validate'] as const)('uses the %s lane ports, the pinned Mailpit, a fresh stack and full teardown, in order', async (lane) => {
    const d = dirs();
    const result = await runAcceptance({ appDir: d.candidate, specsDir: d.specs, project: 'Smoke-Claude.Code-SMOKE-1', lane, logFile: d.log });

    expect(result).toEqual({ passed: true, before: 'none' });
    const base = LANE_BASE[lane];
    const mail = 'smoke-claude-code-smoke-1-mailpit';
    expect(docker.summary({ [d.candidate]: 'candidate', [d.specs]: 'acceptance' })).toEqual([
      `docker rm -f ${mail}`,
      `docker run -d --rm --name ${mail} -p ${base + 1}:1025 -p ${base + 2}:8025 ${mailpitImage()}`,
      'compose down -v --remove-orphans @candidate',
      'compose up -d --build @candidate',
      'playwright acceptance',
      'compose down -v --remove-orphans --rmi local @candidate',
      `docker rm -f ${mail}`,
    ]);
    expect(docker.leftoverImages()).toEqual([]);
    const compose = docker.calls.filter((c) => c.args[0] === 'compose');
    expect(new Set(compose.map((c) => c.args[2]))).toEqual(new Set(['smoke-claude-code-smoke-1']));
    const env = docker.calls.find((c) => c.cmd.endsWith('playwright'))!.env!;
    expect(env).toMatchObject({
      APP_PORT: String(base),
      APP_BASE_URL: `http://localhost:${base}`,
      SMTP_HOST: 'host.docker.internal',
      SMTP_PORT: String(base + 1),
      MAILPIT_URL: `http://localhost:${base + 2}`,
      COMPOSE_PROJECT_NAME: 'smoke-claude-code-smoke-1',
    });
    expect(env[BEFORE_STATE_ENV]).toBeUndefined();
  });

  it('reads Mailpit from config/images.json, pinned by digest', () => {
    const pinned = readJson(benchPath('config', 'images.json'), Images).mailpit;
    expect(mailpitImage()).toBe(pinned);
    expect(pinned).toMatch(/^axllent\/mailpit:v[\d.]+@sha256:[0-9a-f]{64}$/);
    expect(Images.safeParse({ mailpit: 'axllent/mailpit:v1.27.0' }).success).toBe(false);
  });

  it('tears down after a failed build, keeping no stack and no Mailpit', async () => {
    const d = dirs();
    docker.composeUpFails = () => true;
    expect(await runAcceptance({ appDir: d.candidate, specsDir: d.specs, project: 'p', lane: 'validate', logFile: d.log })).toEqual({ passed: false, before: 'none' });
    expect(docker.summary({ [d.candidate]: 'candidate' }).slice(-2)).toEqual(['compose down -v --remove-orphans --rmi local @candidate', 'docker rm -f p-mailpit']);
    expect(docker.summary().some((s) => s.startsWith('playwright'))).toBe(false);
    expect(readFileSync(d.log, 'utf8')).toMatch(/docker compose up failed/);
  });

  it('tears down when Mailpit cannot start', async () => {
    const d = dirs();
    docker.mailpitFails = true;
    expect((await runAcceptance({ appDir: d.candidate, specsDir: d.specs, project: 'p', lane: 'validate', logFile: d.log })).passed).toBe(false);
    expect(docker.summary({ [d.candidate]: 'candidate' }).slice(-2)).toEqual(['compose down -v --remove-orphans --rmi local @candidate', 'docker rm -f p-mailpit']);
    expect(docker.summary().some((s) => s.startsWith('compose up'))).toBe(false);
  });

  it('keeps the container logs of a failed check before teardown', async () => {
    const d = dirs();
    docker.playwright = () => 1;
    expect((await runAcceptance({ appDir: d.candidate, specsDir: d.specs, project: 'p', lane: 'validate', logFile: d.log })).passed).toBe(false);
    expect(docker.summary({ [d.candidate]: 'candidate', [d.specs]: 'acceptance' }).slice(4)).toEqual([
      'playwright acceptance',
      'compose ps -a @candidate',
      'compose logs --no-color --tail 200 @candidate',
      'compose down -v --remove-orphans --rmi local @candidate',
      'docker rm -f p-mailpit',
    ]);
    expect(docker.leftoverImages()).toEqual([]);
  });

  it('gives every acceptance run its own Playwright output folder next to its log, named after the compose project', async () => {
    const d = dirs();
    const shared = path.join(tmp, 'test-results');
    vi.stubEnv('PW_OUTPUT_DIR', shared); // a value left in the operator shell is not used
    const otherLog = path.join(tmp, 'evidence', 'checks', '2-acceptance.log');
    await runAcceptance({ appDir: d.candidate, specsDir: d.specs, project: 'Lane-A', lane: 'claude-code', logFile: d.log, before: { appDir: d.start, specsDir: d.before } });
    await runAcceptance({ appDir: d.candidate, specsDir: d.specs, project: 'Lane-B', lane: 'codex', logFile: d.log });
    await runAcceptance({ appDir: d.candidate, specsDir: d.specs, project: 'Lane-A', lane: 'claude-code', logFile: otherLog });

    const used = docker.calls.filter((c) => c.cmd.endsWith('playwright')).map((c) => c.env!.PW_OUTPUT_DIR!);
    expect(used).toHaveLength(4); // before and acceptance phases of run A, run B, run A's next check
    const [beforeA, acceptanceA, runB, nextA] = used as [string, string, string, string];
    expect(acceptanceA).toBe(beforeA); // the two phases of one run run one after the other
    expect(new Set([acceptanceA, runB, nextA]).size).toBe(3);
    expect(path.dirname(acceptanceA)).toBe(path.dirname(d.log));
    expect(path.dirname(runB)).toBe(path.dirname(d.log));
    expect(path.dirname(nextA)).toBe(path.dirname(otherLog));
    expect(path.basename(acceptanceA)).toContain('lane-a');
    expect(path.basename(runB)).toContain('lane-b');
    expect(used).not.toContain(shared);
    expect(existsSync(acceptanceA)).toBe(false); // Playwright creates it; the runner does not
    expect(process.env.PW_OUTPUT_DIR).toBe(shared); // the shell itself is untouched
  });

  it('does not pass a BEFORE_STATE_FILE left in the operator shell to a task without before/', async () => {
    const d = dirs();
    vi.stubEnv(BEFORE_STATE_ENV, path.join(tmp, 'stray-before-state.json'));
    expect((await runAcceptance({ appDir: d.candidate, specsDir: d.specs, project: 'p', lane: 'validate', logFile: d.log })).passed).toBe(true);
    const envs = docker.calls.filter((c) => c.args[0] === 'compose' || c.cmd.endsWith('playwright')).map((c) => c.env!);
    expect(envs.length).toBeGreaterThan(0);
    for (const env of envs) expect(env[BEFORE_STATE_ENV]).toBeUndefined();
    expect(process.env[BEFORE_STATE_ENV]).toBe(path.join(tmp, 'stray-before-state.json')); // the shell itself is untouched
  });
});

describe('runAcceptance with a before phase (research R8)', () => {
  /** The before specs save an account and a record; the acceptance specs need both, on the candidate. */
  function twoPhaseApp(d: ReturnType<typeof dirs>): void {
    docker.playwright = (r) => {
      const state = r.env[BEFORE_STATE_ENV]!;
      if (r.specsDir === d.before) {
        if (r.tree !== d.start) return 1;
        r.volume.push('auction closed with a winner');
        writeFileSync(state, JSON.stringify({ owner: { email: 'owner@bench.test' } }));
        return 0;
      }
      const saved = JSON.parse(readFileSync(state, 'utf8')) as { owner?: unknown };
      return r.tree === d.candidate && r.volume.includes('auction closed with a winner') && saved.owner ? 0 : 1;
    };
  }

  it('runs before/ on the start tree, then the candidate on the same project and volume (no -v between)', async () => {
    const d = dirs();
    twoPhaseApp(d);
    const result = await runAcceptance({ appDir: d.candidate, specsDir: d.specs, project: 'p', lane: 'claude-code', logFile: d.log, before: { appDir: d.start, specsDir: d.before } });

    expect(result).toEqual({ passed: true, before: 'passed' });
    const names = { [d.start]: 'start', [d.candidate]: 'candidate', [d.specs]: 'acceptance', [d.before]: 'before' };
    expect(docker.summary(names).slice(2)).toEqual([
      'compose down -v --remove-orphans @start',
      'compose down -v --remove-orphans @candidate',
      'compose up -d --build @start',
      'playwright before',
      'compose down --remove-orphans --rmi local @start',
      'compose up -d --build @candidate',
      'playwright acceptance',
      'compose down -v --remove-orphans --rmi local @candidate',
      'compose down -v --remove-orphans --rmi local @start',
      'docker rm -f p-mailpit',
    ]);
    expect(new Set(docker.calls.filter((c) => c.args[0] === 'compose').map((c) => c.args[2]))).toEqual(new Set(['p']));
    // Neither the start tree's image (dropped before the candidate build) nor the candidate's is left.
    expect(docker.leftoverImages()).toEqual([]);

    const runs = docker.calls.filter((c) => c.cmd.endsWith('playwright'));
    const stateFile = runs[0]!.env![BEFORE_STATE_ENV]!;
    expect(runs[1]!.env![BEFORE_STATE_ENV]).toBe(stateFile);
    expect(stateFile.startsWith(os.tmpdir())).toBe(true);
    expect(existsSync(stateFile)).toBe(false); // removed after the run
    expect(readFileSync(d.log, 'utf8')).toMatch(/before phase: .* on the start state[\s\S]*acceptance phase: candidate built on the same project and database volume/);
  });

  it('gives each acceptance run a fresh state file', async () => {
    const d = dirs();
    twoPhaseApp(d);
    const target = { appDir: d.candidate, specsDir: d.specs, project: 'p', lane: 'validate' as const, logFile: d.log, before: { appDir: d.start, specsDir: d.before } };
    await runAcceptance(target);
    await runAcceptance(target);
    const files = docker.calls.filter((c) => c.cmd.endsWith('playwright')).map((c) => c.env![BEFORE_STATE_ENV]);
    expect(files[0]).toBe(files[1]);
    expect(files[2]).toBe(files[3]);
    expect(files[0]).not.toBe(files[2]);
  });

  it('uses its own state file, not a BEFORE_STATE_FILE left in the operator shell', async () => {
    const d = dirs();
    twoPhaseApp(d);
    const stray = path.join(tmp, 'stray-before-state.json');
    vi.stubEnv(BEFORE_STATE_ENV, stray);
    expect((await runAcceptance({ appDir: d.candidate, specsDir: d.specs, project: 'p', lane: 'validate', logFile: d.log, before: { appDir: d.start, specsDir: d.before } })).passed).toBe(true);
    const files = docker.calls.filter((c) => c.cmd.endsWith('playwright')).map((c) => c.env![BEFORE_STATE_ENV]);
    expect(files).toHaveLength(2);
    expect(files[0]).not.toBe(stray);
    expect(files[1]).toBe(files[0]);
    expect(existsSync(stray)).toBe(false); // nothing was written to the stray file
  });

  it('fails the step when the before specs fail on the start state, without running the acceptance specs', async () => {
    const d = dirs();
    docker.playwright = (r) => (r.specsDir === d.before ? 1 : 0);
    const result = await runAcceptance({ appDir: d.candidate, specsDir: d.specs, project: 'p', lane: 'validate', logFile: d.log, before: { appDir: d.start, specsDir: d.before } });

    expect(result).toEqual({ passed: false, before: 'failed' });
    const names = { [d.start]: 'start', [d.candidate]: 'candidate', [d.specs]: 'acceptance', [d.before]: 'before' };
    expect(docker.summary(names).slice(4)).toEqual([
      'compose up -d --build @start',
      'playwright before',
      'compose ps -a @start',
      'compose logs --no-color --tail 200 @start',
      'compose down -v --remove-orphans --rmi local @candidate',
      'compose down -v --remove-orphans --rmi local @start',
      'docker rm -f p-mailpit',
    ]);
    expect(docker.leftoverImages()).toEqual([]);
    expect(readFileSync(d.log, 'utf8')).toMatch(/before step failed on the start state: the acceptance specs were not run/);
  });

  it('reports the before step as failed when the start state does not build', async () => {
    const d = dirs();
    docker.composeUpFails = (dir) => dir === d.start;
    expect(await runAcceptance({ appDir: d.candidate, specsDir: d.specs, project: 'p', lane: 'validate', logFile: d.log, before: { appDir: d.start, specsDir: d.before } })).toEqual({
      passed: false,
      before: 'failed',
    });
  });

  it('keeps the before step passed when only the candidate fails', async () => {
    const d = dirs();
    docker.playwright = (r) => (r.specsDir === d.before ? 0 : 1);
    expect(await runAcceptance({ appDir: d.candidate, specsDir: d.specs, project: 'p', lane: 'validate', logFile: d.log, before: { appDir: d.start, specsDir: d.before } })).toEqual({
      passed: false,
      before: 'passed',
    });
  });
});

describe('common check set: the start tree for the before phase', () => {
  async function repoWithHistory(): Promise<{ ws: string; startCommit: string; finalCommit: string }> {
    const ws = path.join(tmp, 'workspace');
    mkdirSync(ws, { recursive: true });
    await initRepo(ws);
    writeFileSync(path.join(ws, 'version.txt'), 'start\n');
    const startCommit = await snapshot(ws, 'bench: start state');
    writeFileSync(path.join(ws, 'version.txt'), 'final\n');
    const finalCommit = await snapshot(ws, 'bench: final');
    return { ws, startCommit, finalCommit };
  }

  function task(withBefore: boolean): string {
    const dir = path.join(tmp, 'tasks', 'T09');
    mkdirSync(path.join(dir, 'acceptance'), { recursive: true });
    if (withBefore) mkdirSync(path.join(dir, 'before'), { recursive: true });
    return dir;
  }

  /** Before specs must see the start files; acceptance specs the candidate's. */
  function versionsSeen(): Record<string, string> {
    const seen: Record<string, string> = {};
    docker.playwright = (r) => {
      const phase = path.basename(r.specsDir);
      seen[phase] = readFileSync(path.join(r.tree!, 'version.txt'), 'utf8').trim();
      seen[`${phase}Tree`] = r.tree!;
      seen[`${phase}HasGit`] = String(existsSync(path.join(r.tree!, '.git')));
      return 0;
    };
    return seen;
  }

  const context = (workspace: string, startCommit: string, taskDir: string) => ({
    workspace,
    startCommit,
    taskDir,
    evidenceDir: path.join(tmp, 'evidence'),
    checkIndex: 1,
    lane: 'claude-code' as const,
    project: 'baseline-claude-code-T09-1',
    startSemgrep: { results: [] },
  });

  // The harness extracts trees with tar, which runs only in WSL/Linux: Git Bash's GNU tar reads `C:` in
  // a Windows path as a remote host. These two tests extract for real, so they run on Linux only.
  const linuxOnly = it.skipIf(process.platform === 'win32');

  linuxOnly('bench run/check: materializes the workspace start commit outside the workspace and removes it after', async () => {
    const { ws, startCommit } = await repoWithHistory();
    const seen = versionsSeen();
    const { passed, results } = await runCommonChecks(context(ws, startCommit, task(true)));

    expect(passed).toBe(true);
    expect(results.map((r) => r.step)).toEqual(['install', 'typecheck', 'test', 'acceptance', 'security']);
    expect(seen).toMatchObject({ before: 'start', beforeHasGit: 'false', acceptance: 'final', acceptanceTree: ws });
    expect(seen.beforeTree!.startsWith(os.tmpdir())).toBe(true);
    expect(path.relative(ws, seen.beforeTree!).startsWith('..')).toBe(true); // outside the workspace
    expect(existsSync(seen.beforeTree!)).toBe(false); // removed after the check
  });

  linuxOnly('bench recheck: takes the start commit from a clone restored from final.bundle', async () => {
    const { ws, startCommit, finalCommit } = await repoWithHistory();
    const bundle = path.join(tmp, 'final.bundle');
    await bundleWorkspace(ws, bundle);
    const restored = path.join(tmp, 'recheck');
    await restoreFromBundle(bundle, finalCommit, restored);
    const seen = versionsSeen();

    expect((await runCommonChecks(context(restored, startCommit, task(true)))).passed).toBe(true);
    expect(seen).toMatchObject({ before: 'start', acceptance: 'final', acceptanceTree: restored });
  });

  it('runs no before phase for a task without before/', async () => {
    const { ws, startCommit } = await repoWithHistory();
    const seen = versionsSeen();
    expect((await runCommonChecks(context(ws, startCommit, task(false)))).passed).toBe(true);
    expect(Object.keys(seen)).toEqual(['acceptance', 'acceptanceTree', 'acceptanceHasGit']);
  });

  it('fails the acceptance step, without throwing, when the start commit cannot be materialized', async () => {
    const { ws } = await repoWithHistory();
    const { passed, results } = await runCommonChecks(context(ws, '0123456789abcdef0123456789abcdef01234567', task(true)));
    expect(passed).toBe(false);
    expect(results.find((r) => r.step === 'acceptance')).toMatchObject({ passed: false });
    expect(results.find((r) => r.step === 'security')).toMatchObject({ passed: true });
    expect(readFileSync(path.join(tmp, 'evidence', 'checks', '1-acceptance.log'), 'utf8')).toMatch(/could not materialize the start state/);
    expect(docker.summary().some((s) => s.startsWith('compose'))).toBe(false);
  });
});
