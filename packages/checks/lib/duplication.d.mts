import type { FindingsInput } from './findings-file.mjs';

/** Decides from jscpd's exit status and JSON report: clean, clones (rule 9 findings) or an error. */
export function evaluate(ran: { status: number | null; reportText: string | undefined; output: string }): FindingsInput;

/** Runs jscpd on the app in `root` with its `.jscpd.json`. */
export function check(context: { root: string; args: string[] }): Promise<FindingsInput>;
