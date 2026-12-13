// T018: the `joist verify` command (specs/005-architecture-checks-verify/contracts/
// cli-verify.md): arguments, target errors, exit statuses, `--json`, the stale report and the
// interrupt. The apps are stubs (verify-stub.ts), so these tests run on every platform.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import type { CheckDef, ToolDef } from '../src/check-list.ts';
import { run } from '../src/main.ts';
import { entry, findingsReport, gone, stub, stubAppWithList } from './verify-stub.ts';

const scratch = mkdtempSync(path.join(tmpdir(), 'joist-verify-command-'));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));
const REPORT_JSON = '.joist/verify-report.json';
const REPORT_MD = '.joist/verify-report.md';

let n = 0;
const app = (checks: CheckDef[], tools: Record<string, ToolDef> = {}) => stubAppWithList(path.join(scratch, `app-${++n}`), checks, tools);
const passing = () => app([entry('a', stub('--print', 'hello')), entry('b', stub('--copy', 'note.json'), { rules: ['10'], report: findingsReport })]);
const failing = () => app([entry('boundaries', stub('--copy', 'failing.json', '--exit', '1'), { rules: ['7'], report: findingsReport }), entry('after', stub())]);

async function cli(root: string, argv: string[], signal?: AbortSignal) {
  let stdout = '';
  let stderr = '';
  const code = await run(['verify', ...argv], { cwd: root, stdout: (s) => (stdout += s), stderr: (s) => (stderr += s), ...(signal === undefined ? {} : { signal }) });
  return { code, stdout, stderr };
}
/** With --json, standard output holds exactly one line: one JSON document. */
function oneJson(stdout: string): Record<string, unknown> {
  expect(stdout.endsWith('\n')).toBe(true);
  expect(stdout.trimEnd().split('\n')).toHaveLength(1);
  return JSON.parse(stdout) as Record<string, unknown>;
}

describe('a run', () => {
  it('exits 0 when every check passed, writes both report files and prints a short summary', async () => {
    const root = passing();
    const r = await cli(root, []);
    expect(r.code).toBe(0);
    expect(r.stdout).toContain('joist verify: passed');
    expect(r.stdout).toContain(REPORT_MD);
    expect(r.stderr).toContain('a: passed');
    const report = JSON.parse(readFileSync(path.join(root, REPORT_JSON), 'utf8')) as Record<string, any>;
    expect(report).toMatchObject({ schema: 'joist-verify-report/1', ok: true, result: 'passed', target: { kind: 'app', name: 'acme-portal', profile: 'web-business' } });
    expect(report.versions).toMatchObject({ toolkit: '0.1.0', template: '4', checkList: 1 });
    expect(report.fingerprint).toMatchObject({ algorithm: 'sha256-list', unchangedDuringRun: true });
    expect(report.fingerprint.files).toBeGreaterThanOrEqual(6);
    expect(readFileSync(path.join(root, REPORT_MD), 'utf8')).toContain('# Verify report: acme-portal');
    expect(existsSync(path.join(root, '.joist/tmp'))).toBe(false);
  });

  it('exits 5 when a check failed, and lists each finding with its rule, file and line', async () => {
    const root = failing();
    const r = await cli(root, []);
    expect(r.code).toBe(5);
    expect(r.stdout).toContain('rule 7  apps/api/src/a.ts:4  must not import the HTTP framework');
    expect(r.stdout).toContain('joist verify: failed');
    expect(r.stderr).toContain('after: passed');
    const report = JSON.parse(readFileSync(path.join(root, REPORT_JSON), 'utf8')) as Record<string, any>;
    expect(report).toMatchObject({ ok: false, result: 'failed', summary: { passed: 1, failed: 1, couldNotRun: 0, findings: 1 } });
  });

  it('exits 5 when a check could not run', async () => {
    const root = app([entry('scan', stub(), { tools: ['ghost'] })], { ghost: { title: 'Ghost 1.0.0', version: ['no-such-command-for-joist-tests', '--version'], requires: '1.0.0' } });
    const r = await cli(root, []);
    expect(r.code).toBe(5);
    expect(r.stdout).toContain('could not run');
    expect(r.stdout).toContain('Ghost 1.0.0');
  });

  it('is not a pass when a file of the app changed during the run', async () => {
    const root = app([entry('writes', stub('--mark', 'tracked.txt'))]);
    const r = await cli(root, ['--json']);
    expect(r.code).toBe(5);
    const report = oneJson(r.stdout) as Record<string, any>;
    expect(report).toMatchObject({ ok: false, result: 'failed', summary: { passed: 1, failed: 0 }, fingerprint: { unchangedDuringRun: false } });
  });
});

describe('--json prints exactly one line on every path', () => {
  it('the report, identical to the report file, when the checks ran', async () => {
    for (const [root, code] of [[passing(), 0], [failing(), 5]] as const) {
      const r = await cli(root, ['--json']);
      expect(r.code).toBe(code);
      expect(oneJson(r.stdout)).toEqual(JSON.parse(readFileSync(path.join(root, REPORT_JSON), 'utf8')));
    }
  });

  it('an error document for a usage error and a target error', async () => {
    const usage = await cli(passing(), ['--json', '--affected']);
    expect(usage.code).toBe(2);
    expect(oneJson(usage.stdout)).toMatchObject({ ok: false, command: 'verify', error: { code: 'USAGE' } });
    const empty = path.join(scratch, 'empty-json');
    mkdirSync(empty);
    const target = await cli(empty, ['--json']);
    expect(target.code).toBe(4);
    expect(oneJson(target.stdout)).toMatchObject({ ok: false, command: 'verify', error: { code: 'NOT_A_TARGET' } });
  });
});

