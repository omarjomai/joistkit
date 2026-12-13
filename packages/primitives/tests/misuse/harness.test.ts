import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { checkFile, parseTscOutput, readExpectations, readSource } from './harness.ts';
import { describeCatalog } from './suites.ts';

const dir = path.dirname(fileURLToPath(import.meta.url));
const diagnostics = describeCatalog(dir);

describe('the harness itself', () => {
  const self = path.join(dir, 'harness-self.fail.ts');

  it('parses tsc output, including continuation lines', () => {
    const d = parseTscOutput("a.fail.ts(3,7): error TS2322: Type 'string' is not assignable\n  to type 'number'.\nnoise", dir);
    expect(d).toEqual([{ file: path.join(dir, 'a.fail.ts'), line: 3, code: 'TS2322', message: "Type 'string' is not assignable to type 'number'." }]);
  });

  it('catches a wrong expectation: wrong code, wrong line, missing error, extra error', () => {
    const src = readSource(self);
    const [e] = readExpectations(src);
    expect(e).toBeDefined();
    const real = diagnostics().filter((d) => d.file === self);
    expect(checkFile(self, src, real)).toEqual([]);
    // Deliberately wrong: the same file checked against diagnostics that do not match its marker.
    expect(checkFile(self, src, real.map((d) => ({ ...d, code: 'TS9999' })))[0]).toMatch(/expected TS2322/);
    expect(checkFile(self, src, real.map((d) => ({ ...d, line: d.line + 1 })))[0]).toMatch(/expected TS2322/);
    expect(checkFile(self, src, [])[0]).toMatch(/got no error/);
    expect(checkFile(self, src, [...real, { file: self, line: 1, code: 'TS2304', message: 'extra' }])).toEqual([`harness-self.fail.ts:1: unexpected TS2304: extra`]);
    expect(checkFile(path.join(dir, 'harness-self.ok.ts'), '', [{ file: path.join(dir, 'harness-self.ok.ts'), line: 2, code: 'TS2322', message: 'x' }])).toHaveLength(1);
  });
});
