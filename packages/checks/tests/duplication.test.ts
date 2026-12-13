// T036: the `duplication` check program (rule 9), on reports recorded from jscpd 5.4.3 in a
// generated app (fixtures/duplication/: a clean app, and the same app with a copied block), and on
// a stand-in for the tool, so a tool error and a stale report can be tested without the tool.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { check, evaluate } from '../lib/duplication.mjs';
import { fixtureReader, scratchApps } from './scratch.ts';

const fixture = fixtureReader('duplication');
const newApp = scratchApps('duplication');

describe('reading what jscpd reported', () => {
  it('gives no finding for a clean report with exit status 0', () => {
    expect(evaluate({ status: 0, reportText: fixture('jscpd-clean.json'), output: '' })).toEqual({ findings: [] });
  });

  it('gives one rule 9 finding per clone, at its first place, naming both places with forward slashes', () => {
    const { findings, error } = evaluate({ status: 3, reportText: fixture('jscpd-clones.json'), output: '' });
    expect(error).toBeUndefined();
    expect(findings.map((f) => `${f.rule} | ${f.code} | ${f.file}:${f.line}`)).toEqual(['9 | duplicate | apps/api/src/tasks/server/copy-a.ts:1', '9 | duplicate | apps/api/src/tasks/server/copy-a.ts:2']);
    expect(findings[0]?.message).toBe('Rule 9: 12 duplicated lines (189 tokens) in apps/api/src/tasks/server/copy-a.ts:1-12 and apps/web/src/copy-b.ts:2-13. Reuse by import, not by copy.');
    expect(findings[1]?.message).toContain('apps/api/src/tasks/server/copy-a.ts:2-9 and apps/api/src/tasks/server/copy-a.ts:3-10');
  });

  it('still reports the clones when the tool exits 0 with clones in its report', () => {
    expect(evaluate({ status: 0, reportText: fixture('jscpd-clones.json'), output: '' }).findings).toHaveLength(2);
  });

  it('is an error for anything but "clean" or "clones"', () => {
    expect(evaluate({ status: 1, reportText: undefined, output: 'Using config\nError: path does not exist: nowhere\n' }).error).toBe('jscpd failed (exit 1): Error: path does not exist: nowhere');
    expect(evaluate({ status: null, reportText: undefined, output: '' }).error).toMatch(/jscpd failed \(exit none\)/);
    expect(evaluate({ status: 3, reportText: fixture('jscpd-clean.json'), output: '' }).error).toBe('jscpd exited 3 (clones found), but its report lists no clone');
    expect(evaluate({ status: 0, reportText: undefined, output: '' }).error).toMatch(/wrote no report/);
    expect(evaluate({ status: 0, reportText: '{ "duplicates": 3 }', output: '' }).error).toMatch(/could not be read/);
    expect(evaluate({ status: 0, reportText: 'not json', output: '' }).error).toMatch(/could not be read/);
  });
});

describe('running the tool', () => {
  // A stand-in for the jscpd package: it records its arguments and does what the test asks.
  const STAND_IN = `
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const plan = JSON.parse(readFileSync('plan.json', 'utf8'));
writeFileSync('args.json', JSON.stringify(process.argv.slice(2)));
if (plan.report !== undefined) { mkdirSync('.joist/jscpd', { recursive: true }); writeFileSync('.joist/jscpd/jscpd-report.json', plan.report); }
if (plan.print) console.log(plan.print);
process.exit(plan.exit);
`;
  function app(plan: { exit: number; report?: string; print?: string }, options: { config?: boolean; installed?: boolean; oldReport?: string } = {}): string {
    const files: Record<string, string> = { 'plan.json': JSON.stringify(plan) };
    if (options.config !== false) files['.jscpd.json'] = JSON.stringify({ minTokens: 50, minLines: 5, output: '.joist/jscpd' });
    if (options.installed !== false) {
      files['node_modules/jscpd/package.json'] = JSON.stringify({ name: 'jscpd', version: '5.4.3', type: 'module', bin: { jscpd: './run.mjs' } });
      files['node_modules/jscpd/run.mjs'] = STAND_IN;
    }
    if (options.oldReport !== undefined) files['.joist/jscpd/jscpd-report.json'] = options.oldReport;
    return newApp(files);
  }
  const run = (root: string) => check({ root, args: [] });

  it('runs jscpd on the app with the app\'s config and its exit status for clones, and reads the report it wrote', async () => {
    const clean = app({ exit: 0, report: fixture('jscpd-clean.json') });
    expect(await run(clean)).toEqual({ findings: [] });
    expect(JSON.parse(readFileSync(path.join(clean, 'args.json'), 'utf8'))).toEqual(['--config', '.jscpd.json', '--exit-code', '3', '.']);
    const clones = app({ exit: 3, report: fixture('jscpd-clones.json') });
    expect((await run(clones)).findings).toHaveLength(2);
  });

  it('never reads a report left by an earlier run: it is removed first, and a run that writes none is an error', async () => {
    const root = app({ exit: 0 }, { oldReport: fixture('jscpd-clean.json') });
    const result = await run(root);
    expect(result.findings).toEqual([]);
    expect(result.error).toMatch(/wrote no report/);
    expect(existsSync(path.join(root, '.joist/jscpd/jscpd-report.json'))).toBe(false);
  });

  it('is an error when the tool fails, is not installed, or the config is missing', async () => {
    expect((await run(app({ exit: 1, print: 'config file .jscpd.json line 2: EOF while parsing' }))).error).toBe('jscpd failed (exit 1): config file .jscpd.json line 2: EOF while parsing');
    expect((await run(app({ exit: 0 }, { installed: false }))).error).toMatch(/jscpd is not installed/);
    expect((await run(app({ exit: 0 }, { config: false }))).error).toMatch(/\.jscpd\.json is missing/);
  });
});
