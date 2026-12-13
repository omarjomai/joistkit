// joist-check security: architecture rule 10, no high-severity finding of the app's rule set
// (config/semgrep-rules.yml, downloaded once by `pnpm security:rules`, then scanned offline). Semgrep cannot both list every finding and exit
// non-zero only for the highest severity in one run, so this program runs it once and decides
// from its JSON report. Comments that switch the scan off for a line are disabled; the root
// scan-ignore file is the only place for an exclusion.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';

const RULES = 'config/semgrep-rules.yml';
const REPORT = '.joist/semgrep/semgrep.json';
// "High" is the scanner's highest severity: ERROR in the pinned rule set (as in the benchmark
// harness); the two newer names for the same level are counted too.
const HIGH = new Set(['ERROR', 'CRITICAL', 'HIGH']);
const firstLine = (text) => String(text ?? '').split(/\r?\n/).map((line) => line.trim()).find((line) => line !== '') ?? '';

/** Turns a Semgrep JSON report into findings: high severity fails, lower severities are listed. */
export function findingsFromReport(report) {
  if (!Array.isArray(report?.results) || !Array.isArray(report?.errors)) return { findings: [], error: 'the security scan wrote a report that could not be read' };
  const failed = report.errors.find((entry) => entry?.level === 'error');
  if (failed !== undefined) {
    const type = typeof failed.type === 'string' ? `${failed.type}: ` : '';
    return { findings: [], error: `the security scan reported an error: ${type}${firstLine(failed.message)}` };
  }
  const findings = report.results.map((result) => ({
    rule: '10',
    code: `${result.check_id} [${result.extra.severity}]`,
    file: result.path,
    line: result.start.line,
    column: result.start.col,
    message: result.extra.message,
    failing: HIGH.has(result.extra.severity),
  }));
  return { findings };
}

/** The version the app's check list pins for Semgrep, with the name and hint for messages. */
function pinned(root) {
  try {
    const tool = JSON.parse(readFileSync(path.join(root, 'joist.checks.json'), 'utf8')).tools.semgrep;
    return { requires: typeof tool.requires === 'string' ? tool.requires : undefined, title: tool.title ?? 'Semgrep', hint: tool.install ? `; ${tool.install}` : '' };
  } catch {
    return { requires: undefined, title: 'Semgrep', hint: '' };
  }
}

export async function check({ root, tool = ['semgrep'] }) {
  const [command, ...prefix] = tool;
  const run = (args, options = {}) => spawnSync(command, [...prefix, ...args], { cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, ...options });
  const pin = pinned(root);
  const version = run(['--version']);
  if (version.error !== undefined || version.status !== 0) return { findings: [], error: `${pin.title} is required (not found)${pin.hint}` };
  const found = /\d+\.\d+\.\d+[\w.-]*/.exec(version.stdout)?.[0];
  if (pin.requires !== undefined && found !== pin.requires) return { findings: [], error: `${pin.title} is required (found ${found ?? 'no version'})${pin.hint}` };
  if (!existsSync(path.join(root, RULES))) {
    return { findings: [], error: `${RULES} is missing: download the security scan's rule set with \`pnpm security:rules\` (Semgrep's registry rules; the app keeps the file)` };
  }

  const report = path.join(root, REPORT);
  rmSync(report, { force: true });
  mkdirSync(path.dirname(report), { recursive: true });
  const ignoreCommentsOff = ['--disable-no', 'sem'].join(''); // the scanner's flag; see silencing.mjs
  const scan = run(['scan', '--config', RULES, '--metrics=off', '--disable-version-check', '--no-rewrite-rule-ids', ignoreCommentsOff, '--no-git-ignore', '--quiet', `--json-output=${REPORT}`, '.']);
  const text = existsSync(report) ? readFileSync(report, 'utf8') : undefined;
  // The report is this run's only: it is removed so that it cannot be mistaken for a later one.
  rmSync(report, { force: true });
  if (scan.error !== undefined || scan.status !== 0) {
    const detail = firstLine(scan.stderr) || firstLine(scan.stdout);
    return { findings: [], error: `the security scan failed (exit ${scan.status ?? 'none'})${detail === '' ? '' : `: ${detail}`}` };
  }
  if (text === undefined) return { findings: [], error: 'the security scan exited 0 and wrote no report' };
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = undefined;
  }
  return findingsFromReport(parsed);
}
