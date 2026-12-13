// T014: the runner behind `joist verify` (specs/005-architecture-checks-verify/contracts/
// cli-verify.md, "Behaviour" and "Result of one check"). The lists here are stubs: every command
// is a small Node script written into a temporary folder, so the tests need no install and run on
// every platform.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it, vi } from 'vitest';
import type { ToolDef } from '../src/check-list.ts';
import { type CheckOutcome, missingOnWindows, runChecks } from '../src/run-checks.ts';
import { entry, exitReport, findingsReport, gone, stub, stubApp } from './verify-stub.ts';

const scratch = mkdtempSync(path.join(tmpdir(), 'joist-verify-run-'));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

let n = 0;
const app = () => stubApp(path.join(scratch, `app-${++n}`));
const byId = (checks: CheckOutcome[]) => Object.fromEntries(checks.map((c) => [c.id, c]));

describe('the result of one check', () => {
  it('passed: exit 0 and no failing finding; notes are kept', async () => {
    const root = app();
    const { checks } = await runChecks({
      root,
      list: { tools: {}, checks: [entry('plain', stub('--print', 'hello')), entry('scan', stub('--copy', 'note.json'), { rules: ['10'], report: findingsReport })] },
    });
    const r = byId(checks);
    expect(r.plain).toMatchObject({ result: 'passed', exitStatus: 0, findings: [], notes: [] });
    expect(r.plain).not.toHaveProperty('reason');
    expect(r.scan).toMatchObject({ result: 'passed', exitStatus: 0, findings: [] });
    expect(r.scan?.notes).toHaveLength(1);
  });

  it('failed: a non-zero exit with at least one failing finding', async () => {
    const root = app();
    const { checks } = await runChecks({
      root,
      list: { tools: {}, checks: [entry('boundaries', stub('--copy', 'failing.json', '--exit', '1'), { rules: ['7'], report: findingsReport }), entry('gen', stub('--exit', '3'), { report: { ...exitReport, defaultRule: '5' } })] },
    });
    const r = byId(checks);
    expect(r.boundaries).toMatchObject({ result: 'failed', exitStatus: 1 });
    expect(r.boundaries?.findings).toEqual([{ rule: '7', code: 'rule-7/no-http', file: 'apps/api/src/a.ts', line: 4, message: 'must not import the HTTP framework' }]);
    expect(r.gen).toMatchObject({ result: 'failed', exitStatus: 3 });
    expect(r.gen?.findings).toEqual([{ rule: '5', code: 'exit-3', file: 'package.json', line: 1, message: 'the step failed' }]);
  });

  it('could not run: a non-zero exit with nothing readable, a report that says so, or output that cannot be read', async () => {
    const root = app();
    const { checks } = await runChecks({
      root,
      list: {
        tools: {},
        checks: [
          entry('silent', stub('--exit', '2'), { report: findingsReport }),
          entry('crashed', stub('--copy', 'error.json', '--exit', '2'), { report: findingsReport }),
          entry('no-report', stub(), { report: findingsReport }),
        ],
      },
    });
    const r = byId(checks);
    expect(r.silent).toMatchObject({ result: 'could-not-run', exitStatus: 2 });
    expect(r.silent?.reason).toMatch(/report/);
    expect(r.crashed).toMatchObject({ result: 'could-not-run', exitStatus: 2, reason: 'the scanner crashed' });
    // Exit 0 without a readable report is not a pass: verify cannot confirm what the tool found.
    expect(r['no-report']).toMatchObject({ result: 'could-not-run', exitStatus: 0 });
  });

  it('could not run: exit 0 with a failing finding, because the app\'s CI would pass on it', async () => {
    const root = app();
    const { checks } = await runChecks({ root, list: { tools: {}, checks: [entry('lenient', stub('--copy', 'failing.json'), { report: findingsReport })] } });
    expect(checks[0]).toMatchObject({ result: 'could-not-run', exitStatus: 0 });
    expect(checks[0]?.reason).toMatch(/exit 0 with 1 failing finding/);
    expect(checks[0]?.findings).toHaveLength(1);
  });

  it('could not run: the command does not exist', async () => {
    const root = app();
    const { checks } = await runChecks({ root, list: { tools: {}, checks: [entry('ghost', ['no-such-command-for-joist-tests', '--flag'])] } });
    expect(checks[0]).toMatchObject({ result: 'could-not-run' });
    expect(checks[0]?.reason).toMatch(/no-such-command-for-joist-tests/);
  });

  // cmd.exe's message is in the system's language, so a missing program is also recognised by
  // looking for it on the path; a program that exists and fails is a real failure.
  it('on Windows, a missing program is recognised in any language, and a failing program is not missing', () => {
    const bin = path.join(scratch, 'win-bin');
    mkdirSync(bin, { recursive: true });
    writeFileSync(path.join(bin, 'tool.CMD'), '@exit /b 1\r\n');
    const env = { Path: bin, PATHEXT: '.COM;.EXE;.BAT;.CMD' };
    const french = "'ghost' n'est pas reconnu en tant que commande interne ou externe, un programme exécutable ou un fichier de commandes.";
    expect(missingOnWindows('ghost', 1, french, scratch, env)).toBe(true);
    expect(missingOnWindows('tool', 1, 'the tool found a problem', scratch, env)).toBe(false);
    expect(missingOnWindows(path.join(bin, 'tool.CMD'), 1, '', scratch, env)).toBe(false);
    expect(missingOnWindows('ghost', 0, '', scratch, env)).toBe(false);
  });

  // A command stopped by a signal verify did not send (the out-of-memory killer, say) has no
  // result: it could not run, and it is not a finding. POSIX only: Windows has no such signals.
  it.skipIf(process.platform === 'win32')('could not run: the command was stopped by a signal verify did not send', async () => {
    const root = app();
    const { checks } = await runChecks({ root, list: { tools: {}, checks: [entry('killed', ['node', '-e', "process.kill(process.pid, 'SIGKILL')"], { report: exitReport })] } });
    expect(checks[0]).toMatchObject({ result: 'could-not-run', exitStatus: null, findings: [], reason: 'stopped by signal SIGKILL' });
  });
});

