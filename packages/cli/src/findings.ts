import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { CheckDef } from './check-list.ts';

// Turns the output of one check into findings (rule, file, line, message), for the six report
// formats of specs/005-architecture-checks-verify/contracts/check-list.md. Everything written here
// is the same on every operating system: paths are relative to the app root with forward slashes,
// messages are one line without the absolute root, and findings are sorted.

export interface Finding {
  /** A rule number ("1" to "12") or a label: build, typecheck, lint, tests, e2e, silencing. */
  rule: string;
  code: string;
  file: string;
  line: number;
  column?: number;
  message: string;
}

export interface Parsed {
  /** Findings that fail the check. */
  findings: Finding[];
  /** Findings that are listed only (for example security findings below high). */
  notes: Finding[];
}

/** `unreadable` says why nothing could be read: the check is then "could not run". */
export type ParseResult = Parsed | { unreadable: string };

export interface ParseInput {
  def: CheckDef;
  /** The app root, as an absolute path. */
  root: string;
  /** What the command printed (standard output and error together). */
  output: string;
  exitStatus: number | null;
  /** The report file that verify asked the tool to write, as an absolute path. */
  reportFile: string;
}

const MESSAGE_LIMIT = 300;
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0); // code-unit order, not locale order
const slash = (p: string) => p.replaceAll('\\', '/');
const stripAnsi = (s: string) => s.replace(/\u001b\[[0-9;]*[A-Za-z]/g, '');
const isAbsolute = (p: string) => /^([A-Za-z]:)?\//.test(p);

/** A path as the report writes it: relative to the app root, forward slashes. */
export function relativeFile(root: string, base: string, file: string): string {
  const f = slash(file);
  const r = slash(root).replace(/\/+$/, '');
  if (!isAbsolute(f)) return path.posix.normalize(path.posix.join(slash(base), f));
  const inside = /^[A-Za-z]:/.test(r) ? f.toLowerCase().startsWith(`${r.toLowerCase()}/`) : f.startsWith(`${r}/`);
  return inside ? f.slice(r.length + 1) : f;
}

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/**
 * The first line of a message, without colors, at most 300 characters. A path under the app root
 * becomes `./` and forward slashes, so a message reads the same on Windows and Linux.
 */
export function oneLine(root: string, message: string): string {
  const first = stripAnsi(message).split(/\r?\n/)[0] ?? '';
  const r = root.replace(/[\\/]+$/, '');
  let text = first;
  for (const variant of new Set([r, slash(r), r.replaceAll('/', '\\')])) {
    if (variant === '') continue;
    // The root, then the rest of the path up to a space, a quote, a colon or a bracket.
    text = text.replace(new RegExp(`${escapeRegExp(variant)}((?:[\\\\/][^\\s'"\`:;,()<>]*)?)`, 'g'), (_match, rest: string) => `.${slash(rest)}`);
  }
  return text.trim().slice(0, MESSAGE_LIMIT);
}

export function sortFindings(list: Finding[]): Finding[] {
  return list.sort(
    (a, b) =>
      compare(a.file, b.file) || a.line - b.line || (a.column ?? 0) - (b.column ?? 0) || compare(a.rule, b.rule) || compare(a.code, b.code) || compare(a.message, b.message),
  );
}

/** The label of a finding: the first ruleMap entry that matches, else the entry's default. */
function mapRule(def: CheckDef, code: string, message: string): string {
  for (const entry of def.report?.ruleMap ?? []) {
    if (entry.code !== undefined && !code.startsWith(entry.code)) continue;
    if (entry.message !== undefined && !new RegExp(entry.message).test(message)) continue;
    return entry.rule;
  }
  return def.report?.defaultRule ?? def.rules[0] ?? def.id;
}

function finding(rule: string, code: string, file: string, line: number | undefined, column: number | undefined, message: string): Finding {
  return { rule, code, file, line: line !== undefined && Number.isInteger(line) && line > 0 ? line : 1, ...(column !== undefined && Number.isInteger(column) ? { column } : {}), message };
}

// ---------- tsc: "file(line,col): error TS1234: message", with indented continuation lines ----------
function parseTsc(input: ParseInput): Parsed {
  const { def, root } = input;
  const findings: Finding[] = [];
  const lines = stripAnsi(input.output).split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const m = /^(.+?)\((\d+),(\d+)\): error (TS\d+): (.*)$/.exec(lines[i] as string);
    if (m === null) continue;
    // TypeScript explains an error on indented lines below it; the reason is often only there.
    const more: string[] = [];
    while (i + 1 < lines.length && /^\s+\S/.test(lines[i + 1] as string)) more.push((lines[++i] as string).trim());
    const [, file, line, column, code, first] = m as unknown as [string, string, string, string, string, string];
    const rule = mapRule(def, code, [first, ...more].join('\n'));
    // When a later line gave the finding its rule, that line is the message a reader needs.
    const decisive = (def.report?.ruleMap ?? []).filter((e) => e.rule === rule && e.message !== undefined).flatMap((e) => more.filter((l) => new RegExp(e.message as string).test(l)))[0];
    findings.push(finding(rule, code, relativeFile(root, def.cwd ?? '.', file), Number(line), Number(column), oneLine(root, decisive ?? first)));
  }
  return { findings, notes: [] };
}

