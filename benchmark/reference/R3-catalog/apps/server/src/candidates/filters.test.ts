import { CandidateQuery } from '@app/contracts';
import { PgDialect } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import { candidateFilter, likePattern } from './filters.js';

const AGENCY = '0b6c1f7e-6f0e-4a8e-9b1d-3c2a1d4e5f60';
const dialect = new PgDialect();

/** The WHERE clause the list query uses for these query-string values. */
const where = (query: Record<string, string>) => dialect.sqlToQuery(candidateFilter(AGENCY, CandidateQuery.parse(query)));

describe('candidateFilter', () => {
  it('always limits the list to the agency', () => {
    expect(where({})).toMatchObject({ sql: '"candidates"."organization_id" = $1', params: [AGENCY] });
  });

  it('ignores blank search and filters', () => {
    expect(where({ search: ' ', nationality: '', minExperience: '', status: '' })).toEqual(where({}));
  });

  it('combines search, nationality, minimum experience and status', () => {
    const { sql, params } = where({ search: 'ami', nationality: 'Kenyan', minExperience: '3', status: 'available' });
    expect(sql).toBe(
      '("candidates"."organization_id" = $1 and "candidates"."full_name" ilike $2 and lower("candidates"."nationality") = lower($3) and "candidates"."years_of_experience" >= $4 and "candidates"."status" = $5)',
    );
    expect(params).toEqual([AGENCY, '%ami%', 'Kenyan', 3, 'available']);
  });

  it('keeps a minimum of zero years', () => {
    expect(where({ minExperience: '0' }).params).toEqual([AGENCY, 0]);
  });
});

describe('likePattern', () => {
  it('matches the typed text anywhere in the name, wildcards included literally', () => {
    expect(likePattern('ana')).toBe('%ana%');
    expect(likePattern('50%_x')).toBe('%50\\%\\_x%');
  });
});
