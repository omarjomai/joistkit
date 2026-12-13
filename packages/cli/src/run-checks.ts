import { type ChildProcess, spawn, spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import type { CheckDef, CheckList, ToolDef } from './check-list.ts';
import { type Finding, oneLine, readFindings } from './findings.ts';

// Runs the entries of a check list for `joist verify`
// (specs/005-architecture-checks-verify/contracts/cli-verify.md). Unlike the app's own runner it
// never stops at a failure: every entry gets a result, so one run shows every problem.

export type CheckResult = 'passed' | 'failed' | 'could-not-run';

export interface CheckOutcome {
  id: string;
  title: string;
  rules: string[];
  /** The exact command line that was run, with verify's report arguments. */
  command: string;
  cwd: string;
  /** Null when the command did not run to an end. */
  exitStatus: number | null;
  result: CheckResult;
  /** Why the check could not run. */
  reason?: string;
  findings: Finding[];
  notes: Finding[];
  durationMs: number;
  /** The end of the command's output, kept for checks that did not pass. */
  outputTail?: string;
}

export interface RunOptions {
  /** The app root, as an absolute path. */
  root: string;
  list: Pick<CheckList, 'tools' | 'checks'>;
  /** Aborting stops the running check and its children; the rest is skipped, cleanup still runs. */
  signal?: AbortSignal;
  /** Called with one line per finished check. */
  onProgress?: (line: string) => void;
}

export interface RunResult {
  checks: CheckOutcome[];
  /** The version found for every tool of the list, or null. */
  tools: Record<string, string | null>;
  interrupted: boolean;
}

/** Where verify asks tools to write their reports; removed at the end of the run. */
export const TMP_DIR = '.joist/tmp';
const DEFAULT_TIMEOUT_SECONDS = 600;
const OUTPUT_LIMIT = 1_000_000;
const TAIL_CHARS = 2000;
const windows = process.platform === 'win32';
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

const plain = (arg: string) => /^[A-Za-z0-9_@%+=:,./!{}-]+$/.test(arg);
/** A command as one readable line: the same text on every operating system, and as the app's runner prints it. */
export function renderCommand(argv: string[]): string {
  return argv.map((arg) => (plain(arg) ? arg : `"${arg.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"`)).join(' ');
}
// On Windows, pnpm and other tools are .cmd files that only a shell can start.
const windowsLine = (argv: string[]) => argv.map((arg) => (plain(arg) ? arg : `"${arg.replaceAll('"', '\\"')}"`)).join(' ');
const NOT_FOUND_ON_WINDOWS = /is not recognized as an internal or external command/;

const isFile = (file: string) => statSync(file, { throwIfNoEntry: false })?.isFile() === true;
/** Whether cmd.exe can find `command` as a program: in `cwd` or on PATH, with or without a PATHEXT extension. */
export function onWindowsPath(command: string, cwd: string, env: Record<string, string | undefined>): boolean {
  const get = (name: string) => Object.entries(env).find(([key]) => key.toUpperCase() === name)?.[1];
  const extensions = ['', ...(get('PATHEXT') ?? '.COM;.EXE;.BAT;.CMD').split(';').filter(Boolean)];
  const dirs = /[\\/]/.test(command) ? [''] : [cwd, ...(get('PATH') ?? '').split(';').filter(Boolean)];
  return dirs.some((dir) => extensions.some((ext) => isFile(path.resolve(cwd, dir, command + ext))));
}
/**
 * cmd.exe reports a program it cannot find as a failure (exit 1) with a message in the system's
 * language; so a failed command is "missing" when that message is the English one or when the
 * program is not on the path. A cmd.exe built-in command that fails is not missing: it exits 0
 * when it works, and only failed commands are checked.
 */
export function missingOnWindows(command: string, exit: number | null, output: string, cwd: string, env: Record<string, string | undefined>): boolean {
  return exit !== 0 && (NOT_FOUND_ON_WINDOWS.test(output) || !onWindowsPath(command, cwd, env));
}

function runSync(argv: string[], cwd: string): { ok: boolean; stdout: string } {
  const r = windows
    ? spawnSync(windowsLine(argv), { cwd, shell: true, encoding: 'utf8', timeout: 30_000 })
    : spawnSync(argv[0] as string, argv.slice(1), { cwd, encoding: 'utf8', timeout: 30_000 });
  return { ok: r.error === undefined && r.status === 0, stdout: String(r.stdout ?? '') };
}

/** The version of a tool and, when it cannot be used, why. */
function inspectTool(name: string, tool: ToolDef, root: string): { version: string | null; problem: string | null } {
  const title = tool.title ?? [name, tool.requires].filter(Boolean).join(' ');
  const hint = tool.install ? ` (${tool.install})` : '';
  const ran = runSync(tool.version, root);
  if (!ran.ok) return { version: null, problem: `tool not found: ${title}${hint}` };
  const version = /\d+\.\d+\.\d+[\w.-]*/.exec(ran.stdout)?.[0] ?? /\d+(\.\d+)*/.exec(ran.stdout)?.[0] ?? null;
  if (tool.requires !== undefined) {
    const minimum = /^>=(\d+)$/.exec(tool.requires);
    const fine = version !== null && (minimum ? Number(version.split('.')[0]) >= Number(minimum[1]) : version === tool.requires);
    if (!fine) return { version, problem: `${title} is required, found ${version ?? 'no version'}${hint}` };
  }
  if (tool.ready !== undefined && !runSync(tool.ready, root).ok) return { version, problem: `${title} is required, and "${renderCommand(tool.ready)}" failed${hint}` };
  return { version, problem: null };
}

function killTree(child: ChildProcess): void {
  if (child.pid === undefined) return;
  if (windows) spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  else {
    try {
      process.kill(-child.pid, 'SIGKILL'); // the whole process group: the command and what it started
    } catch {
      /* already gone */
    }
  }
}

interface Ran {
  exit: number | null;
  output: string;
  problem?: 'missing' | 'timeout' | 'spawn' | 'interrupted' | 'killed';
  detail?: string;
  ms: number;
}

function runCommand(argv: string[], cwd: string, env: Record<string, string>, timeoutMs: number, signal: AbortSignal | undefined): Promise<Ran> {
  // A monotonic clock: the wall clock can jump (WSL resyncs it), which once gave a negative duration.
  const started = performance.now();
  const elapsed = () => Math.round(performance.now() - started);
  return new Promise((resolve) => {
    const options = { cwd, env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] as ['ignore', 'pipe', 'pipe'] };
    const child = windows ? spawn(windowsLine(argv), [], { ...options, shell: true }) : spawn(argv[0] as string, argv.slice(1), { ...options, detached: true });
    let output = '';
    let problem: Ran['problem'];
    const add = (data: Buffer) => {
      output = (output + data.toString('utf8')).slice(-OUTPUT_LIMIT);
    };
    child.stdout.on('data', add);
    child.stderr.on('data', add);
    const timer = setTimeout(() => {
      problem = 'timeout';
      killTree(child);
    }, timeoutMs);
    const onAbort = () => {
      problem ??= 'interrupted';
      killTree(child);
    };
    signal?.addEventListener('abort', onAbort, { once: true });
    const finish = (ran: Ran) => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      resolve(ran);
    };
    child.on('error', (err: NodeJS.ErrnoException) => finish({ exit: null, output, problem: err.code === 'ENOENT' ? 'missing' : 'spawn', detail: err.message, ms: elapsed() }));
    child.on('close', (code, killedBy) => {
      let detail: string | undefined;
      if (problem === undefined && windows && missingOnWindows(argv[0] as string, code, output, cwd, options.env)) problem = 'missing';
      // Stopped by a signal that verify did not send (the system's out-of-memory killer, say): the
      // command did not run to an end, so there is no result to read.
      if (problem === undefined && code === null) {
        problem = 'killed';
        detail = killedBy ?? 'unknown';
      }
      // A missing tool, a timeout, an interrupt and a kill have no exit status of their own.
      finish({ exit: problem === undefined ? code : null, output, problem, detail, ms: elapsed() });
    });
  });
}

