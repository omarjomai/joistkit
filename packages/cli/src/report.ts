import { mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { type CheckList, RULE_NUMBERS } from './check-list.ts';
import type { CheckOutcome, CheckResult } from './run-checks.ts';

// The evidence report of `joist verify`, format v1
// (specs/005-architecture-checks-verify/contracts/evidence-report.md). Everything outside `run`
// is the same for two runs on unchanged files; date, durations and output tails are in `run`.

export const REPORT_JSON = '.joist/verify-report.json';
export const REPORT_MD = '.joist/verify-report.md';

export type RuleResult = CheckResult | 'not-built';

export interface RuleRow {
  rule: string;
  part?: string;
  result: RuleResult;
  checks: string[];
  spec?: string;
  note?: string;
}

/** A check's outcome without its run details, which live in the report's `run` part. */
export type ReportCheck = Omit<CheckOutcome, 'durationMs' | 'outputTail'>;

export interface Report {
  schema: 'joist-verify-report/1';
  command: 'verify';
  ok: boolean;
  result: 'passed' | 'failed';
  target: { kind: string; name: string; profile: string };
  versions: { toolkit: string; template: string; checkList: number; tools: Record<string, string | null> };
  fingerprint: { algorithm: 'sha256-list'; files: number; sha256: string; unchangedDuringRun: boolean };
  summary: { passed: number; failed: number; couldNotRun: number; notBuilt: number; findings: number; notes: number };
  rules: RuleRow[];
  checks: ReportCheck[];
  run: { startedAt: string; durationMs: number; platform: string; checks: Record<string, { durationMs: number; outputTail?: string }> };
}

export interface ReportInput {
  target: Report['target'];
  versions: Report['versions'];
  fingerprint: { files: number; sha256: string; unchangedDuringRun: boolean };
  list: Pick<CheckList, 'checks' | 'notBuilt' | 'ruleInfo'>;
  /** One outcome per entry of the list. */
  checks: CheckOutcome[];
  run: { startedAt: string; durationMs: number; platform: string };
}

/** The rules table: built from the app's list, so it always covers the twelve rules (FR-018). */
function ruleRows(input: ReportInput): RuleRow[] {
  const rows: RuleRow[] = [];
  const outcomes = new Map(input.checks.map((c) => [c.id, c]));
  for (const rule of RULE_NUMBERS) {
    const by = input.list.checks.filter((c) => c.rules.includes(rule)).map((c) => c.id);
    const info = input.list.ruleInfo?.[rule];
    if (by.length > 0) {
      const of = by.map((id) => outcomes.get(id)).filter((c) => c !== undefined);
      // Failed only through a failing finding for this rule; a check that covers several rules does
      // not fail the others.
      const failed = of.some((c) => c.findings.some((f) => f.rule === rule));
      const result: RuleResult = failed ? 'failed' : of.some((c) => c.result === 'could-not-run') || of.length < by.length ? 'could-not-run' : 'passed';
      rows.push({ rule, ...(info?.part === undefined ? {} : { part: info.part }), result, checks: by, ...(info?.note === undefined ? {} : { note: info.note }) });
    }
    for (const entry of input.list.notBuilt.filter((n) => n.rule === rule)) {
      rows.push({ rule, ...(entry.part === undefined ? {} : { part: entry.part }), result: 'not-built', checks: [], spec: entry.spec });
    }
  }
  // Checks outside the twelve rules that a later spec adds (for example the home-location checks).
  for (const entry of input.list.notBuilt.filter((n) => !RULE_NUMBERS.includes(n.rule))) {
    rows.push({ rule: entry.rule, ...(entry.part === undefined ? {} : { part: entry.part }), result: 'not-built', checks: [], spec: entry.spec });
  }
  return rows;
}

export function buildReport(input: ReportInput): Report {
  const count = (result: CheckResult) => input.checks.filter((c) => c.result === result).length;
  const rules = ruleRows(input);
  const ok = count('failed') === 0 && count('could-not-run') === 0 && input.fingerprint.unchangedDuringRun;
  return {
    schema: 'joist-verify-report/1',
    command: 'verify',
    ok,
    result: ok ? 'passed' : 'failed',
    target: { kind: input.target.kind, name: input.target.name, profile: input.target.profile },
    versions: {
      toolkit: input.versions.toolkit,
      template: input.versions.template,
      checkList: input.versions.checkList,
      tools: Object.fromEntries(Object.entries(input.versions.tools).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))),
    },
    fingerprint: { algorithm: 'sha256-list', files: input.fingerprint.files, sha256: input.fingerprint.sha256, unchangedDuringRun: input.fingerprint.unchangedDuringRun },
    summary: {
      passed: count('passed'),
      failed: count('failed'),
      couldNotRun: count('could-not-run'),
      notBuilt: rules.filter((r) => r.result === 'not-built').length,
      findings: input.checks.reduce((n, c) => n + c.findings.length, 0),
      notes: input.checks.reduce((n, c) => n + c.notes.length, 0),
    },
    rules,
    checks: input.checks.map((c) => ({
      id: c.id,
      title: c.title,
      rules: c.rules,
      command: c.command,
      cwd: c.cwd,
      exitStatus: c.exitStatus,
      result: c.result,
      ...(c.reason === undefined ? {} : { reason: c.reason }),
      findings: c.findings,
      notes: c.notes,
    })),
    run: {
      startedAt: input.run.startedAt,
      durationMs: input.run.durationMs,
      platform: input.run.platform,
      checks: Object.fromEntries(input.checks.map((c) => [c.id, { durationMs: c.durationMs, ...(c.outputTail === undefined ? {} : { outputTail: c.outputTail }) }])),
    },
  };
}

