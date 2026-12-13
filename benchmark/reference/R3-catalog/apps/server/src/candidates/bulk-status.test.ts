import { describe, expect, it } from 'vitest';
import { planBulkStatus, type StatusRow } from './bulk-status.js';

const rows: StatusRow[] = [
  { id: 'a', status: 'available' },
  { id: 'b', status: 'reserved' },
  { id: 'c', status: 'hired' },
];

describe('planBulkStatus', () => {
  it('changes Available and Reserved candidates and skips Hired ones', () => {
    expect(planBulkStatus(rows, ['a', 'b', 'c'])).toEqual({ update: ['a', 'b'], skipped: ['c'], missing: [] });
  });

  it('skips a candidate hired after it was selected', () => {
    const afterHire: StatusRow[] = rows.map((row) => (row.id === 'b' ? { ...row, status: 'hired' } : row));
    expect(planBulkStatus(afterHire, ['a', 'b'])).toEqual({ update: ['a'], skipped: ['b'], missing: [] });
  });

  it('counts repeated ids once', () => {
    expect(planBulkStatus(rows, ['a', 'a', 'c', 'c'])).toEqual({ update: ['a'], skipped: ['c'], missing: [] });
  });

  it('lists ids the agency does not have as missing, so the request is refused as Not found', () => {
    expect(planBulkStatus(rows, ['a', 'other-agency', 'other-agency']).missing).toEqual(['other-agency']);
    expect(planBulkStatus([], ['other-agency'])).toEqual({ update: [], skipped: [], missing: ['other-agency'] });
  });

  it('has nothing to do when every selected candidate is hired', () => {
    expect(planBulkStatus(rows, ['c'])).toEqual({ update: [], skipped: ['c'], missing: [] });
  });
});
