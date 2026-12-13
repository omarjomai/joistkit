// The common findings file of the joist-check programs (spec 005, contracts/check-list.md):
// { "findings": [{ rule, code, file, line, column?, message, failing }], "error"? }.
// Findings are sorted and written the same way on every operating system, so two runs on the same
// files give the same bytes. `error` means the check could not run; it is never a pass.
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const MESSAGE_LIMIT = 300;
const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0); // code-unit order, not locale order
const oneLine = (text) => String(text).split(/\r?\n/)[0].trim().slice(0, MESSAGE_LIMIT);

/** Normalizes what a check program found: paths, messages, defaults and order. */
export function normalizeFindings(result) {
  const findings = result.findings.map((f) => ({
    rule: String(f.rule),
    code: String(f.code),
    file: String(f.file).replaceAll('\\', '/').replace(/^\.\//, ''),
    line: Number.isInteger(f.line) && f.line > 0 ? f.line : 1,
    ...(Number.isInteger(f.column) ? { column: f.column } : {}),
    message: oneLine(f.message),
    failing: f.failing !== false,
  }));
  findings.sort(
    (a, b) =>
      compare(a.file, b.file) ||
      a.line - b.line ||
      (a.column ?? 0) - (b.column ?? 0) ||
      compare(a.rule, b.rule) ||
      compare(a.code, b.code) ||
      compare(a.message, b.message),
  );
  return { findings, ...(result.error === undefined ? {} : { error: oneLine(result.error) }) };
}

/** Writes the findings file when `file` is given, and returns the normalized result. */
export function writeFindingsFile(file, result) {
  const normalized = normalizeFindings(result);
  if (file !== undefined) {
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify(normalized, null, 2) + '\n');
  }
  return normalized;
}
