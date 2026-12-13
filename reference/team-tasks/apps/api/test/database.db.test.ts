// The app's migrations apply on the pinned PostgreSQL (spec 006 T021): the module tests build on it.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startDatabase, type TestDatabase } from './support/database.js';

let t: TestDatabase;
beforeAll(async () => {
  t = await startDatabase();
});
afterAll(async () => t?.stop());

describe('the test database', () => {
  it('has every migration applied, with the runtime tables of the primitives', async () => {
    const { rows } = await t.pool.query<{ name: string }>("select table_name as name from information_schema.tables where table_schema = 'public' order by 1");
    expect(rows.map((r) => r.name)).toEqual(expect.arrayContaining(['joist_audit_entries', 'joist_jobs']));
  });
});
