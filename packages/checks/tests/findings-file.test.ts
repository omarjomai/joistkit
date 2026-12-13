// T009: the common findings file written by every joist-check program
// (specs/005-architecture-checks-verify/contracts/check-list.md, "Check programs").
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { normalizeFindings, writeFindingsFile } from '../lib/findings-file.mjs';

const dir = mkdtempSync(path.join(tmpdir(), 'joist-findings-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('the common findings file', () => {
  it('sorts findings by file, line, column, rule, code and message in code-unit order', () => {
    const { findings } = normalizeFindings({
      findings: [
        { rule: '7', code: 'b', file: 'apps/b.ts', line: 2, message: 'm' },
        { rule: '1', code: 'a', file: 'apps/b.ts', line: 2, message: 'm' },
        { rule: '1', code: 'a', file: 'apps/b.ts', line: 2, column: 4, message: 'm' },
        { rule: '1', code: 'a', file: 'apps/Z.ts', line: 9, message: 'm' },
        { rule: '1', code: 'a', file: 'apps/a.ts', line: 10, message: 'm' },
        { rule: '1', code: 'a', file: 'apps/a.ts', line: 9, message: 'z' },
        { rule: '1', code: 'a', file: 'apps/a.ts', line: 9, message: 'b' },
      ],
    });
    expect(findings.map((f) => `${f.file}:${f.line}:${f.column ?? '-'} ${f.rule} ${f.code} ${f.message}`)).toEqual([
      'apps/Z.ts:9:- 1 a m',
      'apps/a.ts:9:- 1 a b',
      'apps/a.ts:9:- 1 a z',
      'apps/a.ts:10:- 1 a m',
      'apps/b.ts:2:- 1 a m',
      'apps/b.ts:2:- 7 b m',
      'apps/b.ts:2:4 1 a m',
    ]);
  });

  it('writes forward-slash relative paths, one-line messages of at most 300 characters, and failing by default', () => {
    const { findings } = normalizeFindings({
      findings: [{ rule: '9', code: 'duplicate', file: '.\\apps\\web\\src\\a.ts', line: 3, message: `first line ${'x'.repeat(400)}\nsecond line` }],
    });
    expect(findings).toHaveLength(1);
    const f = findings[0]!;
    expect(f.file).toBe('apps/web/src/a.ts');
    expect(f.message).toHaveLength(300);
    expect(f.message.startsWith('first line xxx')).toBe(true);
    expect(f.message).not.toContain('second line');
    expect(f.failing).toBe(true);
  });

  it('keeps a finding that does not fail, and a missing line becomes line 1', () => {
    const { findings } = normalizeFindings({
      findings: [{ rule: '10', code: 'rule-x [WARNING]', file: 'apps/api/src/a.ts', message: 'listed only', failing: false }],
    });
    expect(findings).toEqual([{ rule: '10', code: 'rule-x [WARNING]', file: 'apps/api/src/a.ts', line: 1, message: 'listed only', failing: false }]);
  });

  it('carries "could not run" as a one-line error field', () => {
    const out = normalizeFindings({ findings: [], error: 'semgrep 1.180.0 is required, found 1.2.0\nmore detail' });
    expect(out).toEqual({ findings: [], error: 'semgrep 1.180.0 is required, found 1.2.0' });
    expect('error' in normalizeFindings({ findings: [] })).toBe(false);
  });

  it('writes the same bytes for the same findings in any order, with a fixed key order, creating the folder', () => {
    const a = { rule: '1', code: 'rule-1/public-entry', file: 'apps/api/src/a.ts', line: 4, column: 2, message: 'a' };
    const b = { rule: '7', code: 'rule-7/no-http', file: 'apps/api/src/b.ts', line: 1, message: 'b' };
    const first = path.join(dir, 'one/report.json');
    const second = path.join(dir, 'two/report.json');
    const returned = writeFindingsFile(first, { findings: [a, b] });
    writeFindingsFile(second, { findings: [b, a] });
    const text = readFileSync(first, 'utf8');
    expect(readFileSync(second, 'utf8')).toBe(text);
    expect(text.endsWith('\n')).toBe(true);
    expect(JSON.parse(text)).toEqual(returned);
    expect(Object.keys((JSON.parse(text) as { findings: object[] }).findings[0]!)).toEqual(['rule', 'code', 'file', 'line', 'column', 'message', 'failing']);
  });

  it('writes nothing without a file, and still returns the normalized result', () => {
    expect(writeFindingsFile(undefined, { findings: [], error: 'x' })).toEqual({ findings: [], error: 'x' });
  });
});