const WORDS: Record<RuleResult, string> = { passed: 'passed', failed: 'failed', 'could-not-run': 'could not run', 'not-built': 'not built yet' };
const cell = (text: unknown) => String(text).replaceAll('|', '\\|');
const label = (rule: string) => (/^\d+$/.test(rule) ? `rule ${rule}` : rule);

/** The readable summary. Everything above "## Run details" is the same for two runs on unchanged files. */
export function renderMarkdown(report: Report): string {
  const s = report.summary;
  const lines: string[] = [];
  lines.push(`# Verify report: ${report.target.name}`, '');
  lines.push(`**Result: ${report.result}** (${s.passed} passed, ${s.failed} failed, ${s.couldNotRun} could not run; ${s.notBuilt} not built yet)`, '');
  lines.push(`- Target: ${report.target.kind} \`${report.target.name}\`, profile ${report.target.profile}, template version ${report.versions.template}, toolkit ${report.versions.toolkit}`);
  lines.push(`- Tools: ${Object.entries(report.versions.tools).map(([name, version]) => `${name} ${version ?? 'not found'}`).join(', ')}`);
  lines.push(`- Checked files: ${report.fingerprint.files}, fingerprint \`${report.fingerprint.sha256}\` (sha256 of the "sha256, two spaces, path" lines of every file that \`.gitignore\` does not ignore)`);
  if (!report.fingerprint.unchangedDuringRun) lines.push('- **The files changed during the run**, so this report is not a pass: run verify again on the final files.');

  lines.push('', '## Rules', '', '| Rule | Result | Checked by |', '| --- | --- | --- |');
  const numbered = report.rules.filter((r) => /^\d+$/.test(r.rule));
  for (const r of numbered) {
    const by = r.result === 'not-built' ? `spec ${r.spec}` : `${r.checks.join(', ')}${r.note === undefined ? '' : ` (${r.note})`}`;
    lines.push(`| ${r.rule}${r.part === undefined ? '' : ` (${r.part})`} | ${WORDS[r.result]} | ${cell(by)} |`);
  }
  const others = report.rules.filter((r) => !/^\d+$/.test(r.rule));
  if (others.length > 0) lines.push('', `Not built yet outside the twelve rules: ${others.map((r) => `${r.rule} (spec ${r.spec})`).join(', ')}`);

  lines.push('', '## Checks', '', '| Step | Check | Command | Exit | Result |', '| --- | --- | --- | --- | --- |');
  report.checks.forEach((c, index) => {
    const where = c.cwd === '.' ? '' : ` (in ${c.cwd})`;
    lines.push(`| ${index + 1} | ${c.id} | \`${cell(c.command)}\`${where} | ${c.exitStatus ?? '–'} | ${WORDS[c.result]}${c.reason === undefined ? '' : `: ${cell(c.reason)}`} |`);
  });

  for (const [title, key] of [['Findings', 'findings'], ['Notes (listed, not failing)', 'notes']] as const) {
    const withAny = report.checks.filter((c) => c[key].length > 0);
    if (withAny.length === 0) continue;
    lines.push('', `## ${title}`);
    for (const c of withAny) {
      lines.push('', `### ${c.id}`, '', '| Rule | Where | Message |', '| --- | --- | --- |');
      for (const f of c[key]) lines.push(`| ${label(f.rule)} | ${cell(f.file)}:${f.line} | ${cell(f.message)} |`);
    }
  }

  lines.push('', '## Run details', '', `- Started: ${report.run.startedAt}`, `- Duration: ${(report.run.durationMs / 1000).toFixed(1)} s on ${report.run.platform}`);
  for (const c of report.checks) {
    const details = report.run.checks[c.id];
    if (details === undefined) continue;
    lines.push(`- ${c.id}: ${(details.durationMs / 1000).toFixed(1)} s`);
    if (details.outputTail !== undefined && details.outputTail.trim() !== '') {
      lines.push('', '  ```text', ...details.outputTail.trimEnd().split(/\r?\n/).slice(-15).map((line) => `  ${line.replaceAll('```', "'''")}`), '  ```');
    }
  }
  return `${lines.join('\n')}\n`;
}

/** Removes a previous report, so no path of a later run leaves an old one behind. */
export function removeReport(root: string): void {
  for (const file of [REPORT_JSON, REPORT_MD]) rmSync(path.join(root, file), { force: true });
}

/** Writes both forms under a temporary name first, so a report file is never half written. */
export function writeReport(root: string, report: Report): void {
  mkdirSync(path.join(root, path.dirname(REPORT_JSON)), { recursive: true });
  for (const [file, body] of [[REPORT_MD, renderMarkdown(report)], [REPORT_JSON, `${JSON.stringify(report, null, 2)}\n`]] as const) {
    const target = path.join(root, file);
    writeFileSync(`${target}.tmp`, body);
    renameSync(`${target}.tmp`, target);
  }
}
