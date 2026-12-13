import { describe, expect, it } from 'vitest';
import { api } from './api.js';
import { openApiDocument } from './openapi.js';
import { BulkStatusInput, CandidateInput, CandidateQuery, isSelectable, SignUpInput, splitLanguages } from './schemas.js';

const amina = { fullName: 'Amina Wanjiru', nationality: 'Kenyan', age: 29, yearsOfExperience: 6, languages: ['English', 'Swahili'], monthlySalary: 1500 };

describe('accounts', () => {
  it('normalizes emails and requires an 8-character password on sign-up', () => {
    const ok = SignUpInput.parse({ name: ' Sara ', email: ' Sara@Example.ORG ', password: 'long-enough', organizationName: 'Agency' });
    expect(ok).toMatchObject({ name: 'Sara', email: 'sara@example.org' });
    expect(SignUpInput.safeParse({ name: 'S', email: 's@e.org', password: 'short', organizationName: 'X' }).success).toBe(false);
  });
});

describe('candidate input', () => {
  it('accepts a complete candidate', () => {
    expect(CandidateInput.parse(amina)).toEqual(amina);
  });

  it('requires every field', () => {
    for (const field of Object.keys(amina)) {
      const { [field]: _left, ...rest } = amina as Record<string, unknown>;
      expect(CandidateInput.safeParse(rest).success, field).toBe(false);
    }
    expect(CandidateInput.safeParse({ ...amina, fullName: '  ' }).success).toBe(false);
    expect(CandidateInput.safeParse({ ...amina, languages: [] }).success).toBe(false);
  });

  it('keeps age, experience and salary in sensible whole-number ranges', () => {
    const valid = (patch: Partial<typeof amina>) => CandidateInput.safeParse({ ...amina, ...patch }).success;
    expect(valid({ age: 18 })).toBe(true);
    expect(valid({ age: 17 })).toBe(false);
    expect(valid({ age: 71 })).toBe(false);
    expect(valid({ age: 30.5 })).toBe(false);
    expect(valid({ yearsOfExperience: 0 })).toBe(true);
    expect(valid({ yearsOfExperience: -1 })).toBe(false);
    expect(valid({ yearsOfExperience: 51 })).toBe(false);
    expect(valid({ monthlySalary: 0 })).toBe(false);
    expect(valid({ monthlySalary: 1_000_001 })).toBe(false);
  });

  it('reads the Languages field as a list without repeats', () => {
    expect(splitLanguages(' Arabic, English ,, Tagalog ')).toEqual(['Arabic', 'English', 'Tagalog']);
    expect(splitLanguages('العربية، الإنجليزية')).toEqual(['العربية', 'الإنجليزية']);
    expect(CandidateInput.parse({ ...amina, languages: ['English', 'english', 'Swahili'] }).languages).toEqual(['English', 'Swahili']);
  });
});

describe('candidate query', () => {
  it('treats blank search and filters as absent', () => {
    expect(CandidateQuery.parse({ search: '  ', nationality: '', minExperience: '', status: '' })).toEqual({
      search: undefined,
      nationality: undefined,
      minExperience: undefined,
      status: undefined,
    });
    expect(CandidateQuery.parse({})).toEqual({ search: undefined, nationality: undefined, minExperience: undefined, status: undefined });
  });

  it('reads query-string values', () => {
    expect(CandidateQuery.parse({ search: ' ami ', nationality: ' Kenyan ', minExperience: '3', status: 'reserved' })).toEqual({
      search: 'ami',
      nationality: 'Kenyan',
      minExperience: 3,
      status: 'reserved',
    });
  });

  it('rejects an unknown status or a negative minimum', () => {
    expect(CandidateQuery.safeParse({ status: 'placed' }).success).toBe(false);
    expect(CandidateQuery.safeParse({ minExperience: '-1' }).success).toBe(false);
    expect(CandidateQuery.safeParse({ minExperience: 'many' }).success).toBe(false);
  });
});

describe('bulk actions', () => {
  it('only set Available or Reserved, and Hired candidates cannot be selected', () => {
    const id = '7d3c8f8e-2a43-4f7c-9a55-0c1f4f6a3b21';
    expect(BulkStatusInput.safeParse({ ids: [id], status: 'reserved' }).success).toBe(true);
    expect(BulkStatusInput.safeParse({ ids: [id], status: 'hired' }).success).toBe(false);
    expect(BulkStatusInput.safeParse({ ids: [], status: 'available' }).success).toBe(false);
    expect(isSelectable('available')).toBe(true);
    expect(isSelectable('reserved')).toBe(true);
    expect(isSelectable('hired')).toBe(false);
  });
});

describe('OpenAPI document', () => {
  it('describes every operation once, with the right success status', () => {
    const doc = openApiDocument() as { paths: Record<string, Record<string, { operationId: string; responses: Record<string, unknown> }>> };
    const ids = Object.values(doc.paths).flatMap((methods) => Object.values(methods).map((m) => m.operationId));
    expect(ids.sort()).toEqual(Object.keys(api).sort());
    expect(Object.keys(doc.paths['/api/candidates']!.post!.responses)).toContain('201');
    expect(Object.keys(doc.paths['/api/candidates/{id}/hire']!.post!.responses)).toContain('200');
    expect(Object.keys(doc.paths['/api/auth/signout']!.post!.responses)).toContain('204');
  });
});
