// T024: `joist verify` on a freshly generated app, with the real tools and containers
// (specs/005-architecture-checks-verify/contracts/cli-verify.md, evidence-report.md; SC-002,
// SC-003). The rules table is checked against the app's list as it stands: every rule an entry
// names has a result, every "not built yet" entry is listed with its spec.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cliMain, exec, freshScratch, generate, ok, start, waitFor } from './e2e-helpers.ts';

const CI_PROJECT = 'acme-portal-ci';
const REPORT_JSON = '.joist/verify-report.json';
const REPORT_MD = '.joist/verify-report.md';
let shell: string;
const verify = (...args: string[]) => exec(process.execPath, [cliMain, 'verify', ...args], shell);
const running = () => ok('docker', ['ps', '-a', '-q', '--filter', `label=com.docker.compose.project=${CI_PROJECT}`], shell).trim();
const volumes = () => ok('docker', ['volume', 'ls', '-q', '--filter', `label=com.docker.compose.project=${CI_PROJECT}`], shell).trim();
const read = (file: string) => readFileSync(path.join(shell, file), 'utf8');

interface List {
  checks: { id: string; rules: string[] }[];
  notBuilt: { rule: string; part?: string; spec: string }[];
}
interface Report {
  ok: boolean;
  result: string;
  target: { name: string };
  versions: { template: string; tools: Record<string, string | null> };
  fingerprint: { files: number; unchangedDuringRun: boolean };
  summary: { passed: number; failed: number; couldNotRun: number; notBuilt: number; findings: number };
  rules: { rule: string; part?: string; result: string; checks: string[]; spec?: string }[];
  checks: { id: string; result: string; exitStatus: number | null; command: string }[];
  run: unknown;
}

beforeAll(() => {
  shell = generate('acme-portal', freshScratch('verify'));
});
afterAll(() => {
  exec('docker', ['compose', '-p', CI_PROJECT, 'down', '-v', '--rmi', 'local', '--remove-orphans'], shell);
});

describe('joist verify on a fresh app', () => {
  let first: Report;

  it('runs every entry of the list, exits 0 and writes both report files', () => {
    const r = verify();
    expect(r.code, r.out.slice(-3000)).toBe(0);
    expect(r.out).toContain('joist verify: passed');
    first = JSON.parse(read(REPORT_JSON)) as Report;
    const list = JSON.parse(read('joist.checks.json')) as List;
    // The template's version number (template.json): 5 and 6 came with spec 006, 7 with the Joistkit rename, 8 with the downloaded security rules.
    expect(first).toMatchObject({ ok: true, result: 'passed', target: { name: 'acme-portal' }, versions: { template: '8' } });
    expect(first.checks.map((c) => `${c.id}: ${c.result}`)).toEqual(list.checks.map((c) => `${c.id}: passed`));
    expect(first.summary).toMatchObject({ passed: list.checks.length, failed: 0, couldNotRun: 0, findings: 0 });
    expect(first.fingerprint.unchangedDuringRun).toBe(true);
    expect(first.fingerprint.files).toBeGreaterThan(50);
    expect(first.versions.tools.node).toMatch(/^24\./);
    expect(read(REPORT_MD)).toContain('# Verify report: acme-portal');
    expect(existsSync(path.join(shell, '.joist/tmp'))).toBe(false);
    // The containers ran in the CI project and are gone.
    expect(running()).toBe('');
    expect(volumes()).toBe('');
  });

  it('the rules table covers the twelve rules as the list states them', () => {
    const list = JSON.parse(read('joist.checks.json')) as List;
    const checked = [...new Set(list.checks.flatMap((c) => c.rules))];
    for (const rule of checked) {
      const row = first.rules.find((r) => r.rule === rule && r.result !== 'not-built');
      expect(row, `rule ${rule}`).toBeDefined();
      expect(row?.result).toBe('passed');
      expect(row?.checks).toEqual(list.checks.filter((c) => c.rules.includes(rule)).map((c) => c.id));
    }
    expect(first.rules.filter((r) => r.result === 'not-built').map((r) => `${r.rule}|${r.part ?? ''}|${r.spec}`).sort()).toEqual(list.notBuilt.map((n) => `${n.rule}|${n.part ?? ''}|${n.spec}`).sort());
    for (let rule = 1; rule <= 12; rule++) expect(first.rules.some((r) => r.rule === String(rule)), `rule ${rule}`).toBe(true);
    expect(first.summary.notBuilt).toBe(list.notBuilt.length);
  });

  it('a second run gives an identical report outside the run section, and --json prints the report', () => {
    const md = read(REPORT_MD);
    const r = exec(process.execPath, [cliMain, 'verify', '--json'], shell);
    expect(r.code).toBe(0);
    const second = JSON.parse(read(REPORT_JSON)) as Report;
    expect({ ...second, run: null }).toEqual({ ...first, run: null });
    expect(second.run).not.toEqual(first.run);
    const above = (text: string) => text.split('\n## Run details\n')[0];
    expect(above(read(REPORT_MD))).toBe(above(md));
    // Standard output holds the report as one line; progress went to standard error.
    const lines = r.out.split('\n').filter((l) => l.startsWith('{"schema"'));
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0] as string)).toEqual(second);
  });
});

describe('an interrupt while the containers are up', () => {
  it('leaves no report, exits 5, and the cleanup entry has removed the containers and the volume', async () => {
    expect(existsSync(path.join(shell, REPORT_JSON))).toBe(true);
    const run = start(process.execPath, [cliMain, 'verify'], shell);
    await waitFor(async () => /• (up|healthy): passed/.test(run.output()), 300_000, 'the containers to start');
    expect(running()).not.toBe('');
    run.signal('SIGINT');
    const code = await run.exited;
    expect(code, run.output().slice(-2000)).toBe(5);
    expect(run.output()).toContain('INTERRUPTED');
    expect(existsSync(path.join(shell, REPORT_JSON))).toBe(false);
    expect(existsSync(path.join(shell, REPORT_MD))).toBe(false);
    expect(running()).toBe('');
    expect(volumes()).toBe('');
  });
});
