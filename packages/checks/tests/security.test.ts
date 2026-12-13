// T037: the `security` check program (rule 10), on output recorded from Semgrep 1.180.0 in a
// generated app with the template's rule file (fixtures/security/: a clean app, and the same app
// with a high-severity pattern in source and in a test), and on a stand-in for the tool, so a
// missing tool, a wrong version and a scan error can be tested where Semgrep is not installed.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { check, findingsFromReport } from '../lib/security.mjs';
import { fixtureReader, scratchApps } from './scratch.ts';

const fixture = fixtureReader('security');
const recorded = (name: string) => JSON.parse(fixture(name)) as Parameters<typeof findingsFromReport>[0];
const newApp = scratchApps('security');

describe('reading what Semgrep reported', () => {
  it('fails on the highest severity, as rule 10 at the file and line of the match', () => {
    const { findings, error } = findingsFromReport(recorded('semgrep.json'));
    expect(error).toBeUndefined();
    const failing = findings.filter((f) => f.failing !== false);
    expect(failing.map((f) => `${f.rule} | ${f.code} | ${f.file}:${f.line}:${f.column}`)).toEqual([
      '10 | javascript.node-crypto.security.gcm-no-tag-length.gcm-no-tag-length [ERROR] | apps/api/src/system/server/token-box.ts:4:20',
      '10 | javascript.node-crypto.security.gcm-no-tag-length.gcm-no-tag-length [ERROR] | apps/api/test/token-box.test.ts:4:20',
    ]);
    expect(failing[0]?.message).toMatch(/^The call to 'createDecipheriv' with the Galois Counter Mode/);
  });

  it('lists lower severities without failing', () => {
    for (const name of ['semgrep.json', 'semgrep-clean.json']) {
      const notes = findingsFromReport(recorded(name)).findings.filter((f) => f.failing === false);
      expect(notes.map((f) => `${f.rule} | ${f.code} | ${f.file}:${f.line}`)).toEqual(['10 | package_managers.pnpm.pnpm-missing-minimum-release-age.pnpm-minimum-release-age [MEDIUM] | pnpm-workspace.yaml:1']);
    }
    expect(findingsFromReport(recorded('semgrep-clean.json')).findings.filter((f) => f.failing !== false)).toEqual([]);
  });

  it('is an error when the scan reported an error, or the report has another shape', () => {
    const report = recorded('semgrep-clean.json');
    report.errors = [{ level: 'error', type: 'Rule parse error', message: 'Invalid rule\nmore' }];
    expect(findingsFromReport(report)).toEqual({ findings: [], error: 'the security scan reported an error: Rule parse error: Invalid rule' });
    // A file that could only be read in part is a warning of the scanner, not a failed scan.
    report.errors = [{ level: 'warn', type: 'PartialParsing', message: 'partial' }];
    expect(findingsFromReport(report).error).toBeUndefined();
    expect(findingsFromReport({} as never).error).toMatch(/could not be read/);
  });
});

describe('running the tool', () => {
  // A stand-in for the semgrep command: `--version` prints the planned version; `scan` records its
  // arguments, writes the planned report to the --json-output file and exits as planned.
  const STAND_IN = `
import { readFileSync, writeFileSync } from 'node:fs';
const plan = JSON.parse(readFileSync('plan.json', 'utf8'));
const args = process.argv.slice(2);
if (args[0] === '--version') { if (plan.version === undefined) process.exit(1); console.log(plan.version); process.exit(0); }
writeFileSync('args.json', JSON.stringify(args));
const out = args.find((a) => a.startsWith('--json-output='));
if (plan.report !== undefined && out !== undefined) writeFileSync(out.slice('--json-output='.length), plan.report);
if (plan.print) console.error(plan.print);
process.exit(plan.exit ?? 0);
`;
  function app(plan: { version?: string; report?: string; exit?: number; print?: string }, options: { rules?: boolean; requires?: string | null; oldReport?: boolean } = {}): string {
    const files: Record<string, string> = { 'plan.json': JSON.stringify(plan), 'fake-semgrep.mjs': STAND_IN };
    if (options.rules !== false) files['config/semgrep-rules.yml'] = 'rules: []\n';
    if (options.requires !== null) {
      files['joist.checks.json'] = JSON.stringify({ tools: { semgrep: { title: 'Semgrep 1.180.0', version: ['semgrep', '--version'], requires: options.requires ?? '1.180.0', install: 'run: pipx install semgrep==1.180.0' } } });
    }
    if (options.oldReport) files['.joist/semgrep/semgrep.json'] = fixture('semgrep-clean.json');
    return newApp(files);
  }
  const run = (root: string) => check({ root, args: [], tool: ['node', 'fake-semgrep.mjs'] });

  it('scans the app offline with the app\'s rule file, with ignore comments switched off, and reads the report', async () => {
    const root = app({ version: '1.180.0', report: fixture('semgrep.json') });
    const { findings, error } = await run(root);
    expect(error).toBeUndefined();
    expect(findings.filter((f) => f.failing !== false)).toHaveLength(2);
    const args = JSON.parse(readFileSync(path.join(root, 'args.json'), 'utf8')) as string[];
    expect(args.slice(0, 3)).toEqual(['scan', '--config', 'config/semgrep-rules.yml']);
    for (const flag of ['--metrics=off', '--disable-version-check', '--no-git-ignore', ['--disable-no', 'sem'].join('')]) expect(args).toContain(flag);
    expect(args.at(-1)).toBe('.');
    expect(existsSync(path.join(root, '.joist/semgrep/semgrep.json'))).toBe(false);
  });

  it('is an error when the tool is missing, with the version and the install hint of the check list', async () => {
    const result = await check({ root: app({}), args: [], tool: ['no-such-command-for-joist-tests'] });
    expect(result).toEqual({ findings: [], error: 'Semgrep 1.180.0 is required (not found); run: pipx install semgrep==1.180.0' });
    expect((await run(app({}))).error).toBe('Semgrep 1.180.0 is required (not found); run: pipx install semgrep==1.180.0');
  });

  it('is an error when the tool is at another version than the check list pins', async () => {
    expect((await run(app({ version: '1.2.0', report: fixture('semgrep-clean.json') }))).error).toBe('Semgrep 1.180.0 is required (found 1.2.0); run: pipx install semgrep==1.180.0');
    // Without a check list there is no pin: the scan runs with the version that is there.
    expect((await run(app({ version: '1.2.0', report: fixture('semgrep-clean.json') }, { requires: null }))).error).toBeUndefined();
  });

  it('is an error when the scan fails, writes no report, or the rule file is missing; an old report is never read', async () => {
    expect((await run(app({ version: '1.180.0', exit: 7, print: 'Invalid rule file' }))).error).toBe('the security scan failed (exit 7): Invalid rule file');
    const stale = app({ version: '1.180.0' }, { oldReport: true });
    expect((await run(stale)).error).toMatch(/wrote no report/);
    expect((await run(app({ version: '1.180.0', report: fixture('semgrep-clean.json') }, { rules: false }))).error).toMatch(/config\/semgrep-rules\.yml is missing: download the security scan's rule set with `pnpm security:rules`/);
  });
});
