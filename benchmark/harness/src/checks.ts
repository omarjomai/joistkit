// Common check set (FR-014, research R9) and the black-box acceptance runner (research R8).
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readJson } from './io.ts';
import { benchPath } from './paths.ts';
import { run } from './proc.ts';
import { newFindings, severityCounts, type SemgrepReport } from './metrics/quality.ts';
import { runSemgrep } from './scanners.ts';
import { Images, type Agent, type CheckResult, type CheckStep } from './schemas.ts';
import { materializeCommit } from './workspace.ts';

/** Separate port ranges per lane so concurrent runs never collide (analysis M1). */
export const LANE_BASE: Record<Agent | 'validate', number> = { 'claude-code': 41000, codex: 42000, validate: 43000 };

/** Pinned Mailpit image from `config/images.json` (part of the frozen task set), read on every check run. */
export const mailpitImage = (): string => readJson(benchPath('config', 'images.json'), Images).mailpit;

/** Environment variable naming the JSON file that before/ specs and acceptance specs share (research R8). */
export const BEFORE_STATE_ENV = 'BEFORE_STATE_FILE';

export interface AcceptanceTarget {
  /** Directory with the app to accept (workspace, validation checkout or reference). */
  appDir: string;
  /** Folder of Playwright specs to run. */
  specsDir: string;
  /** Unique, docker-safe project name. */
  project: string;
  lane: Agent | 'validate';
  logFile: string;
  /**
   * Two-phase check (research R8): these specs run first on the start tree, then `appDir` is built
   * on the same compose project and database volume, and `specsDir` runs.
   */
  before?: { appDir: string; specsDir: string };
}

export interface AcceptanceResult {
  /** True only when the before phase (if any) and the acceptance specs passed. */
  passed: boolean;
  /** `none` without a before phase; `passed` only when the before specs ran and passed on the start tree. */
  before: 'none' | 'passed' | 'failed';
}

const HEALTH_TIMEOUT_MS = 5 * 60_000;

async function waitForHealth(url: string): Promise<boolean> {
  const deadline = Date.now() + HEALTH_TIMEOUT_MS;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return true;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  return false;
}

/**
 * Per-run Mailpit, a fresh app stack, Playwright specs, then full teardown (containers, volumes and
 * the app images the run built). With a before phase:
 * start tree up, before specs, `down` WITHOUT `-v`, candidate up on the same project (same database
 * volume), acceptance specs. A before failure fails the check and the acceptance specs do not run.
 */
export async function runAcceptance(t: AcceptanceTarget): Promise<AcceptanceResult> {
  const image = mailpitImage(); // a missing or unpinned config fails before anything starts
  const base = LANE_BASE[t.lane];
  const ports = { app: base, smtp: base + 1, mailApi: base + 2 };
  const project = t.project.toLowerCase().replace(/[^a-z0-9_-]/g, '-');
  const mail = `${project}-mailpit`;
  const appBaseUrl = `http://localhost:${ports.app}`;
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    APP_PORT: String(ports.app),
    APP_BASE_URL: appBaseUrl,
    SMTP_HOST: 'host.docker.internal',
    SMTP_PORT: String(ports.smtp),
    MAILPIT_URL: `http://localhost:${ports.mailApi}`,
    COMPOSE_PROJECT_NAME: project,
    // Playwright's output folder (traces, and files a spec keeps between its tests) belongs to this run
    // alone, next to its log: Playwright empties it when a run starts, so a folder shared with the other
    // lane's concurrent runs would be wiped under them. Named after the project and the log, so neither
    // validate-task's three runs (one log) nor a run's successive checks (one project) share one.
    PW_OUTPUT_DIR: path.join(path.dirname(t.logFile), `${project}-${path.parse(t.logFile).name}-playwright`),
  };
  // A fresh state file per acceptance run, outside workspaces and evidence (research R8).
  const stateDir = t.before ? mkdtempSync(path.join(os.tmpdir(), 'bench-before-')) : undefined;
  if (stateDir) {
    const file = path.join(stateDir, 'before-state.json');
    writeFileSync(file, '{}\n');
    env[BEFORE_STATE_ENV] = file;
  } else {
    // A value left in the operator's shell must not reach a task without before/ specs.
    delete env[BEFORE_STATE_ENV];
  }
  const log = { logFile: t.logFile };
  const note = (text: string) => appendFileSync(t.logFile, `\nbench: ${text}\n`);
  const compose = (dir: string, args: string[]) => run('docker', ['compose', '-p', project, ...args], { cwd: dir, env, ...log });
  const playwright = (specsDir: string) =>
    run(benchPath('node_modules', '.bin', 'playwright'), ['test', '--config', benchPath('playwright.config.ts'), specsDir], { cwd: benchPath(), env, ...log });
  // Every tree that may own resources of the project: `down -v` only removes the volumes its own compose file declares.
  const trees = [...new Set([t.before?.appDir, t.appDir].filter((d): d is string => d !== undefined))];
  let upDir: string | undefined; // tree whose stack is up, for the logs on failure
  let passed = false;
  let before: AcceptanceResult['before'] = t.before ? 'failed' : 'none';

  const startApp = async (dir: string, phase: string): Promise<boolean> => {
    if ((await compose(dir, ['up', '-d', '--build'])).code !== 0) {
      note(`${phase}: docker compose up failed`);
      return false;
    }
    upDir = dir;
    if (await waitForHealth(`${appBaseUrl}/health`)) return true;
    note(`${phase}: ${appBaseUrl}/health did not answer 200 within ${HEALTH_TIMEOUT_MS / 1000} s`);
    return false;
  };

  try {
    await run('docker', ['rm', '-f', mail], log);
    const mailUp = await run('docker', ['run', '-d', '--rm', '--name', mail, '-p', `${ports.smtp}:1025`, '-p', `${ports.mailApi}:8025`, image], log);
    if (mailUp.code !== 0) return { passed, before };
    for (const dir of trees) await compose(dir, ['down', '-v', '--remove-orphans']);
    if (t.before) {
      note(`before phase: ${t.before.specsDir} on the start state`);
      if (!(await startApp(t.before.appDir, 'before phase'))) return { passed, before };
      if ((await playwright(t.before.specsDir)).code !== 0) {
        note('before step failed on the start state: the acceptance specs were not run');
        return { passed, before };
      }
      before = 'passed';
      // No -v: the database volume stays. --rmi local drops only the start tree's built image, which the
      // candidate build would otherwise leave behind untagged under the same `<project>-app` name.
      await compose(t.before.appDir, ['down', '--remove-orphans', '--rmi', 'local']);
      upDir = undefined;
      note('acceptance phase: candidate built on the same project and database volume');
    }
    if (!(await startApp(t.appDir, 'acceptance'))) return { passed, before };
    passed = (await playwright(t.specsDir)).code === 0;
    return { passed, before };
  } finally {
    if (upDir && !passed) {
      // What the app said before teardown: the only way to see why it failed.
      note('containers and their logs before teardown');
      await compose(upDir, ['ps', '-a']);
      await compose(upDir, ['logs', '--no-color', '--tail', '200']);
    }
    // --rmi local: the check leaves no built app image behind (the build cache stays).
    for (const dir of [...trees].reverse()) await compose(dir, ['down', '-v', '--remove-orphans', '--rmi', 'local']);
    await run('docker', ['rm', '-f', mail], log);
    if (stateDir) rmSync(stateDir, { recursive: true, force: true });
  }
}

