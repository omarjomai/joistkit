// The two catalog suites, shared by spec 004's misuse catalog and spec 004b's page misuse catalog:
// every *.fail.ts fails only on its marked lines and every *.ok.ts passes (describeCatalog), and
// every case in the contract table has its files (describeCompleteness).
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { catalogFiles, checkFile, readSource, runTsc, type Diagnostic } from './harness.ts';

/** Runs the TypeScript CLI once over `dir/tsconfig.json` and checks every catalog file. Returns the diagnostics getter. */
export function describeCatalog(dir: string): () => Diagnostic[] {
  const files = catalogFiles(dir);
  let diagnostics: Diagnostic[] = [];
  beforeAll(() => {
    diagnostics = runTsc(path.join(dir, 'tsconfig.json'));
  });
  describe('misuse catalog: every *.fail.ts fails only on its marked lines, every *.ok.ts passes', () => {
    it('has catalog files', () => {
      expect(files.length).toBeGreaterThan(0);
    });
    it('reports no errors outside the catalog files', () => {
      expect(diagnostics.filter((d) => !files.includes(d.file))).toEqual([]);
    });
    for (const file of files) {
      it(path.basename(file), () => {
        expect(checkFile(file, readSource(file), diagnostics)).toEqual([]);
      });
    }
  });
  return () => diagnostics;
}

/**
 * Reads the contract's case table (`| <letter> | <misuse> | <caught by> | …`) and requires each
 * case's files: a .fail.ts and an .ok.ts when caught by "types", a .startup.test.ts when caught at
 * "start". Cases in `pending` are listed as it.todo.
 */
export function describeCompleteness(options: { dir: string; contract: string; stems: Record<string, string>; pending?: ReadonlySet<string> }): void {
  const rows = readFileSync(options.contract, 'utf8')
    .split(/\r?\n/)
    .map((line) => /^\| ([a-z]) \| (.+?) \| (.+?) \|/.exec(line))
    .filter((m): m is RegExpExecArray => m !== null)
    .map((m) => ({ id: m[1] as string, misuse: m[2] as string, caughtBy: m[3] as string }));
  describe('misuse catalog completeness', () => {
    it('lists exactly the contract cases', () => {
      expect(rows.map((r) => r.id)).toEqual(Object.keys(options.stems));
    });
    for (const row of rows) {
      const stem = options.stems[row.id] as string;
      const needed = [
        ...(row.caughtBy.includes('types') ? [`${stem}.fail.ts`, `${stem}.ok.ts`] : []),
        ...(row.caughtBy.includes('start') ? [`${stem}.startup.test.ts`] : []),
      ];
      const title = `case ${row.id} (${row.misuse}): ${needed.join(', ')}`;
      if (options.pending?.has(row.id)) it.todo(title);
      else
        it(title, () => {
          expect(needed.length).toBeGreaterThan(0);
          expect(needed.filter((f) => !existsSync(path.join(options.dir, f)))).toEqual([]);
        });
    }
  });
}