// ---------- eslint: --format json-with-metadata ----------
interface EslintReport {
  results: { filePath: string; messages: { ruleId: string | null; severity: number; line?: number; column?: number; message: string }[] }[];
  metadata?: { rulesMeta?: Record<string, { docs?: { joistRule?: unknown } }> };
}
function parseEslint(input: ParseInput, report: EslintReport): Parsed {
  const { def, root } = input;
  const out: Parsed = { findings: [], notes: [] };
  for (const file of report.results) {
    for (const m of file.messages) {
      // The design-system rules are no-restricted-syntax selectors whose message starts with their id.
      const named = /^([a-z0-9-]+\/[a-z0-9-]+): /.exec(m.message);
      // No rule id: a parse error (an error), or ESLint's notice about an inline comment that has no effect.
      const code = named?.[1] ?? m.ruleId ?? (m.severity === 2 ? 'eslint/fatal' : 'eslint/notice');
      const fromRule = m.ruleId === null ? undefined : report.metadata?.rulesMeta?.[m.ruleId]?.docs?.joistRule;
      const rule = typeof fromRule === 'string' ? fromRule : mapRule(def, code, m.message);
      const f = finding(rule, code, relativeFile(root, '.', file.filePath), m.line, m.column, oneLine(root, m.message));
      (m.severity === 2 ? out.findings : out.notes).push(f);
    }
  }
  return out;
}

// ---------- vitest: --reporter=json ----------
interface VitestReport {
  testResults: { name: string; status: string; message?: string; assertionResults: { fullName: string; status: string; failureMessages?: string[]; location?: { line: number; column: number } }[] }[];
}
function parseVitest(input: ParseInput, report: VitestReport): Parsed {
  const { def, root } = input;
  const findings: Finding[] = [];
  for (const suite of report.testResults) {
    const file = relativeFile(root, '.', suite.name);
    const failed = suite.assertionResults.filter((a) => a.status === 'failed');
    for (const a of failed) {
      const message = a.failureMessages?.[0] ?? '';
      // Prefer the first stack frame inside this test file; fall back to the test's own line.
      const frame = new RegExp(`${slash(suite.name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}:(\\d+):(\\d+)`).exec(slash(message));
      findings.push(
        finding(mapRule(def, 'test-failed', message), 'test-failed', file, frame ? Number(frame[1]) : a.location?.line, frame ? Number(frame[2]) : a.location?.column, `${a.fullName.trim()}: ${oneLine(root, message)}`.slice(0, MESSAGE_LIMIT)),
      );
    }
    if (suite.status === 'failed' && failed.length === 0) {
      findings.push(finding(mapRule(def, 'suite-failed', suite.message ?? ''), 'suite-failed', file, 1, undefined, oneLine(root, suite.message || 'The test file failed to load')));
    }
  }
  return { findings, notes: [] };
}

