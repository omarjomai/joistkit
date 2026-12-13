import type { FindingsInput } from './findings-file.mjs';

/**
 * Searches the app in `root` for duplication-ignore markers, security-scan ignore comments and
 * scan-ignore files below the root. Each is a `silencing` finding.
 */
export function check(context: { root: string; args: string[] }): Promise<FindingsInput>;
