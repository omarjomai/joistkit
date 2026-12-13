// T015: the six output adapters of `joist verify`, on recorded tool output
// (specs/005-architecture-checks-verify/contracts/check-list.md, evidence-report.md). The files in
// fixtures/tool-output/ were recorded from a generated app (TypeScript 6.0.3, ESLint 10.16.0,
// Vitest 5.0.3 on Windows; Playwright 1.63.0 on Linux) with planted problems; only the app's
// path was replaced by a neutral one, so the same fixtures are read on every operating system.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { writeFindingsFile } from '../../checks/lib/findings-file.mjs';
import type { CheckDef } from '../src/check-list.ts';
import { type Finding, type Parsed, oneLine, readFindings, relativeFile } from '../src/findings.ts';

const fixture = (name: string) => fileURLToPath(new URL(`./fixtures/tool-output/${name}`, import.meta.url));
const WIN_ROOT = 'C:\\work\\acme-portal';
const LINUX_ROOT = '/work/acme-portal';
const scratch = mkdtempSync(path.join(tmpdir(), 'joist-findings-adapters-'));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

function check(partial: Partial<CheckDef> & Pick<CheckDef, 'id' | 'report'>): CheckDef {
  return { title: `title of ${partial.id}`, rules: [], command: ['tool'], ...partial };
}
function parsed(result: ReturnType<typeof readFindings>): Parsed {
  if ('unreadable' in result) throw new Error(`unreadable: ${result.unreadable}`);
  return result;
}
const brief = (f: Finding) => `${f.rule} | ${f.code} | ${f.file}:${f.line}:${f.column ?? '-'}`;
/** SC-005: every finding carries a rule or label, a file and a line. */
function complete(list: Finding[]): void {
  for (const f of list) {
    expect(f.rule).not.toBe('');
    expect(f.file).not.toBe('');
    expect(f.file).not.toMatch(/\\|^[A-Za-z]:|^\//);
    expect(f.line).toBeGreaterThanOrEqual(1);
    expect(f.message).not.toMatch(/\n/);
    expect(f.message.length).toBeLessThanOrEqual(300);
    expect(f.message).not.toContain('work/acme-portal');
    expect(f.message).not.toContain('work\\acme-portal');
  }
}

describe('tsc', () => {
  const def = check({
    id: 'typecheck-api',
    rules: ['3'],
    cwd: 'apps/api',
    report: { format: 'tsc', defaultRule: 'typecheck', ruleMap: [{ message: "Property 'policy' is missing", rule: '3' }] },
  });
  const read = (output: string) => parsed(readFindings({ def, root: WIN_ROOT, output, exitStatus: 2, reportFile: '' }));

  it('reads each error with its file under the app root, line and column', () => {
    const { findings, notes } = read(readFileSync(fixture('tsc-api.txt'), 'utf8'));
    expect(findings.map(brief)).toEqual(['typecheck | TS2322 | apps/api/src/bad-type.ts:1:14', '3 | TS2345 | apps/api/src/system/server/operations/no-policy.ts:4:41']);
    expect(findings[0]?.message).toBe("Type 'string' is not assignable to type 'number'.");
    expect(notes).toEqual([]);
    complete(findings);
  });

  it('maps an operation without a policy to rule 3 from the continuation line, and shows that line', () => {
    const { findings } = read(readFileSync(fixture('tsc-api.txt'), 'utf8'));
    expect(findings[1]?.rule).toBe('3');
    expect(findings[1]?.message.startsWith("Property 'policy' is missing in type")).toBe(true);
  });

  it('does not call another error rule 3 because its type text mentions a policy', () => {
    const other = [
      "src/a.ts(3,7): error TS2345: Argument of type '{ name: string; policy: Policy; }' is not assignable to parameter of type 'OperationOptions'.",
      "  Property 'handler' is missing in type '{ name: string; policy: Policy; }' but required in type 'OperationOptions'.",
      'src/b.ts(9,1): error TS2304: Cannot find name \'policy\'.',
    ].join('\n');
    expect(read(other).findings.map((f) => f.rule)).toEqual(['typecheck', 'typecheck']);
  });

  it('gives no finding for clean output, and reads colored output with Windows line ends', () => {
    expect(read('').findings).toEqual([]);
    const colored = "\u001b[96msrc/a.ts\u001b[0m(2,5): error TS2322: Type 'string' is not assignable to type 'number'.\r\n";
    expect(read(colored).findings.map(brief)).toEqual(['typecheck | TS2322 | apps/api/src/a.ts:2:5']);
  });
});

describe('eslint (json-with-metadata)', () => {
  const def = check({ id: 'lint', rules: ['8'], report: { format: 'eslint', defaultRule: 'lint', ruleMap: [{ code: 'ds/', rule: '8' }] } });
  const read = (reportFile: string) => readFindings({ def, root: WIN_ROOT, output: '', exitStatus: 1, reportFile });

  it('labels design-system findings rule 8 by the id in their message, and other errors "lint"', () => {
    const { findings } = parsed(read(fixture('eslint.json')));
    expect(findings.map(brief)).toEqual([
      'lint | @typescript-eslint/no-unused-vars | apps/api/src/unused.ts:1:7',
      '8 | ds/no-arbitrary-value | apps/web/src/bad-style.tsx:1:41',
      '8 | ds/no-hex-color | apps/web/src/bad-style.tsx:1:41',
      '8 | ds/no-physical-direction | apps/web/src/bad-style.tsx:1:41',
    ]);
    complete(findings);
  });

  it('takes the rule number of an architecture rule from the rule metadata, lists warnings as notes, and reads a parse error', () => {
    const file = path.join(scratch, 'eslint-arch.json');
    writeFileSync(
      file,
      JSON.stringify({
        results: [
          {
            filePath: `${WIN_ROOT}\\apps\\web\\src\\notes\\web\\pages\\list.tsx`,
            messages: [
              { ruleId: 'arch/no-direct-request', severity: 2, line: 7, column: 3, message: 'Call the server through the generated client.' },
              { ruleId: 'arch/page-content', severity: 2, line: 2, column: 1, message: 'A page file holds page definitions only.' },
              { ruleId: 'no-console', severity: 1, line: 9, column: 1, message: 'Unexpected console statement.' },
              { ruleId: null, fatal: true, severity: 2, line: 4, column: 9, message: 'Parsing error: Unexpected token' },
              { ruleId: null, severity: 1, line: 1, column: 1, message: "'// eslint-disable-next-line no-console' has no effect because you have 'noInlineConfig' setting in your config." },
            ],
          },
        ],
        metadata: { rulesMeta: { 'arch/no-direct-request': { docs: { joistRule: '5' } }, 'arch/page-content': { docs: { joistRule: '6' } }, 'no-console': {} } },
      }),
    );
    const { findings, notes } = parsed(read(file));
    expect(findings.map(brief)).toEqual([
      '6 | arch/page-content | apps/web/src/notes/web/pages/list.tsx:2:1',
      'lint | eslint/fatal | apps/web/src/notes/web/pages/list.tsx:4:9',
      '5 | arch/no-direct-request | apps/web/src/notes/web/pages/list.tsx:7:3',
    ]);
    // A warning, and ESLint's notice about an inline comment that has no effect, are listed only.
    expect(notes.map(brief)).toEqual(['lint | eslint/notice | apps/web/src/notes/web/pages/list.tsx:1:1', 'lint | no-console | apps/web/src/notes/web/pages/list.tsx:9:1']);
  });

  it('gives no finding for a clean report, and is unreadable when the report is missing or broken', () => {
    expect(parsed(read(fixture('eslint-clean.json')))).toEqual({ findings: [], notes: [] });
    expect(read(path.join(scratch, 'missing.json'))).toHaveProperty('unreadable');
    const broken = path.join(scratch, 'broken.json');
    writeFileSync(broken, '{ "results": 3 }');
    expect(read(broken)).toHaveProperty('unreadable');
  });
});

describe('vitest (json reporter)', () => {
  const def = check({ id: 'unit-tests', report: { format: 'vitest', defaultRule: 'tests' } });
  const read = (reportFile: string) => parsed(readFindings({ def, root: WIN_ROOT, output: '', exitStatus: 1, reportFile }));

  it('reads a failed test at its line in the test file, and a file that failed to load at line 1', () => {
    const { findings } = read(fixture('vitest.json'));
    expect(findings.map((f) => `${f.rule} | ${f.code} | ${f.file}`)).toEqual(['tests | suite-failed | apps/api/test/broken.test.ts', 'tests | test-failed | apps/api/test/health.test.ts']);
    expect(findings[0]?.line).toBe(1);
    expect(findings[0]?.message).toContain("Cannot find module '../src/does-not-exist.js'");
    expect(findings[1]?.line).toBeGreaterThan(1);
    expect(findings[1]?.message).toBe('system.health 200 ok when the database answers: AssertionError: expected 200 to be 201 // Object.is equality');
    complete(findings);
  });

  it('gives no finding for a clean report', () => {
    expect(read(fixture('vitest-clean.json'))).toEqual({ findings: [], notes: [] });
  });
});

describe('playwright (json reporter)', () => {
  const def = check({ id: 'e2e', report: { format: 'playwright', defaultRule: 'e2e' } });
  const read = (reportFile: string) => parsed(readFindings({ def, root: LINUX_ROOT, output: '', exitStatus: 1, reportFile }));

  it('reads each failed test at the line of its failing step', () => {
    const { findings } = read(fixture('playwright.json'));
    expect(findings.map((f) => `${f.rule} | ${f.code} | ${f.file}`)).toEqual(['e2e | test-failed | e2e/start-page.spec.ts', 'e2e | test-failed | e2e/start-page.spec.ts']);
    expect(findings.map((f) => f.message.split(':')[0])).toEqual(['the start page reports the API as healthy', 'switching to Arabic turns the page right to left']);
    expect(findings[0]?.line).toBeGreaterThanOrEqual(3);
    complete(findings);
  });

  it('gives no finding for a clean report', () => {
    expect(read(fixture('playwright-clean.json'))).toEqual({ findings: [], notes: [] });
  });
});

describe('the common findings file of the joist-check programs', () => {
  const def = check({ id: 'security', rules: ['10'], report: { format: 'findings' } });
  const read = (reportFile: string) => readFindings({ def, root: LINUX_ROOT, output: '', exitStatus: 1, reportFile });

  it('reads failing findings and notes as the check program wrote them', () => {
    const file = path.join(scratch, 'security.json');
    writeFindingsFile(file, {
      findings: [
        { rule: '10', code: 'detect-eval [ERROR]', file: 'apps/api/src/a.ts', line: 3, column: 5, message: `Found eval in ${LINUX_ROOT}/apps/api/src/a.ts` },
        { rule: '10', code: 'pnpm-age [WARNING]', file: 'pnpm-workspace.yaml', line: 9, message: 'listed only', failing: false },
      ],
    });
    const { findings, notes } = parsed(read(file));
    expect(findings).toEqual([{ rule: '10', code: 'detect-eval [ERROR]', file: 'apps/api/src/a.ts', line: 3, column: 5, message: 'Found eval in ./apps/api/src/a.ts' }]);
    expect(notes.map(brief)).toEqual(['10 | pnpm-age [WARNING] | pnpm-workspace.yaml:9:-']);
    complete([...findings, ...notes]);
  });

  it('is unreadable, with the program\'s reason, when the program could not run', () => {
    const file = path.join(scratch, 'security-error.json');
    writeFindingsFile(file, { findings: [], error: 'Semgrep 1.180.0 is required, found 1.2.0' });
    expect(read(file)).toEqual({ unreadable: 'Semgrep 1.180.0 is required, found 1.2.0' });
    expect(read(path.join(scratch, 'not-written.json'))).toHaveProperty('unreadable');
  });
});

describe('exit', () => {
  const def = check({ id: 'generated-current', rules: ['5'], report: { format: 'exit', defaultRule: '5', file: 'apps/web/src/generated/api.ts', message: 'A generated file is not current; run pnpm gen:api' } });

  it('gives one finding at the fixed file of the entry, line 1, when the command failed', () => {
    const { findings } = parsed(readFindings({ def, root: LINUX_ROOT, output: 'anything', exitStatus: 1, reportFile: '' }));
    expect(findings).toEqual([{ rule: '5', code: 'exit-1', file: 'apps/web/src/generated/api.ts', line: 1, message: 'A generated file is not current; run pnpm gen:api' }]);
    complete(findings);
  });

  it('gives no finding when the command passed, or when the entry names no file', () => {
    expect(parsed(readFindings({ def, root: LINUX_ROOT, output: '', exitStatus: 0, reportFile: '' })).findings).toEqual([]);
    const bare = check({ id: 'x', report: { format: 'exit' } });
    expect(parsed(readFindings({ def: bare, root: LINUX_ROOT, output: '', exitStatus: 3, reportFile: '' })).findings).toEqual([]);
  });
});

describe('paths and messages', () => {
  it('writes paths relative to the app root with forward slashes, on Windows and Linux roots', () => {
    expect(relativeFile(WIN_ROOT, '.', 'C:\\work\\acme-portal\\apps\\web\\src\\a.tsx')).toBe('apps/web/src/a.tsx');
    expect(relativeFile(WIN_ROOT, '.', 'c:/work/acme-portal/apps/web/src/a.tsx')).toBe('apps/web/src/a.tsx');
    expect(relativeFile(LINUX_ROOT, '.', '/work/acme-portal/e2e/a.spec.ts')).toBe('e2e/a.spec.ts');
    expect(relativeFile(LINUX_ROOT, 'apps/api', 'src/a.ts')).toBe('apps/api/src/a.ts');
    expect(relativeFile(LINUX_ROOT, 'apps/api', '../web/src/a.ts')).toBe('apps/web/src/a.ts');
    expect(relativeFile(LINUX_ROOT, '.', '/elsewhere/a.ts')).toBe('/elsewhere/a.ts');
  });

  it('cuts a message to its first line and 300 characters, without colors or the absolute root', () => {
    expect(oneLine(LINUX_ROOT, `\u001b[31mfailed\u001b[0m in ${LINUX_ROOT}/apps/a.ts\nsecond`)).toBe('failed in ./apps/a.ts');
    // A path reads the same on Windows and Linux (review of 2026-12-10).
    expect(oneLine(WIN_ROOT, 'at C:\\work\\acme-portal\\apps\\a.ts and C:/work/acme-portal/b.ts')).toBe('at ./apps/a.ts and ./b.ts');
    expect(oneLine(WIN_ROOT, "Cannot find 'C:\\work\\acme-portal\\apps\\web\\x.ts:3' (C:\\work\\acme-portal)")).toBe("Cannot find './apps/web/x.ts:3' (.)");
    expect(oneLine(LINUX_ROOT, 'x'.repeat(400))).toHaveLength(300);
  });
});