// ---------- playwright: --reporter=json ----------
interface PlaywrightError {
  message?: string;
  location?: { file: string; line: number; column: number };
}
interface PlaywrightSuite {
  specs?: { title: string; file: string; line: number; column: number; ok: boolean; tests: { results: { status: string; error?: PlaywrightError }[] }[] }[];
  suites?: PlaywrightSuite[];
}
interface PlaywrightReport {
  config: { rootDir: string };
  suites: PlaywrightSuite[];
  errors: PlaywrightError[];
}
function parsePlaywright(input: ParseInput, report: PlaywrightReport): Parsed {
  const { def, root } = input;
  const findings: Finding[] = [];
  const testDir = relativeFile(root, '.', report.config.rootDir);
  const walk = (suite: PlaywrightSuite) => {
    for (const spec of suite.specs ?? []) {
      if (spec.ok) continue;
      const last = spec.tests.flatMap((t) => t.results).findLast((r) => r.status !== 'passed' && r.status !== 'skipped');
      const at = last?.error?.location;
      const message = last?.error?.message ?? last?.status ?? 'failed';
      const file = at ? relativeFile(root, '.', at.file) : relativeFile(root, testDir, spec.file);
      findings.push(finding(mapRule(def, 'test-failed', message), 'test-failed', file, at?.line ?? spec.line, at?.column ?? spec.column, `${spec.title}: ${oneLine(root, message)}`.slice(0, MESSAGE_LIMIT)));
    }
    for (const child of suite.suites ?? []) walk(child);
  };
  for (const suite of report.suites) walk(suite);
  for (const e of report.errors) {
    const file = e.location ? relativeFile(root, '.', e.location.file) : 'playwright.config.ts';
    findings.push(finding(mapRule(def, 'run-error', e.message ?? ''), 'run-error', file, e.location?.line, e.location?.column, oneLine(root, e.message ?? 'Playwright could not run the tests')));
  }
  return { findings, notes: [] };
}

// ---------- findings: the common file of the joist-check programs ----------
interface FindingsFile {
  findings: { rule: string; code: string; file: string; line: number; column?: number; message: string; failing: boolean }[];
  error?: string;
}
function parseFindingsFile(input: ParseInput, report: FindingsFile): ParseResult {
  if (typeof report.error === 'string') return { unreadable: oneLine(input.root, report.error) };
  const out: Parsed = { findings: [], notes: [] };
  for (const f of report.findings) {
    const one = finding(String(f.rule), String(f.code), relativeFile(input.root, '.', f.file), f.line, f.column, oneLine(input.root, f.message));
    (f.failing === false ? out.notes : out.findings).push(one);
  }
  return out;
}

// ---------- exit: no parser; a failure is one finding at the entry's fixed file ----------
function parseExit(input: ParseInput): Parsed {
  const { def } = input;
  if (input.exitStatus === 0 || def.report?.file === undefined) return { findings: [], notes: [] };
  return { findings: [finding(mapRule(def, 'exit', ''), `exit-${input.exitStatus ?? 'none'}`, def.report.file, 1, undefined, def.report.message ?? `${def.title} failed`)], notes: [] };
}

/** Reads what one check found. Never throws: output that cannot be read is `unreadable`. */
export function readFindings(input: ParseInput): ParseResult {
  const format = input.def.report?.format ?? 'exit';
  let parsed: ParseResult;
  try {
    if (format === 'tsc') parsed = parseTsc(input);
    else if (format === 'exit') parsed = parseExit(input);
    else {
      let report: unknown;
      try {
        report = JSON.parse(readFileSync(input.reportFile, 'utf8'));
      } catch {
        return { unreadable: `the ${format} report was not written or is not valid JSON` };
      }
      if (format === 'eslint') parsed = parseEslint(input, report as EslintReport);
      else if (format === 'vitest') parsed = parseVitest(input, report as VitestReport);
      else if (format === 'playwright') parsed = parsePlaywright(input, report as PlaywrightReport);
      else parsed = parseFindingsFile(input, report as FindingsFile);
    }
  } catch (err) {
    return { unreadable: `the ${format} report has an unexpected shape (${oneLine(input.root, (err as Error).message)})` };
  }
  if ('unreadable' in parsed) return parsed;
  return { findings: sortFindings(parsed.findings), notes: sortFindings(parsed.notes) };
}