export async function runChecks(options: RunOptions): Promise<RunResult> {
  const { root, list, signal } = options;
  const tools: Record<string, { version: string | null; problem: string | null }> = {};
  for (const name of Object.keys(list.tools).sort(compare)) tools[name] = inspectTool(name, list.tools[name] as ToolDef, root);

  const tmp = path.join(root, TMP_DIR);
  rmSync(tmp, { recursive: true, force: true });
  mkdirSync(tmp, { recursive: true });

  const results = new Map<string, CheckResult>();
  const outcomes: CheckOutcome[] = [];
  // Cleanup entries run last, also after an interrupt; everything else is skipped once interrupted.
  const order = [...list.checks.filter((c) => !c.always), ...list.checks.filter((c) => c.always)];
  for (const def of order) {
    if (signal?.aborted && !def.always) continue;
    const cwd = def.cwd ?? '.';
    const reportFile = path.join(tmp, `${def.id}.json`);
    const reportArg = path.posix.relative(cwd.replaceAll('\\', '/'), `${TMP_DIR}/${def.id}.json`);
    const substitute = (text: string) => text.replaceAll('{report}', reportArg);
    const argv = [...def.command, ...(def.report?.args ?? []).map(substitute)];
    const env = { ...def.env, ...Object.fromEntries(Object.entries(def.report?.env ?? {}).map(([key, value]) => [key, substitute(value)])) };
    const outcome: CheckOutcome = { id: def.id, title: def.title, rules: def.rules, command: renderCommand(argv), cwd, exitStatus: null, result: 'could-not-run', findings: [], notes: [], durationMs: 0 };

    const blocked = def.always ? undefined : (def.needs ?? []).find((need) => results.get(need) !== 'passed');
    const toolProblem = (def.tools ?? []).map((name) => tools[name]?.problem ?? null).find((problem) => problem !== null);
    if (blocked !== undefined) outcome.reason = `needs "${blocked}", which did not pass`;
    else if (toolProblem !== undefined) outcome.reason = toolProblem as string;
    else {
      const timeoutSeconds = def.timeoutSeconds ?? DEFAULT_TIMEOUT_SECONDS;
      // The cleanup entries must run to their end even after an interrupt, so they get no signal.
      const ran = await runCommand(argv, path.join(root, cwd), env, timeoutSeconds * 1000, def.always ? undefined : signal);
      outcome.exitStatus = ran.exit;
      outcome.durationMs = ran.ms;
      if (ran.problem === 'missing') outcome.reason = `command not found: ${def.command[0]}`;
      else if (ran.problem === 'timeout') outcome.reason = `timed out after ${timeoutSeconds} s`;
      else if (ran.problem === 'spawn') outcome.reason = `could not start: ${oneLine(root, ran.detail ?? 'unknown error')}`;
      else if (ran.problem === 'interrupted') outcome.reason = 'interrupted';
      else if (ran.problem === 'killed') outcome.reason = `stopped by signal ${ran.detail}`;
      else {
        const found = readFindings({ def, root, output: ran.output, exitStatus: ran.exit, reportFile });
        if ('unreadable' in found) outcome.reason = found.unreadable;
        else {
          outcome.notes = found.notes;
          const failing = found.findings.length;
          if (ran.exit === 0 && failing === 0) outcome.result = 'passed';
          else if (ran.exit === 0) {
            outcome.findings = found.findings;
            outcome.reason = `exit 0 with ${failing} failing finding${failing === 1 ? '' : 's'}: the command must exit non-zero when it finds a problem, or the app's CI would pass`;
          } else if (failing === 0) outcome.reason = `exit ${ran.exit}, and no finding could be read from the tool's output`;
          else {
            outcome.result = 'failed';
            outcome.findings = found.findings;
          }
        }
      }
      if (outcome.result !== 'passed') outcome.outputTail = ran.output.replace(/\u001b\[[0-9;]*[A-Za-z]/g, '').slice(-TAIL_CHARS);
    }
    results.set(def.id, outcome.result);
    outcomes.push(outcome);
    options.onProgress?.(`${def.id}: ${outcome.result}${outcome.reason === undefined ? '' : ` (${outcome.reason})`}`);
  }
  rmSync(tmp, { recursive: true, force: true });

  const position = new Map(list.checks.map((check, index) => [check.id, index]));
  outcomes.sort((a, b) => (position.get(a.id) as number) - (position.get(b.id) as number));
  return { checks: outcomes, tools: Object.fromEntries(Object.entries(tools).map(([name, tool]) => [name, tool.version])), interrupted: signal?.aborted === true };
}
