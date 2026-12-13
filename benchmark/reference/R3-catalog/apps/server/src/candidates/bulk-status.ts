// Bulk status changes. A candidate can be hired in another session after staff selected it, so
// the server decides again, on the locked rows, which selected candidates may still change.
import { isSelectable, type CandidateStatus } from '@app/contracts';

export interface StatusRow {
  id: string;
  status: CandidateStatus;
}

export interface BulkPlan {
  /** Candidates that get the new status. */
  update: string[];
  /** Hired candidates, left unchanged. */
  skipped: string[];
  /** Ids the agency has no candidate for; any of them makes the whole request "Not found". */
  missing: string[];
}

/**
 * Splits the requested ids using the agency's current rows. Ids without a row (another agency's
 * candidate, or one that does not exist) are missing: the service then answers 404 and changes
 * nothing, as for any other id the agency does not have. Repeated ids count once.
 */
export function planBulkStatus(rows: readonly StatusRow[], ids: readonly string[]): BulkPlan {
  const statusById = new Map(rows.map((row) => [row.id, row.status]));
  const plan: BulkPlan = { update: [], skipped: [], missing: [] };
  for (const id of new Set(ids)) {
    const status = statusById.get(id);
    if (status === undefined) plan.missing.push(id);
    else (isSelectable(status) ? plan.update : plan.skipped).push(id);
  }
  return plan;
}
