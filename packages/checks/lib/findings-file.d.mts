/** One problem found by a check program. `rule` is a rule number ("1" to "12") or a label. */
export interface Finding {
  rule: string;
  code: string;
  file: string;
  line: number;
  column?: number;
  message: string;
  failing: boolean;
}

/** What a check program hands over: findings in any order; `failing` defaults to true, `line` to 1. */
export interface FindingsInput {
  findings: (Omit<Finding, 'failing' | 'line'> & { failing?: boolean; line?: number })[];
  error?: string;
}

/** The common findings file: sorted findings, and `error` when the check could not run. */
export interface FindingsFile {
  findings: Finding[];
  error?: string;
}

export function normalizeFindings(result: FindingsInput): FindingsFile;
export function writeFindingsFile(file: string | undefined, result: FindingsInput): FindingsFile;