describe('arguments', () => {
  it.each([
    [['--affected'], /spec 012/],
    [['--drift'], /spec 010/],
    [['apps/api'], /no arguments|positional/i],
    [['--fast'], /--fast/],
  ])('%j is a usage error (exit 2) and runs nothing', async (argv, message) => {
    const root = app([entry('a', stub('--mark', 'ran.mark'))]);
    const r = await cli(root, argv);
    expect(r.code).toBe(2);
    expect(r.stdout).toBe('');
    expect(r.stderr).toMatch(/USAGE/);
    expect(r.stderr).toMatch(message);
    expect(existsSync(path.join(root, 'ran.mark'))).toBe(false);
    expect(existsSync(path.join(root, REPORT_JSON))).toBe(false);
  });

  it('--help prints the usage of verify, exits 0 and touches nothing', async () => {
    const root = passing();
    mkdirSync(path.join(root, '.joist'), { recursive: true });
    writeFileSync(path.join(root, REPORT_JSON), 'old');
    const r = await cli(root, ['--help']);
    expect(r.code).toBe(0);
    expect(r.stdout).toContain('Usage: joist verify [--json]');
    expect(readFileSync(path.join(root, REPORT_JSON), 'utf8')).toBe('old');
  });
});

describe('target errors (exit 4) write nothing', () => {
  it('a folder that is not an app', async () => {
    const root = path.join(scratch, 'empty');
    mkdirSync(root);
    const r = await cli(root, []);
    expect(r.code).toBe(4);
    expect(r.stderr).toContain('NOT_A_TARGET');
    expect(existsSync(path.join(root, '.joist'))).toBe(false);
  });

  it('an app from an older template, and an invalid list', async () => {
    const old = app([entry('a', stub())]);
    rmSync(path.join(old, 'joist.checks.json'));
    mkdirSync(path.join(old, 'scripts'));
    mkdirSync(path.join(old, 'vendor/design-system'), { recursive: true });
    writeFileSync(path.join(old, 'scripts/ci.sh'), '');
    writeFileSync(path.join(old, 'package.json'), JSON.stringify({ name: 'old', scripts: { 'ci:local': 'bash scripts/ci.sh' } }));
    const tooOld = await cli(old, []);
    expect(tooOld.code).toBe(4);
    expect(tooOld.stderr).toContain('TEMPLATE_TOO_OLD');

    const bad = app([entry('a', stub())]);
    writeFileSync(path.join(bad, 'joist.checks.json'), '{ "schema": 9 }');
    const invalid = await cli(bad, []);
    expect(invalid.code).toBe(4);
    expect(invalid.stderr).toContain('INVALID_CHECK_LIST');
    expect(existsSync(path.join(bad, '.joist'))).toBe(false);
  });
});

describe('the stale report', () => {
  it('is removed by every call except --help, also when the call then fails', async () => {
    for (const argv of [['--affected'], []]) {
      const root = argv.length === 0 ? failing() : passing();
      mkdirSync(path.join(root, '.joist'), { recursive: true });
      writeFileSync(path.join(root, REPORT_JSON), '{"ok":true}');
      writeFileSync(path.join(root, REPORT_MD), 'old green report');
      await cli(root, argv);
      const md = existsSync(path.join(root, REPORT_MD)) ? readFileSync(path.join(root, REPORT_MD), 'utf8') : '';
      expect(md).not.toContain('old green report');
    }
  });
});

describe('an interrupted run', () => {
  it('writes no report, exits 5, still runs the cleanup, and with --json prints one line with INTERRUPTED', async () => {
    for (const json of [false, true]) {
      const root = app([entry('slow', stub('--child', 'child.pid', '--sleep', '60000')), entry('never', stub('--mark', 'never.mark')), entry('down', stub('--mark', 'down.mark'), { always: true })]);
      const controller = new AbortController();
      const started = Date.now();
      const running = cli(root, json ? ['--json'] : [], controller.signal);
      while (!existsSync(path.join(root, 'child.pid')) && Date.now() - started < 20_000) await new Promise((r) => setTimeout(r, 50));
      controller.abort();
      const r = await running;
      expect(r.code).toBe(5);
      expect(existsSync(path.join(root, REPORT_JSON))).toBe(false);
      expect(existsSync(path.join(root, REPORT_MD))).toBe(false);
      expect(existsSync(path.join(root, 'never.mark'))).toBe(false);
      expect(existsSync(path.join(root, 'down.mark'))).toBe(true);
      expect(await gone(Number(readFileSync(path.join(root, 'child.pid'), 'utf8')))).toBe(true);
      if (json) expect(oneJson(r.stdout)).toMatchObject({ ok: false, command: 'verify', error: { code: 'INTERRUPTED' } });
      else {
        expect(r.stdout).toBe('');
        expect(r.stderr).toContain('INTERRUPTED');
      }
    }
  }, 60_000);
});
