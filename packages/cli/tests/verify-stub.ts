// Shared by the verify unit tests: a stub app whose check commands are one small Node script, so
// the tests need no install and run on every platform.
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { CheckDef, CheckList, ReportDef, ToolDef } from '../src/check-list.ts';

// One stub for every case: it can mark that it ran, write a findings file, change a file of the
// app, start a child that outlives it, wait, and exit with a given status.
const STUB = `
import { spawn } from 'node:child_process';
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i < 0 ? undefined : args[i + 1]; };
if (opt('--mark')) writeFileSync(opt('--mark'), path.basename(process.cwd()) + ' ' + (process.env.APP_PORT ?? 'none') + ' ' + (process.env.OTHER ?? 'none'));
if (opt('--print')) console.log(opt('--print'));
if (opt('--copy')) { mkdirSync(path.dirname(opt('--report')), { recursive: true }); copyFileSync(opt('--copy'), opt('--report')); }
if (opt('--child')) { const c = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 120000)'], { stdio: 'ignore' }); writeFileSync(opt('--child'), String(c.pid)); }
setTimeout(() => process.exit(Number(opt('--exit') ?? 0)), Number(opt('--sleep') ?? 0));
`;
const FAILING = { findings: [{ rule: '7', code: 'rule-7/no-http', file: 'apps/api/src/a.ts', line: 4, message: 'must not import the HTTP framework', failing: true }] };
const NOTE_ONLY = { findings: [{ rule: '10', code: 'x [WARNING]', file: 'apps/api/src/a.ts', line: 2, message: 'listed only', failing: false }] };

/** The `notBuilt` part of template version 4's check list (contracts/check-list.md). */
export const NOT_BUILT_V4: CheckList['notBuilt'] = [
  { rule: '2', spec: '011' },
  { rule: '3', part: 'graph half', spec: '011' },
  { rule: '4', spec: '005b' },
  { rule: '11', spec: '005b' },
  { rule: '12', spec: '010' },
  { rule: 'locations', spec: '005b' },
];

/** Writes the stub script and three findings files (failing.json, note.json, error.json) into `root`. */
export function stubApp(root: string): string {
  mkdirSync(path.join(root, 'sub'), { recursive: true });
  writeFileSync(path.join(root, 'stub.mjs'), STUB);
  writeFileSync(path.join(root, 'failing.json'), JSON.stringify(FAILING));
  writeFileSync(path.join(root, 'note.json'), JSON.stringify(NOTE_ONLY));
  writeFileSync(path.join(root, 'error.json'), JSON.stringify({ findings: [], error: 'the scanner crashed' }));
  return root;
}

export const stub = (...args: string[]) => ['node', 'stub.mjs', ...args];
export const findingsReport: ReportDef = { format: 'findings', args: ['--report', '{report}'] };
export const exitReport: ReportDef = { format: 'exit', defaultRule: 'build', file: 'package.json', message: 'the step failed' };

export function entry(id: string, command: string[], more: Partial<CheckDef> = {}): CheckDef {
  return { id, title: `title of ${id}`, rules: [], command, report: exitReport, ...more };
}

/** A complete, valid check list around `checks`: every rule they do not name is "not built yet". */
export function listOf(checks: CheckDef[], tools: Record<string, ToolDef> = {}): CheckList {
  const covered = new Set(checks.flatMap((c) => c.rules));
  const notBuilt = Array.from({ length: 12 }, (_, i) => String(i + 1))
    .filter((rule) => !covered.has(rule))
    .map((rule) => ({ rule, spec: '099' }));
  return { schema: 1, kind: 'app', profile: 'web-business', templateVersion: '4', tools, checks, notBuilt };
}

/** A stub app with package.json, .gitignore and the given check list. */
export function stubAppWithList(root: string, checks: CheckDef[], tools: Record<string, ToolDef> = {}): string {
  stubApp(root);
  writeFileSync(path.join(root, 'package.json'), JSON.stringify({ name: 'acme-portal' }));
  writeFileSync(path.join(root, '.gitignore'), '.joist/\n*.mark\n*.pid\n');
  writeFileSync(path.join(root, 'joist.checks.json'), JSON.stringify(listOf(checks, tools)));
  return root;
}

const alive = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
/** True once the process is gone (waits up to five seconds). */
export async function gone(pid: number): Promise<boolean> {
  for (let i = 0; i < 50 && alive(pid); i++) await new Promise((r) => setTimeout(r, 100));
  return !alive(pid);
}
