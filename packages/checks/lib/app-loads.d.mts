import type { FindingsInput } from './findings-file.mjs';

/**
 * Loads the built app of the folder given as the first argument (for example `apps/api`). An
 * operation without a policy is a rule 3 finding at the operation's source file.
 */
export function check(context: { root: string; args: string[] }): Promise<FindingsInput>;
