// T017: the evidence report, format v1
// (specs/005-architecture-checks-verify/contracts/evidence-report.md). The report has a
// deterministic part and one `run` section; the rules table always covers the twelve rules.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import type { CheckDef, CheckList } from '../src/check-list.ts';
import type { Finding } from '../src/findings.ts';
import { REPORT_JSON, REPORT_MD, type ReportInput, buildReport, removeReport, renderMarkdown, writeReport } from '../src/report.ts';
import type { CheckOutcome } from '../src/run-checks.ts';
import { NOT_BUILT_V4 } from './verify-stub.ts';

const scratch = mkdtempSync(path.join(tmpdir(), 'joist-verify-report-'));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

// The entries of template version 4 with the rules each one covers (contracts/check-list.md).
const V4: [string, string[]][] = [
  ['install', []],
  ['build-contracts', []],
  ['typecheck-api', ['3']],
  ['app-loads', ['3']],
  ['generated-current', ['5']],
  ['typecheck-web', []],
  ['lint', ['5', '6', '8']],
  ['boundaries', ['1', '5', '6', '7']],
  ['duplication', ['9']],
  ['security', ['10']],
  ['silencing', []],
  ['unit-tests', []],
  ['image', []],
  ['up', []],
  ['healthy', []],
  ['e2e', []],
  ['down', []],
];
const list: Pick<CheckList, 'checks' | 'notBuilt' | 'ruleInfo'> = {
  checks: V4.map(([id, rules]): CheckDef => ({ id, title: `title of ${id}`, rules, command: ['tool', id] })),
  notBuilt: NOT_BUILT_V4,
  ruleInfo: { '3': { part: 'type level' }, '8': { note: 'known gaps are closed by spec 005b' } },
};

function outcome(id: string, more: Partial<CheckOutcome> = {}): CheckOutcome {
  const def = list.checks.find((c) => c.id === id) as CheckDef;
  return { id, title: def.title, rules: def.rules, command: `tool ${id}`, cwd: '.', exitStatus: 0, result: 'passed', findings: [], notes: [], durationMs: 1200, ...more };
}
function input(changes: Record<string, Partial<CheckOutcome>> = {}, more: Partial<ReportInput> = {}): ReportInput {
  return {
    target: { kind: 'app', name: 'acme-portal', profile: 'web-business' },
    versions: { toolkit: '0.1.0', template: '4', checkList: 1, tools: { docker: '2.40.0', node: '24.18.0', pnpm: '12.8.1', semgrep: null } },
    fingerprint: { files: 61, sha256: 'a'.repeat(64), unchangedDuringRun: true },
    list,
    checks: V4.map(([id]) => outcome(id, changes[id])),
    run: { startedAt: '2026-12-09T20:00:00.000Z', durationMs: 91_000, platform: 'linux' },
    ...more,
  };
}
const finding = (rule: string, file: string, line: number, message = 'm'): Finding => ({ rule, code: `code-${rule}`, file, line, message });