describe('tools', () => {
  const version = (v: string) => ['node', '-e', `console.log('version ${v}')`];
  const tools: Record<string, ToolDef> = {
    present: { version: version('1.2.3'), requires: '1.2.3' },
    old: { title: 'Scanner 2.0.0', version: version('1.9.0'), requires: '2.0.0', install: 'run: install-scanner' },
    absent: { title: 'Ghost 1.0.0', version: ['no-such-command-for-joist-tests', '--version'], requires: '1.0.0', install: 'run: install-ghost' },
    stopped: { title: 'Daemon', version: version('3.0.0'), ready: ['node', '-e', 'process.exit(1)'] },
  };

  it('a check whose tool is missing, at the wrong version or not ready is not started and names the tool', async () => {
    const root = app();
    const mark = (name: string) => path.join(root, `${name}.mark`);
    const { checks, tools: found } = await runChecks({
      root,
      list: {
        tools,
        checks: [
          entry('ok', stub('--mark', mark('ok')), { tools: ['present'] }),
          entry('wrong', stub('--mark', mark('wrong')), { tools: ['old'] }),
          entry('missing', stub('--mark', mark('missing')), { tools: ['present', 'absent'] }),
          entry('not-ready', stub('--mark', mark('not-ready')), { tools: ['stopped'] }),
        ],
      },
    });
    const r = byId(checks);
    expect(r.ok?.result).toBe('passed');
    expect(r.wrong).toMatchObject({ result: 'could-not-run', exitStatus: null, reason: 'Scanner 2.0.0 is required, found 1.9.0 (run: install-scanner)' });
    expect(r.missing).toMatchObject({ result: 'could-not-run', exitStatus: null });
    expect(r.missing?.reason).toMatch(/^tool not found: Ghost 1\.0\.0 \(run: install-ghost\)$/);
    expect(r['not-ready']).toMatchObject({ result: 'could-not-run', exitStatus: null });
    expect(r['not-ready']?.reason).toMatch(/Daemon/);
    expect(['ok', 'wrong', 'missing', 'not-ready'].map((name) => existsSync(mark(name)))).toEqual([true, false, false, false]);
    expect(found).toEqual({ absent: null, old: '1.9.0', present: '1.2.3', stopped: '3.0.0' });
  });
});

