// T007: the check list contract (specs/005-architecture-checks-verify/contracts/check-list.md and
// cli-verify.md). `joist verify` reads joist.checks.json at the app root and refuses a
// folder that is not a target, an app from template version 1 to 3, and an invalid list.
import { describe, expect, it } from 'vitest';
import { scratchApps } from '../../checks/tests/scratch.ts';
import { type CheckList, readCheckList } from '../src/check-list.ts';
import { CliError } from '../src/new.ts';
import { NOT_BUILT_V4 } from './verify-stub.ts';

const newFolder = scratchApps('check-list');

/** A valid list: rules 1 to 12 are each covered by a check or by a "not built yet" entry. */
function validList(): CheckList {
  return {
    schema: 1,
    kind: 'app',
    profile: 'web-business',
    templateVersion: '4',
    tools: { node: { version: ['node', '--version'], requires: '>=24' }, docker: { version: ['docker', '--version'] } },
    checks: [
      { id: 'install', title: 'Install', rules: [], command: ['pnpm', 'install', '--frozen-lockfile'], tools: ['node'], report: { format: 'exit', file: 'package.json', message: 'The install failed' } },
      { id: 'typecheck-api', title: 'Typecheck the API', rules: ['3'], command: ['pnpm', 'exec', 'tsc'], cwd: 'apps/api', needs: ['install'], report: { format: 'tsc', defaultRule: 'typecheck' } },
      { id: 'lint', title: 'Lint', rules: ['5', '6', '8'], command: ['pnpm', 'exec', 'eslint', '.'], needs: ['install'], report: { format: 'eslint', defaultRule: 'lint' } },
      { id: 'boundaries', title: 'Boundaries', rules: ['1', '7'], command: ['pnpm', 'exec', 'joist-check', 'boundaries'], report: { format: 'findings' } },
      { id: 'scans', title: 'Scans', rules: ['9', '10'], command: ['pnpm', 'exec', 'joist-check', 'duplication'], report: { format: 'findings' } },
      { id: 'down', title: 'Stop', rules: [], command: ['docker', 'compose', 'down'], tools: ['docker'], always: true },
    ],
    notBuilt: NOT_BUILT_V4.map((x) => ({ ...x })),
  };
}

/** A folder that looks like a generated app, with the given check list (or none). */
function app(list: unknown, files: Record<string, string> = {}): string {
  const listFile: Record<string, string> = list === undefined ? {} : { 'joist.checks.json': typeof list === 'string' ? list : JSON.stringify(list) };
  return newFolder({ 'package.json': JSON.stringify({ name: 'acme-portal', scripts: { 'ci:local': 'bash scripts/ci.sh' } }), ...listFile, ...files });
}

function refusal(root: string): { code: string; exit: number; message: string } {
  try {
    readCheckList(root);
  } catch (err) {
    if (err instanceof CliError) return { code: err.code, exit: err.exitCode, message: err.message };
    throw err;
  }
  throw new Error('readCheckList did not refuse');
}

describe('reading the check list', () => {
  it('loads a valid list and names the target from package.json', () => {
    const { list, name } = readCheckList(app(validList()));
    expect(name).toBe('acme-portal');
    expect(list.checks.map((c) => c.id)).toEqual(['install', 'typecheck-api', 'lint', 'boundaries', 'scans', 'down']);
    expect(list.templateVersion).toBe('4');
  });

  it('accepts a rule that is marked not built yet by this spec while its check is not added', () => {
    const list = validList();
    list.checks = list.checks.filter((c) => c.id !== 'scans');
    list.notBuilt.push({ rule: '9', spec: '005' }, { rule: '10', spec: '005' });
    expect(readCheckList(app(list)).list.notBuilt).toHaveLength(8);
  });
});