describe('the data form', () => {
  it('has the keys of schema v1 in order, with the toolkit, template and tool versions', () => {
    const report = buildReport(input());
    expect(Object.keys(report)).toEqual(['schema', 'command', 'ok', 'result', 'target', 'versions', 'fingerprint', 'summary', 'rules', 'checks', 'run']);
    expect(report).toMatchObject({ schema: 'joist-verify-report/1', command: 'verify', ok: true, result: 'passed', target: { kind: 'app', name: 'acme-portal', profile: 'web-business' } });
    expect(report.versions).toEqual({ toolkit: '0.1.0', template: '4', checkList: 1, tools: { docker: '2.40.0', node: '24.18.0', pnpm: '12.8.1', semgrep: null } });
    expect(report.fingerprint).toEqual({ algorithm: 'sha256-list', files: 61, sha256: 'a'.repeat(64), unchangedDuringRun: true });
    expect(Object.keys(report.checks[0]!)).toEqual(['id', 'title', 'rules', 'command', 'cwd', 'exitStatus', 'result', 'findings', 'notes']);
    expect(report.checks.map((c) => c.id)).toEqual(V4.map(([id]) => id));
    expect(Object.keys(report.run)).toEqual(['startedAt', 'durationMs', 'platform', 'checks']);
    expect(report.run.checks.lint).toEqual({ durationMs: 1200 });
  });

  it('builds the rules table of template version 4: one row per rule, two for rule 3, the others not built yet', () => {
    const { rules, summary } = buildReport(input());
    expect(rules).toEqual([
      { rule: '1', result: 'passed', checks: ['boundaries'] },
      { rule: '2', result: 'not-built', checks: [], spec: '011' },
      { rule: '3', part: 'type level', result: 'passed', checks: ['typecheck-api', 'app-loads'] },
      { rule: '3', part: 'graph half', result: 'not-built', checks: [], spec: '011' },
      { rule: '4', result: 'not-built', checks: [], spec: '005b' },
      { rule: '5', result: 'passed', checks: ['generated-current', 'lint', 'boundaries'] },
      { rule: '6', result: 'passed', checks: ['lint', 'boundaries'] },
      { rule: '7', result: 'passed', checks: ['boundaries'] },
      { rule: '8', result: 'passed', checks: ['lint'], note: 'known gaps are closed by spec 005b' },
      { rule: '9', result: 'passed', checks: ['duplication'] },
      { rule: '10', result: 'passed', checks: ['security'] },
      { rule: '11', result: 'not-built', checks: [], spec: '005b' },
      { rule: '12', result: 'not-built', checks: [], spec: '010' },
      { rule: 'locations', result: 'not-built', checks: [], spec: '005b' },
    ]);
    expect(summary).toEqual({ passed: 17, failed: 0, couldNotRun: 0, notBuilt: 6, findings: 0, notes: 0 });
  });

  it('a rule fails only through a failing finding for it, and could not run when one of its checks could not run', () => {
    const report = buildReport(
      input({
        boundaries: { result: 'failed', exitStatus: 1, findings: [finding('1', 'apps/api/src/tasks/server/x.ts', 3), finding('7', 'apps/api/src/tasks/server/y.ts', 9)] },
        lint: { result: 'failed', exitStatus: 1, findings: [finding('lint', 'apps/api/src/z.ts', 1)], notes: [finding('lint', 'apps/api/src/z.ts', 2)] },
        security: { result: 'could-not-run', exitStatus: null, reason: 'tool not found: Semgrep 1.180.0', outputTail: 'tail text' },
      }),
    );
    const result = Object.fromEntries(report.rules.filter((r) => r.result !== 'not-built').map((r) => [r.rule, r.result]));
    expect(result).toEqual({ '1': 'failed', '3': 'passed', '5': 'passed', '6': 'passed', '7': 'failed', '8': 'passed', '9': 'passed', '10': 'could-not-run' });
    expect(report).toMatchObject({ ok: false, result: 'failed' });
    expect(report.summary).toEqual({ passed: 14, failed: 2, couldNotRun: 1, notBuilt: 6, findings: 3, notes: 1 });
    const security = report.checks.find((c) => c.id === 'security')!;
    expect(Object.keys(security)).toEqual(['id', 'title', 'rules', 'command', 'cwd', 'exitStatus', 'result', 'reason', 'findings', 'notes']);
    expect(security).not.toHaveProperty('outputTail');
    expect(report.run.checks.security).toEqual({ durationMs: 1200, outputTail: 'tail text' });
  });

  it('is not a pass when the files changed during the run, even with every check passed', () => {
    const report = buildReport(input({}, { fingerprint: { files: 61, sha256: 'a'.repeat(64), unchangedDuringRun: false } }));
    expect(report).toMatchObject({ ok: false, result: 'failed' });
    expect(report.summary.failed).toBe(0);
    expect(renderMarkdown(report)).toContain('The files changed during the run');
  });

  it('is identical outside `run` for two runs with the same results, and holds no date or absolute path there', () => {
    const first = buildReport(input());
    const second = buildReport(input({ lint: { durationMs: 9000 } }, { run: { startedAt: '2027-01-02T03:04:05.000Z', durationMs: 5, platform: 'win32' } }));
    const withoutRun = (r: object) => JSON.stringify({ ...r, run: undefined });
    expect(withoutRun(second)).toBe(withoutRun(first));
    expect(JSON.stringify(second.run)).not.toBe(JSON.stringify(first.run));
    expect(withoutRun(first)).not.toMatch(/2026-12-09|durationMs|linux|[A-Za-z]:\\\\|\/home\/|\/tmp\//);
  });
});

describe('the readable form', () => {
  const failing = () =>
    buildReport(
      input({
        boundaries: { result: 'failed', exitStatus: 1, findings: [finding('1', 'apps/api/src/tasks/server/x.ts', 3, 'tasks must import system through its public entry | not its module file')] },
        security: { result: 'could-not-run', exitStatus: null, reason: 'tool not found: Semgrep 1.180.0', outputTail: 'semgrep: command not found' },
        lint: { notes: [finding('lint', 'apps/web/src/a.ts', 2, 'a warning')] },
      }),
    );

  it('holds the result, the fingerprint, the rules table, the checks table, the findings and the notes above "Run details"', () => {
    const md = renderMarkdown(failing());
    const [above, below] = md.split('\n## Run details\n') as [string, string];
    expect(above).toContain('# Verify report: acme-portal');
    expect(above).toContain('**Result: failed**');
    expect(above).toContain('a'.repeat(64));
    expect(above).toContain('| 3 (type level) | passed | typecheck-api, app-loads |');
    expect(above).toContain('| 3 (graph half) | not built yet | spec 011 |');
    expect(above).toContain('| 8 | passed | lint (known gaps are closed by spec 005b) |');
    expect(above).toContain('| 10 | could not run | security |');
    expect(above).toContain('Not built yet outside the twelve rules: locations (spec 005b)');
    expect(above).toContain('| 8 | boundaries | `tool boundaries` | 1 | failed |');
    expect(above).toContain('| 10 | security | `tool security` | – | could not run: tool not found: Semgrep 1.180.0 |');
    expect(above).toContain('| rule 1 | apps/api/src/tasks/server/x.ts:3 | tasks must import system through its public entry \\| not its module file |');
    expect(above).toContain('| lint | apps/web/src/a.ts:2 | a warning |');
    expect(above).not.toMatch(/2026-12-09|linux|semgrep: command not found/);
    expect(below).toContain('2026-12-09T20:00:00.000Z');
    expect(below).toContain('semgrep: command not found');
  });

  it('is identical above "Run details" for two runs with the same results', () => {
    const again = buildReport(input({}, { run: { startedAt: '2027-01-02T03:04:05.000Z', durationMs: 5, platform: 'win32' } }));
    const above = (md: string) => md.split('\n## Run details\n')[0];
    expect(above(renderMarkdown(again))).toBe(above(renderMarkdown(buildReport(input()))));
    expect(renderMarkdown(again)).not.toBe(renderMarkdown(buildReport(input())));
  });
});

describe('the report files', () => {
  it('are written whole under .joist/, through a temporary name, replacing an old report', () => {
    const root = path.join(scratch, 'app-write');
    mkdirSync(path.join(root, '.joist'), { recursive: true });
    writeFileSync(path.join(root, REPORT_JSON), 'old');
    const report = buildReport(input());
    writeReport(root, report);
    expect(JSON.parse(readFileSync(path.join(root, REPORT_JSON), 'utf8'))).toEqual(JSON.parse(JSON.stringify(report)));
    expect(readFileSync(path.join(root, REPORT_JSON), 'utf8').endsWith('\n')).toBe(true);
    expect(readFileSync(path.join(root, REPORT_MD), 'utf8')).toBe(renderMarkdown(report));
    expect(readdirSync(path.join(root, '.joist')).sort()).toEqual(['verify-report.json', 'verify-report.md']);
  });

  it('removeReport removes both files and is quiet when there is none', () => {
    const root = path.join(scratch, 'app-remove');
    mkdirSync(path.join(root, '.joist'), { recursive: true });
    writeFileSync(path.join(root, REPORT_JSON), 'old');
    writeFileSync(path.join(root, REPORT_MD), 'old');
    removeReport(root);
    expect(existsSync(path.join(root, REPORT_JSON))).toBe(false);
    expect(existsSync(path.join(root, REPORT_MD))).toBe(false);
    removeReport(root);
    removeReport(path.join(scratch, 'no-such-folder'));
  });
});