describe('the run', () => {
  it('keeps going after a failure, blocks what needs a check that did not pass, and always runs the cleanup', async () => {
    const root = app();
    const mark = (name: string) => path.join(root, `${name}.mark`);
    const { checks, interrupted } = await runChecks({
      root,
      list: {
        tools: {},
        checks: [
          entry('install', stub('--exit', '1')),
          entry('build', stub('--mark', mark('build')), { needs: ['install'] }),
          entry('tests', stub('--mark', mark('tests')), { needs: ['build'] }),
          entry('lint', stub('--mark', mark('lint'))),
          entry('down', stub('--mark', mark('down')), { always: true, needs: ['install'] }),
        ],
      },
    });
    expect(interrupted).toBe(false);
    expect(checks.map((c) => `${c.id}: ${c.result}`)).toEqual(['install: failed', 'build: could-not-run', 'tests: could-not-run', 'lint: passed', 'down: passed']);
    const r = byId(checks);
    expect(r.build).toMatchObject({ exitStatus: null, reason: 'needs "install", which did not pass' });
    expect(r.tests?.reason).toBe('needs "build", which did not pass');
    expect(['build', 'tests', 'lint', 'down'].map((name) => existsSync(mark(name)))).toEqual([false, false, true, true]);
  });

  it('runs a check in its folder with its environment, which wins over the caller\'s, and adds the report arguments', async () => {
    const root = app();
    const before = { APP_PORT: process.env.APP_PORT, OTHER: process.env.OTHER };
    process.env.APP_PORT = '43130';
    process.env.OTHER = 'kept';
    try {
      const { checks } = await runChecks({
        root,
        list: {
          tools: {},
          checks: [
            entry('where', ['node', '../stub.mjs', '--mark', '../where.mark'], { cwd: 'sub', env: { APP_PORT: '3100' } }),
            entry('scan', ['node', '../stub.mjs', '--copy', '../note.json'], { cwd: 'sub', report: findingsReport }),
          ],
        },
      });
      expect(readFileSync(path.join(root, 'where.mark'), 'utf8')).toBe('sub 3100 kept');
      const r = byId(checks);
      expect(r.where).toMatchObject({ command: 'node ../stub.mjs --mark ../where.mark', cwd: 'sub', result: 'passed' });
      // The report path is under .joist/tmp at the app root, written relative to the entry's folder.
      expect(r.scan).toMatchObject({ command: 'node ../stub.mjs --copy ../note.json --report ../.joist/tmp/scan.json', result: 'passed' });
      expect(existsSync(path.join(root, '.joist/tmp'))).toBe(false);
    } finally {
      for (const [k, v] of Object.entries(before)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
    }
  });

  it('stops a check that runs past its timeout, with its child processes', async () => {
    const root = app();
    const pidFile = path.join(root, 'child.pid');
    const { checks } = await runChecks({
      root,
      list: { tools: {}, checks: [entry('slow', stub('--child', pidFile, '--sleep', '60000'), { timeoutSeconds: 2 }), entry('after', stub())] },
    });
    expect(checks[0]).toMatchObject({ result: 'could-not-run', exitStatus: null, reason: 'timed out after 2 s' });
    expect(checks[1]?.result).toBe('passed');
    expect(await gone(Number(readFileSync(pidFile, 'utf8')))).toBe(true);
  }, 30_000);

  it('on interrupt stops the running check with its children, skips the rest and still runs the cleanup', async () => {
    const root = app();
    const pidFile = path.join(root, 'child.pid');
    const mark = (name: string) => path.join(root, `${name}.mark`);
    const controller = new AbortController();
    const started = Date.now();
    const run = runChecks({
      root,
      signal: controller.signal,
      list: {
        tools: {},
        checks: [
          entry('first', stub('--mark', mark('first'))),
          entry('slow', stub('--child', pidFile, '--sleep', '60000')),
          entry('never', stub('--mark', mark('never'))),
          entry('down', stub('--mark', mark('down')), { always: true }),
        ],
      },
    });
    // The interrupt arrives while the second check runs (the runner's own stop path, no real signal).
    while (!existsSync(pidFile) && Date.now() - started < 20_000) await new Promise((r) => setTimeout(r, 50));
    controller.abort();
    const { checks, interrupted } = await run;
    expect(interrupted).toBe(true);
    expect(checks.map((c) => `${c.id}: ${c.result}`)).toEqual(['first: passed', 'slow: could-not-run', 'down: passed']);
    expect(byId(checks).slow).toMatchObject({ exitStatus: null, reason: 'interrupted' });
    expect(existsSync(mark('never'))).toBe(false);
    expect(existsSync(mark('down'))).toBe(true);
    expect(await gone(Number(readFileSync(pidFile, 'utf8')))).toBe(true);
    expect(Date.now() - started).toBeLessThan(30_000);
  }, 40_000);

  it('measures durations with a clock that cannot go back, so a wall-clock jump gives no negative duration', async () => {
    let now = 2_000_000_000_000;
    const clock = vi.spyOn(Date, 'now').mockImplementation(() => (now -= 60_000)); // the wall clock keeps going back
    try {
      const { checks } = await runChecks({ root: app(), list: { tools: {}, checks: [entry('a', stub('--sleep', '50')), entry('b', stub())] } });
      for (const c of checks) expect(c.durationMs, c.id).toBeGreaterThanOrEqual(0);
      expect(checks[0]?.durationMs).toBeGreaterThanOrEqual(40);
    } finally {
      clock.mockRestore();
    }
  });

  it('reports progress, one line per check', async () => {
    const root = app();
    const lines: string[] = [];
    await runChecks({ root, onProgress: (line) => lines.push(line), list: { tools: {}, checks: [entry('a', stub()), entry('b', stub('--exit', '1'))] } });
    expect(lines).toEqual(['a: passed', 'b: failed']);
  });
});
