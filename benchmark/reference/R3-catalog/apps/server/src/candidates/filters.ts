// Which candidates the list shows: always one agency's own, narrowed by search and filters, which
// all combine.
import type { CandidateFilters } from '@app/contracts';
import { and, eq, gte, ilike, sql, type SQL } from 'drizzle-orm';
import { candidates } from '../db/schema.js';

/** Escapes LIKE wildcards so a search for "50%" matches literally. */
export const likePattern = (text: string): string => `%${text.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

export function candidateFilter(organizationId: string, filters: CandidateFilters): SQL {
  return and(
    eq(candidates.organizationId, organizationId),
    filters.search ? ilike(candidates.fullName, likePattern(filters.search)) : undefined,
    filters.nationality ? sql`lower(${candidates.nationality}) = lower(${filters.nationality})` : undefined,
    filters.minExperience !== undefined ? gte(candidates.yearsOfExperience, filters.minExperience) : undefined,
    filters.status ? eq(candidates.status, filters.status) : undefined,
  )!;
}
