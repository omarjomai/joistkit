// T011: the app's own runner, templates/web-business/scripts/checks.mjs
// (specs/005-architecture-checks-verify/contracts/check-list.md). It is copied into a temporary
// folder with a stub check list, so these tests need no install and run on every platform.
import { spawn, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';

const runner = fileURLToPath(new URL('../../../templates/web-business/scripts/checks.mjs', import.meta.url));
const scratch = mkdtempSync(path.join(tmpdir(), 'joist-app-runner-'));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

interface Entry {
  id: string;
  command: string[];
  title?: string;
  cwd?: string;
  env?: Record<string, string>;
  needs?: string[];
  tools?: string[];
  always?: boolean;
}
type Tools = Record<string, { title?: string; version: string[]; requires?: string; ready?: string[]; install?: string }>;

const node = (code: string) => ['node', '-e', code];
const say = (text: string) => node(`console.log('${text}')`);
const fail = (code: number) => node(`process.exit(${code})`);
const MISSING = ['no-such-command-for-joist-tests', '--version'];

let n = 0;
function app(checks: Entry[], tools: Tools = {}): string {
  const root = path.join(scratch, `app-${++n}`);
  mkdirSync(path.join(root, 'scripts'), { recursive: true });
  mkdirSync(path.join(root, 'sub'));
  copyFileSync(runner, path.join(root, 'scripts/checks.mjs'));
  const list = { schema: 1, kind: 'app', profile: 'web-business', templateVersion: '4', tools, checks: checks.map((c) => ({ title: `title of ${c.id}`, rules: [], ...c })), notBuilt: [] };
  writeFileSync(path.join(root, 'joist.checks.json'), JSON.stringify(list));
  return root;
}

function run(root: string, args: string[] = [], env: Record<string, string> = {}) {
  const r = spawnSync(process.execPath, ['scripts/checks.mjs', ...args], { cwd: root, env: { ...process.env, ...env }, encoding: 'utf8' });
  const out = `${r.stdout}${r.stderr}`.replaceAll('\r\n', '\n');
  return {
    code: r.status,
    out,
    lines: out.split('\n').filter((l) => l !== ''),
    steps: [...out.matchAll(/^== CI step (\d+): (.*) \[([a-z0-9-]+)\]$/gm)].map((m) => `${m[1]} ${m[3]}`),
  };
}

describe('a full run', () => {
  it('runs every entry in order, with a step header before each, and ends with "CI passed"', () => {
    const r = run(app([{ id: 'a', command: say('ran a') }, { id: 'b', command: say('ran b') }, { id: 'c', command: say('ran c'), always: true }]));
    expect(r.code).toBe(0);
    expect(r.steps).toEqual(['1 a', '2 b', '3 c']);
    expect(r.lines.filter((l) => l.startsWith('==') || l.startsWith('ran'))).toEqual([
      '== CI step 1: title of a [a]',
      'ran a',
      '== CI step 2: title of b [b]',
      'ran b',
      '== CI step 3: title of c [c]',
      'ran c',
    ]);
    expect(r.lines.at(-1)).toBe('CI passed: steps 0–3.');
  });

  it('stops at the first failing entry, still runs the always entries, and names the failure', () => {
    const r = run(app([{ id: 'a', command: say('ran a') }, { id: 'b', command: fail(3) }, { id: 'c', command: say('ran c') }, { id: 'd', command: say('ran d'), always: true }]));
    expect(r.code).toBe(1);
    expect(r.steps).toEqual(['1 a', '2 b', '4 d']);
    expect(r.out).not.toContain('ran c');
    expect(r.out).toContain('ran d');
    expect(r.lines.at(-1)).toBe('CI failed at b (exit 3).');
  });

  // Ctrl-C in a terminal reaches the whole foreground process group: the runner and the running
  // command. POSIX only (Windows has no process groups to signal this way).
  it.skipIf(process.platform === 'win32')('on Ctrl-C stops after the running entry, still runs the always entries, and exits 130', async () => {
    const root = app([
      { id: 'slow', command: node("require('fs').writeFileSync('started', ''); setTimeout(() => {}, 30000)") },
      { id: 'next', command: say('ran next') },
      { id: 'cleanup', command: node("require('fs').writeFileSync('cleaned', '')"), always: true },
    ]);
    const child = spawn(process.execPath, ['scripts/checks.mjs'], { cwd: root, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    child.stdout.on('data', (d: Buffer) => (out += d.toString()));
    child.stderr.on('data', (d: Buffer) => (out += d.toString()));
    const exited = new Promise<number | null>((resolve) => child.on('close', (code) => resolve(code)));
    const until = Date.now() + 15_000;
    while (!existsSync(path.join(root, 'started')) && Date.now() < until) await new Promise((r) => setTimeout(r, 50));
    process.kill(-(child.pid as number), 'SIGINT');
    expect(await exited).toBe(130);
    expect(existsSync(path.join(root, 'cleaned'))).toBe(true);
    expect(out).not.toContain('ran next');
    expect(out.trimEnd().split('\n').at(-1)).toBe('CI interrupted at slow.');
  });

  it('fails when an always entry fails in an otherwise green run, and reports the first failure otherwise', () => {
    const green = run(app([{ id: 'a', command: say('ran a') }, { id: 'd', command: fail(4), always: true }]));
    expect(green.code).toBe(1);
    expect(green.lines.at(-1)).toBe('CI failed at d (exit 4).');
    const red = run(app([{ id: 'a', command: fail(2) }, { id: 'd', command: fail(4), always: true }]));
    expect(red.lines.at(-1)).toBe('CI failed at a (exit 2).');
  });

  it('runs an entry in its folder with its environment, which wins over a value the caller set', () => {
    const root = app([
      { id: 'where', command: node(`console.log('in ' + require('node:path').basename(process.cwd()))`), cwd: 'sub' },
      { id: 'port', command: node(`console.log('PORT is ' + process.env.APP_PORT + ', other is ' + process.env.OTHER)`), env: { APP_PORT: '3100' } },
    ]);
    const r = run(root, [], { APP_PORT: '43130', OTHER: 'kept' });
    expect(r.code).toBe(0);
    expect(r.out).toContain('in sub');
    expect(r.out).toContain('PORT is 3100, other is kept');
  });
});

describe('the preflight of a full run', () => {
  const ghost = { title: 'Ghost 1.2.3', version: MISSING, requires: '1.2.3', install: 'run: install-ghost' };

  it('a missing tool fails before any entry, naming the tool, the version and the install hint; always entries still run', () => {
    const r = run(app([{ id: 'a', command: say('ran a') }, { id: 'scan', command: say('ran scan'), tools: ['ghost'] }, { id: 'd', command: say('ran d'), always: true }], { ghost }));
    expect(r.code).toBe(1);
    expect(r.out).toMatch(/CI preflight failed: Ghost 1\.2\.3 is required \(.*\); run: install-ghost/);
    expect(r.out).not.toContain('ran a');
    expect(r.steps).toEqual(['3 d']);
    expect(r.lines.at(-1)).toBe('CI failed at preflight (exit 1).');
  });

  it('a wrong version, an old major version and a tool that is not ready fail; a matching tool passes', () => {
    const version = (v: string) => node(`console.log('tool version ${v} (build 7)')`);
    const check = (tool: Tools[string]) => run(app([{ id: 'a', command: say('ran a'), tools: ['t'] }], { t: tool }));
    expect(check({ version: version('1.2.3'), requires: '1.2.3' }).code).toBe(0);
    expect(check({ version: version('24.18.0'), requires: '>=24' }).code).toBe(0);
    const wrong = check({ title: 'Tool 1.2.3', version: version('1.2.4'), requires: '1.2.3' });
    expect(wrong.code).toBe(1);
    expect(wrong.out).toContain('CI preflight failed: Tool 1.2.3 is required (found 1.2.4)');
    const old = check({ version: version('22.1.0'), requires: '>=24' });
    expect(old.out).toContain('CI preflight failed: t >=24 is required (found 22.1.0)');
    const notReady = check({ title: 'Tool', version: version('1.2.3'), ready: fail(1) });
    expect(notReady.code).toBe(1);
    expect(notReady.out).toMatch(/CI preflight failed: Tool is required \(.*failed\)/);
  });

  it('a tool that no entry names is not checked', () => {
    expect(run(app([{ id: 'a', command: say('ran a') }], { ghost })).code).toBe(0);
  });
});

describe('--list and usage', () => {
  it('--list prints id, folder and command of every entry and runs nothing', () => {
    const r = run(app([{ id: 'a', command: say('ran a'), cwd: 'sub' }, { id: 'b', command: ['pnpm', 'exec', 'eslint', '.'] }]), ['--list']);
    expect(r.code).toBe(0);
    expect(r.lines).toEqual([`a\tsub\tnode -e "console.log('ran a')"`, 'b\t.\tpnpm exec eslint .']);
  });

  it('an unknown id or option is a usage error and runs nothing', () => {
    const root = app([{ id: 'a', command: say('ran a') }]);
    for (const args of [['nope'], ['--fast'], ['a', 'nope']]) {
      const r = run(root, args);
      expect(r.code).toBe(2);
      expect(r.out).toContain('Usage: node scripts/checks.mjs');
      expect(r.out).not.toContain('ran a');
    }
  });
});

describe('a subset run (node scripts/checks.mjs <id>...)', () => {
  const ghost = { title: 'Ghost', version: MISSING, requires: '1.2.3' };
  const entries: Entry[] = [
    { id: 'a', command: say('ran a') },
    { id: 'b', command: say('ran b'), needs: ['a'] },
    { id: 'scan', command: say('ran scan'), tools: ['ghost'] },
    { id: 'c', command: say('ran c') },
    { id: 'd', command: say('ran d'), always: true },
  ];

  it('runs the listed entries in list order, with the step numbers of the full list', () => {
    const r = run(app(entries, { ghost }), ['c', 'a']);
    expect(r.code).toBe(0);
    expect(r.steps).toEqual(['1 a', '4 c']);
    expect(r.lines.filter((l) => l.startsWith('ran'))).toEqual(['ran a', 'ran c']);
    expect(r.out).not.toContain('CI passed');
  });

  it('does not add needs, and runs an always entry only when it is listed', () => {
    const alone = run(app(entries, { ghost }), ['b']);
    expect(alone.code).toBe(0);
    expect(alone.lines.filter((l) => l.startsWith('ran'))).toEqual(['ran b']);
    const withCleanup = run(app(entries, { ghost }), ['d', 'b']);
    expect(withCleanup.lines.filter((l) => l.startsWith('ran'))).toEqual(['ran b', 'ran d']);
  });

  it('a failing entry does not start the cleanup entry that was not listed', () => {
    const r = run(app([{ id: 'a', command: fail(5) }, { id: 'd', command: say('ran d'), always: true }]), ['a']);
    expect(r.code).toBe(1);
    expect(r.out).not.toContain('ran d');
    expect(r.lines.at(-1)).toBe('Failed at a (exit 5).');
  });

  it('checks only the tools of the listed entries', () => {
    expect(run(app(entries, { ghost }), ['a', 'c']).code).toBe(0);
    const r = run(app(entries, { ghost }), ['scan']);
    expect(r.code).toBe(1);
    expect(r.out).toContain('CI preflight failed: Ghost is required');
    expect(r.out).not.toContain('ran scan');
  });
});
