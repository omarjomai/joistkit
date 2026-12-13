// The misuse catalog harness (contracts/misuse-catalog.md, research R10). It runs the TypeScript
// CLI once over the catalog and checks every *.fail.ts against its `// expect-error` markers and
// every *.ok.ts for zero errors. Parsing the CLI output works the same under TypeScript 6 and 7.
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

export interface Diagnostic {
  file: string;
  line: number;
  code: string;
  message: string;
}

export interface Expectation {
  /** The line the error must be on (the line after the marker). */
  line: number;
  code: string;
  fragment: string;
}

const DIAG = /^(.+?)\((\d+),(\d+)\): error (TS\d+): (.*)$/;

/** Parses `file(line,col): error TSnnnn: message` lines; indented continuation lines are appended. */
export function parseTscOutput(output: string, baseDir: string): Diagnostic[] {
  const out: Diagnostic[] = [];
  for (const raw of output.split(/\r?\n/)) {
    const m = DIAG.exec(raw);
    if (m) out.push({ file: path.resolve(baseDir, m[1] as string), line: Number(m[2]), code: m[4] as string, message: m[5] as string });
    else if (raw.startsWith('  ') && out.length > 0) (out[out.length - 1] as Diagnostic).message += ` ${raw.trim()}`;
  }
  return out;
}

const MARKER = /\/\/ expect-error (TS\d+): (.+)$/;

export function readExpectations(source: string): Expectation[] {
  const lines = source.split(/\r?\n/);
  const out: Expectation[] = [];
  lines.forEach((text, i) => {
    const m = MARKER.exec(text);
    if (m) out.push({ line: i + 2, code: m[1] as string, fragment: (m[2] as string).trim() });
  });
  return out;
}

/** Problems with one catalog file given its diagnostics; an empty list means the file passes. */
export function checkFile(file: string, source: string, diagnostics: readonly Diagnostic[]): string[] {
  const mine = diagnostics.filter((d) => d.file === file);
  const name = path.basename(file);
  const problems: string[] = [];
  if (file.endsWith('.ok.ts')) {
    for (const d of mine) problems.push(`${name}:${d.line}: unexpected ${d.code}: ${d.message}`);
    return problems;
  }
  const expected = readExpectations(source);
  if (expected.length === 0) problems.push(`${name}: no // expect-error marker`);
  const matched = new Set<Diagnostic>();
  for (const e of expected) {
    const hit = mine.find((d) => !matched.has(d) && d.line === e.line && d.code === e.code && d.message.includes(e.fragment));
    if (hit) matched.add(hit);
    else {
      const onLine = mine.filter((d) => d.line === e.line).map((d) => `${d.code}: ${d.message}`);
      problems.push(`${name}:${e.line}: expected ${e.code} containing "${e.fragment}"; got ${onLine.length ? onLine.join(' | ') : 'no error'}`);
    }
  }
  for (const d of mine) if (!matched.has(d)) problems.push(`${name}:${d.line}: unexpected ${d.code}: ${d.message}`);
  return problems;
}

/** Runs `tsc --noEmit -p <project>` and returns its diagnostics. */
export function runTsc(project: string): Diagnostic[] {
  const tsc = createRequire(import.meta.url).resolve('typescript/lib/tsc.js');
  const dir = path.dirname(project);
  const r = spawnSync(process.execPath, [tsc, '--noEmit', '--pretty', 'false', '-p', project], { cwd: dir, encoding: 'utf8' });
  if (r.error) throw r.error;
  return parseTscOutput(`${r.stdout}\n${r.stderr}`, dir);
}

export function catalogFiles(dir: string): string[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith('.fail.ts') || f.endsWith('.ok.ts'))
    .sort()
    .map((f) => path.join(dir, f));
}

export const readSource = (file: string): string => readFileSync(file, 'utf8');
