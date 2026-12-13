import { parseArgs } from 'node:util';
import { readCheckList } from './check-list.ts';
import { fingerprint } from './fingerprint.ts';
import { CliError } from './new.ts';
import { REPORT_JSON, REPORT_MD, type Report, buildReport, removeReport, writeReport } from './report.ts';
import { runChecks } from './run-checks.ts';

// `joist verify` (specs/005-architecture-checks-verify/contracts/cli-verify.md): runs every
// entry of the app's check list and writes the evidence report. Non-interactive: it never reads
// standard input.

export const VERIFY_USAGE = `Usage: joist verify [--json]

  Run it in the root folder of a Joistkit app (template version 4 or newer). It runs every check of
  the app's joist.checks.json, keeps going after a failure, and writes the evidence report to
  ${REPORT_JSON} and ${REPORT_MD}.

  --json       print exactly one JSON document to stdout (the report, or an error)
  --help       print this help

  Exit status: 0 every check passed; 5 a check failed or could not run, the files changed during
  the run, or the run was interrupted; 2 usage error; 4 this folder is not a target.
`;

export interface VerifyIo {
  cwd: string;
  stdout: (text: string) => void;
  stderr: (text: string) => void;
  toolkitVersion: string;
  /** Aborting it interrupts the run, as Ctrl-C does. */
  signal?: AbortSignal;
}

const CHECKS_FAILED = 5;
const WORDS = { passed: 'passed', failed: 'failed', 'could-not-run': 'could not run' } as const;

function summary(report: Report): string {
  const s = report.summary;
  const lines = [`joist verify: ${report.result}. ${s.passed} passed, ${s.failed} failed, ${s.couldNotRun} could not run; ${s.notBuilt} not built yet.`];
  if (!report.fingerprint.unchangedDuringRun) lines.push('The files changed during the run, so this is not a pass: run verify again on the final files.');
  for (const check of report.checks) lines.push(`  ${check.id}: ${WORDS[check.result]}${check.reason === undefined ? '' : ` (${check.reason})`}`);
  for (const check of report.checks) {
    for (const f of check.findings) lines.push(`${/^\d+$/.test(f.rule) ? `rule ${f.rule}` : f.rule}  ${f.file}:${f.line}  ${f.message}`);
  }
  lines.push(`Report: ${REPORT_MD} and ${REPORT_JSON}`);
  return `${lines.join('\n')}\n`;
}

export async function verify(argv: string[], io: VerifyIo): Promise<number> {
  const json = argv.includes('--json');
  const controller = new AbortController();
  const interrupt = () => controller.abort();
  process.once('SIGINT', interrupt);
  process.once('SIGTERM', interrupt);
  if (io.signal?.aborted) interrupt();
  io.signal?.addEventListener('abort', interrupt, { once: true });
  try {
    // An old report must never outlive a later call, whatever that call does.
    if (!argv.includes('--help')) removeReport(io.cwd);
    let parsed;
    try {
      parsed = parseArgs({
        args: argv,
        allowPositionals: true,
        strict: true,
        options: { json: { type: 'boolean' }, help: { type: 'boolean' }, affected: { type: 'boolean' }, drift: { type: 'boolean' } },
      });
    } catch (err) {
      throw new CliError('USAGE', `${(err as Error).message}\n\n${VERIFY_USAGE}`);
    }
    if (parsed.values.help) {
      io.stdout(VERIFY_USAGE);
      return 0;
    }
    if (parsed.values.affected) throw new CliError('USAGE', '--affected is not available yet: spec 012 adds it. Run joist verify without it.');
    if (parsed.values.drift) throw new CliError('USAGE', '--drift is not available yet: spec 010 adds it. Run joist verify without it.');
    if (parsed.positionals.length > 0) throw new CliError('USAGE', `joist verify takes no arguments; run it in the app's root folder.\n\n${VERIFY_USAGE}`);

    const root = io.cwd;
    const { list, name } = readCheckList(root);
    const startedAt = new Date();
    const started = performance.now(); // monotonic, for the duration
    const before = fingerprint(root);
    const ran = await runChecks({ root, list, signal: controller.signal, onProgress: (line) => io.stderr(`• ${line}\n`) });
    if (ran.interrupted) throw new CliError('INTERRUPTED', 'The run was interrupted; no report was written.');
    const after = fingerprint(root);

    const report = buildReport({
      target: { kind: list.kind, name, profile: list.profile },
      versions: { toolkit: io.toolkitVersion, template: list.templateVersion, checkList: list.schema, tools: ran.tools },
      fingerprint: { files: before.files, sha256: before.sha256, unchangedDuringRun: after.sha256 === before.sha256 },
      list,
      checks: ran.checks,
      run: { startedAt: startedAt.toISOString(), durationMs: Math.round(performance.now() - started), platform: process.platform },
    });
    writeReport(root, report);
    io.stdout(json ? `${JSON.stringify(report)}\n` : summary(report));
    return report.ok ? 0 : CHECKS_FAILED;
  } catch (err) {
    const error = err instanceof CliError ? err : new CliError('INTERNAL', (err as Error).message);
    if (json) io.stdout(`${JSON.stringify({ ok: false, command: 'verify', error: { code: error.code, message: error.message } })}\n`);
    else io.stderr(`joist: ${error.code}: ${error.message}\n`);
    return error.exitCode;
  } finally {
    process.off('SIGINT', interrupt);
    process.off('SIGTERM', interrupt);
    io.signal?.removeEventListener('abort', interrupt);
  }
}