export interface CheckContext {
  workspace: string;
  /** Commit of the start state in `workspace`; the before phase builds it (research R8). */
  startCommit: string;
  taskDir: string;
  evidenceDir: string;
  checkIndex: number;
  lane: Agent;
  project: string;
  startSemgrep: SemgrepReport | null;
}

/** Acceptance step of the common check set; with a `before/` folder, the start tree comes from `startCommit`. */
async function acceptanceStep(c: CheckContext, logFile: string): Promise<boolean> {
  const specsDir = path.join(c.taskDir, 'acceptance');
  const beforeSpecs = path.join(c.taskDir, 'before');
  if (!existsSync(beforeSpecs)) return (await runAcceptance({ appDir: c.workspace, specsDir, project: c.project, lane: c.lane, logFile })).passed;
  // Operator-only temporary folder (mode 0700): agents never see the start tree.
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'bench-start-'));
  try {
    const startTree = path.join(tmp, 'start');
    try {
      await materializeCommit(c.workspace, c.startCommit, startTree);
    } catch (error) {
      appendFileSync(logFile, `\nbench: could not materialize the start state ${c.startCommit}: ${(error as Error).message}\n`);
      return false;
    }
    const result = await runAcceptance({ appDir: c.workspace, specsDir, project: c.project, lane: c.lane, logFile, before: { appDir: startTree, specsDir: beforeSpecs } });
    return result.passed;
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

/** The 5 steps; install failure skips the rest because nothing else can run. */
export async function runCommonChecks(c: CheckContext): Promise<{ passed: boolean; results: CheckResult[] }> {
  const dir = path.join(c.evidenceDir, 'checks');
  mkdirSync(dir, { recursive: true });
  const logOf = (step: CheckStep) => path.join(dir, `${c.checkIndex}-${step}.log`);
  const rel = (file: string) => path.relative(c.evidenceDir, file).replace(/\\/g, '/');
  const results: CheckResult[] = [];
  const pnpm = (args: string[], step: CheckStep) => run('pnpm', args, { cwd: c.workspace, logFile: logOf(step) });

  const install = await pnpm(['install', '--frozen-lockfile'], 'install');
  results.push({ step: 'install', passed: install.code === 0, log: rel(logOf('install')) });
  if (install.code !== 0) {
    for (const step of ['typecheck', 'test', 'acceptance', 'security'] as const) results.push({ step, passed: false, log: '', skipped: true });
    return { passed: false, results };
  }

  results.push({ step: 'typecheck', passed: (await pnpm(['typecheck'], 'typecheck')).code === 0, log: rel(logOf('typecheck')) });
  results.push({ step: 'test', passed: (await pnpm(['test'], 'test')).code === 0, log: rel(logOf('test')) });

  results.push({ step: 'acceptance', passed: await acceptanceStep(c, logOf('acceptance')), log: rel(logOf('acceptance')) });

  const semgrep = await runSemgrep(c.workspace, logOf('security'));
  const high = severityCounts(newFindings(c.startSemgrep, semgrep)).high;
  results.push({ step: 'security', passed: high === 0, log: rel(logOf('security')) });

  return { passed: results.every((r) => r.passed), results };
}

/** First lines of the first failing step's log, for the standard correction message (research R4). */
export function failureSummary(evidenceDir: string, results: readonly CheckResult[], maxLines = 50): string {
  const failed = results.filter((r) => !r.passed && !r.skipped);
  const names = failed.map((r) => r.step).join(', ');
  const first = failed[0];
  const file = first ? path.join(evidenceDir, first.log) : '';
  const excerpt = first && existsSync(file) ? readFileSync(file, 'utf8').split('\n').slice(-maxLines).join('\n') : '';
  return `These checks fail: ${names}.\n\n${excerpt}`.trim();
}