describe('an invalid list is a target error (exit status 4, INVALID_CHECK_LIST)', () => {
  const cases: [string, (list: CheckList) => unknown, RegExp][] = [
    ['an unknown schema', (l) => ({ ...l, schema: 2 }), /schema/],
    ['a repeated id', (l) => ({ ...l, checks: [...l.checks, { ...l.checks[2]! }] }), /lint/],
    ['a need that points forward', (l) => ({ ...l, checks: l.checks.map((c) => (c.id === 'install' ? { ...c, needs: ['lint'] } : c)) }), /install.*lint/],
    ['a need that does not exist', (l) => ({ ...l, checks: l.checks.map((c) => (c.id === 'lint' ? { ...c, needs: ['nope'] } : c)) }), /nope/],
    ['a tool that is not defined', (l) => ({ ...l, checks: l.checks.map((c) => (c.id === 'lint' ? { ...c, tools: ['semgrep'] } : c)) }), /semgrep/],
    ['a rule with neither a check nor a "not built yet" entry', (l) => ({ ...l, notBuilt: l.notBuilt.filter((x) => x.rule !== '11') }), /rule 11/],
    ['a rule that no longer has its check', (l) => ({ ...l, checks: l.checks.filter((c) => c.id !== 'boundaries') }), /rule 1\b/],
    ['an unknown report format', (l) => ({ ...l, checks: l.checks.map((c) => (c.id === 'lint' ? { ...c, report: { format: 'xml' } } : c)) }), /xml/],
    ['an entry without a command', (l) => ({ ...l, checks: l.checks.map((c) => (c.id === 'lint' ? { ...c, command: [] } : c)) }), /lint/],
    ['a list that is not an object with checks', () => ({ schema: 1, kind: 'app' }), /checks/],
    // Review of 2026-12-10: fields that used to reach the runner unchecked.
    ['an id that is not a plain name (it names a report file)', (l) => ({ ...l, checks: l.checks.map((c) => (c.id === 'down' ? { ...c, id: '../down' } : c)) }), /may hold only/],
    ['a folder outside the app', (l) => ({ ...l, checks: l.checks.map((c) => (c.id === 'lint' ? { ...c, cwd: '../elsewhere' } : c)) }), /"cwd"/],
    ['an absolute folder', (l) => ({ ...l, checks: l.checks.map((c) => (c.id === 'lint' ? { ...c, cwd: '/tmp' } : c)) }), /"cwd"/],
    ['a folder that is not text', (l) => ({ ...l, checks: l.checks.map((c) => (c.id === 'lint' ? { ...c, cwd: 3 } : c)) }), /"cwd"/],
    ['an env value that is not text', (l) => ({ ...l, checks: l.checks.map((c) => (c.id === 'lint' ? { ...c, env: { PORT: 3100 } } : c)) }), /"env"/],
    ['a timeout that is not a positive number', (l) => ({ ...l, checks: l.checks.map((c) => (c.id === 'lint' ? { ...c, timeoutSeconds: '60' } : c)) }), /timeoutSeconds/],
    ['report arguments that are not a list of text', (l) => ({ ...l, checks: l.checks.map((c) => (c.id === 'lint' ? { ...c, report: { format: 'eslint', args: '--format json' } } : c)) }), /"args"/],
    ['a rule map message that is not a regular expression', (l) => ({ ...l, checks: l.checks.map((c) => (c.id === 'lint' ? { ...c, report: { format: 'eslint', ruleMap: [{ message: '(', rule: '5' }] } } : c)) }), /regular expression/],
  ];
  it.each(cases)('%s', (_name, change, message) => {
    const r = refusal(app(change(validList())));
    expect(r.code).toBe('INVALID_CHECK_LIST');
    expect(r.exit).toBe(4);
    expect(r.message).toMatch(message);
  });

  it('text that is not JSON', () => {
    const r = refusal(app('{ not json'));
    expect(r.code).toBe('INVALID_CHECK_LIST');
    expect(r.exit).toBe(4);
  });
});

describe('finding the target (contracts/cli-verify.md, "Refusing older apps")', () => {
  it('a folder without a check list is NOT_A_TARGET', () => {
    const r = refusal(newFolder());
    expect(r.code).toBe('NOT_A_TARGET');
    expect(r.exit).toBe(4);
    expect(r.message).toContain('joist.checks.json');
  });

  it('an app from template version 1 to 3 (no list, but the files every version guarantees) is TEMPLATE_TOO_OLD', () => {
    const r = refusal(app(undefined, { 'scripts/ci.sh': '#!/usr/bin/env bash\n', 'vendor/design-system/x.tgz': '' }));
    expect(r.code).toBe('TEMPLATE_TOO_OLD');
    expect(r.exit).toBe(4);
    expect(r.message).toMatch(/template version 4 or newer/);
    expect(r.message).toMatch(/not upgraded/);
  });

  it('a folder with a ci script but no vendored design system is NOT_A_TARGET', () => {
    expect(refusal(app(undefined, { 'scripts/ci.sh': '' })).code).toBe('NOT_A_TARGET');
  });

  it('a list that names a template version below 4 is TEMPLATE_TOO_OLD', () => {
    const r = refusal(app({ ...validList(), templateVersion: '3' }));
    expect(r.code).toBe('TEMPLATE_TOO_OLD');
    expect(r.exit).toBe(4);
  });
});
