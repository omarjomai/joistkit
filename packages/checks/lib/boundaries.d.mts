import type { FindingsInput } from './findings-file.mjs';

/** The parts of dependency-cruiser's JSON output (`--output-type json`) that the check reads. */
export interface DepcruiseReport {
  modules: { source: string }[];
  summary: {
    totalCruised: number;
    violations: { type: string; from: string; to: string; unresolvedTo?: string; rule: { name: string; severity: string } }[];
    ruleSetUsed?: { forbidden?: { name: string; comment?: string }[] };
  };
}

/** Turns a report into findings. `readSource` returns the text of an app file, or undefined. */
export function findingsFromReport(report: DepcruiseReport, readSource: (file: string) => string | undefined): FindingsInput;

/** Runs dependency-cruiser on the app in `root` with its `.dependency-cruiser.cjs`. */
export function check(context: { root: string; args: string[] }): Promise<FindingsInput>;
