import type { FindingsInput } from './findings-file.mjs';

/** The parts of Semgrep's JSON output that the check reads. */
export interface SemgrepReport {
  results: { check_id: string; path: string; start: { line: number; col: number }; extra: { severity: string; message: string } }[];
  errors: { level?: string; type?: unknown; message?: string }[];
}

/** Highest-severity results are failing rule 10 findings; lower ones are listed as not failing. */
export function findingsFromReport(report: SemgrepReport): FindingsInput;

/** Runs Semgrep offline on the app in `root` with `config/semgrep-rules.yml`. `tool` replaces the command in tests. */
export function check(context: { root: string; args: string[]; tool?: string[] }): Promise<FindingsInput>;
