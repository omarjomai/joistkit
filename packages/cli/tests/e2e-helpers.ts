// Helpers for the shell end-to-end tests (*.e2e.test.ts). They run in WSL with Docker; generated
// shells go to E2E_SCRATCH (default ~/t003-e2e), never into the repository.
import { spawn, spawnSync, type SpawnSyncReturns } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const toolkitRoot = fileURLToPath(new URL('../../../', import.meta.url));
export const cliMain = path.join(toolkitRoot, 'packages/cli/src/main.ts');
export const scratchRoot = process.env.E2E_SCRATCH ?? path.join(homedir(), 't003-e2e');

export function freshScratch(name: string): string {
  const dir = path.join(scratchRoot, name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  return dir;
}

export interface Run {
  code: number;
  out: string;
}

/** Runs a command to completion; `out` is stdout and stderr together. */
export function exec(cmd: string, args: string[], cwd: string, env: NodeJS.ProcessEnv = {}): Run {
  const r: SpawnSyncReturns<string> = spawnSync(cmd, args, {
    cwd,
    env: { ...process.env, ...env },
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  return { code: r.status ?? 1, out: `${r.stdout ?? ''}${r.stderr ?? ''}${r.error ? String(r.error) : ''}` };
}

/** Like exec, but fails the test with the command output when the exit code is not 0. */
export function ok(cmd: string, args: string[], cwd: string, env: NodeJS.ProcessEnv = {}): string {
  const r = exec(cmd, args, cwd, env);
  if (r.code !== 0) throw new Error(`${cmd} ${args.join(' ')} exited ${r.code} in ${cwd}:\n${r.out.slice(-4000)}`);
  return r.out;
}

// `joist new` does not copy the security rule set (template.json leaveOut): an app downloads it with
// `pnpm security:rules`. The tests use the toolkit's local copy as a fixture so they need no network;
// where there is no local copy (a fresh clone), the app's CI step 0 downloads it.
export const rulesFixture = path.join(toolkitRoot, 'templates/web-business/config/semgrep-rules.yml');

export function generate(app: string, cwd: string): string {
  ok(process.execPath, [cliMain, 'new', app, '--profile', 'web-business'], cwd);
  const root = path.join(cwd, app);
  if (existsSync(rulesFixture)) {
    // The template's config/ held only this file, so the generated app has no config/ folder yet.
    mkdirSync(path.join(root, 'config'), { recursive: true });
    copyFileSync(rulesFixture, path.join(root, 'config/semgrep-rules.yml'));
  }
  return root;
}

// `.joist` holds the report files that checks and `joist verify` write (spec 005).
const SKIP = new Set(['node_modules', 'dist', 'test-results', 'playwright-report', '.joist']);

/** sha256 of every file under dir (build and install outputs excluded), keyed by POSIX path. */
export function hashTree(dir: string, rel = ''): Map<string, string> {
  const out = new Map<string, string>();
  for (const entry of readdirSync(path.join(dir, rel), { withFileTypes: true })) {
    if (SKIP.has(entry.name) || entry.name.endsWith('.tsbuildinfo')) continue;
    const r = rel ? `${rel}/${entry.name}` : entry.name;
    if (entry.isDirectory()) for (const [k, v] of hashTree(dir, r)) out.set(k, v);
    else if (entry.isFile()) out.set(r, createHash('sha256').update(readFileSync(path.join(dir, r))).digest('hex'));
  }
  return out;
}

/** Starts a long-running command; returns a handle with its output so far and a stop function. */
export function start(cmd: string, args: string[], cwd: string, env: NodeJS.ProcessEnv = {}) {
  const child = spawn(cmd, args, { cwd, env: { ...process.env, ...env }, detached: true });
  let output = '';
  child.stdout.on('data', (d) => (output += String(d)));
  child.stderr.on('data', (d) => (output += String(d)));
  const exited = new Promise<number>((resolve) => child.on('exit', (code) => resolve(code ?? 1)));
  return {
    output: () => output,
    exited,
    /** Sends a signal to the command itself (not to what it started), as a terminal's Ctrl-C does not. */
    signal: (signal: NodeJS.Signals) => {
      if (child.exitCode === null && child.pid !== undefined) process.kill(child.pid, signal);
    },
    /** Stops the whole process group (pnpm and the servers it started). */
    stop: async () => {
      if (child.exitCode === null && child.pid !== undefined) {
        try {
          process.kill(-child.pid, 'SIGTERM');
        } catch {
          /* already gone */
        }
      }
      await Promise.race([exited, new Promise((r) => setTimeout(r, 10_000))]);
    },
  };
}

export async function waitFor(check: () => Promise<boolean>, timeoutMs: number, what: string): Promise<number> {
  const started = Date.now();
  for (;;) {
    if (await check().catch(() => false)) return Date.now() - started;
    if (Date.now() - started > timeoutMs) throw new Error(`Timed out after ${timeoutMs} ms waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 1000));
  }
}

export async function httpStatus(url: string): Promise<number> {
  const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
  await res.arrayBuffer();
  return res.status;
}
