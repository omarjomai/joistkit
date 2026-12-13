import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startDatabase, type TestDatabase } from './pg.ts';

let t: TestDatabase;
beforeAll(async () => {
  t = await startDatabase();
});
afterAll(async () => {
  await t?.stop();
});

describe('test database (T018)', () => {
  it('starts the pinned image and applies the runtime migration', async () => {
    const { rows } = await t.pool.query<{ table_name: string }>(
      "select table_name from information_schema.tables where table_schema = 'public' order by table_name",
    );
    expect(rows.map((r) => r.table_name)).toEqual(['joist_audit_entries', 'joist_jobs']);
    const idx = await t.pool.query<{ indexname: string }>("select indexname from pg_indexes where tablename like 'joist_%' and indexname like '%_idx' order by indexname");
    expect(idx.rows.map((r) => r.indexname)).toEqual(['joist_audit_entries_organization_id_idx', 'joist_jobs_status_run_at_idx']);
    const version = await t.pool.query<{ v: string }>("select current_setting('server_version') as v");
    expect(version.rows[0]?.v).toMatch(/^17\./);
  });
});
