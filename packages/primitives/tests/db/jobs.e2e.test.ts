// Quickstart V4: jobs on a real database (US5; schedules and back-off are cut C1 and C3).
import { describe, expect, it } from 'vitest';
import { assemble } from '../../src/app.js';
import { JobWorker } from '../../src/queue.js';
import app from '../fixture/app.ts';
import { alice, useFixture } from './fixture-server.ts';

const f = useFixture();
const logs: string[] = [];
const worker = (pollMs = 20) => new JobWorker(assemble(app), f.t.db, { pollMs, retryDelayMs: 50, log: (m) => logs.push(m) });

async function until<T>(read: () => Promise<T>, done: (v: T) => boolean, ms = 15_000): Promise<T> {
  const end = Date.now() + ms;
  for (;;) {
    const v = await read();
    if (done(v) || Date.now() > end) return v;
    await new Promise((r) => setTimeout(r, 50));
  }
}
const jobRows = async (where = 'true') => (await f.pool().query(`select job, status, attempts, last_error, payload from joist_jobs where ${where} order by created_at`)).rows;

describe('jobs on a real database (quickstart V4)', () => {
  it('runs a job enqueued by a successful operation once, as the enqueuing actor', async () => {
    const created = await f.call('POST', '/api/notes/create-note', alice, { title: 'Job', slug: 'job' });
    expect((await f.call('POST', '/api/notes/archive-note', alice, { id: created.body.id })).status).toBe(200);
    expect(await jobRows()).toEqual([{ job: 'notes.reindex', status: 'queued', attempts: 0, last_error: null, payload: { noteId: created.body.id } }]);
    const w = worker();
    w.start();
    const rows = await until(() => jobRows(), (r) => r.every((j) => j.status === 'done'));
    await w.stop();
    expect(rows).toEqual([{ job: 'notes.reindex', status: 'done', attempts: 1, last_error: null, payload: { noteId: created.body.id } }]);
    const reindexed = await f.pool().query("select note_id, organization_id from notes_activity where kind = 'reindexed'");
    expect(reindexed.rows).toEqual([{ note_id: created.body.id, organization_id: 'org-a' }]);
  });

  it('leaves no job row when the operation fails after enqueuing', async () => {
    const created = await f.call('POST', '/api/notes/create-note', alice, { title: 'handler-fails', slug: 'hf' });
    const before = await f.count('joist_jobs');
    expect((await f.call('POST', '/api/notes/archive-note', alice, { id: created.body.id })).status).toBe(500);
    expect(await f.count('joist_jobs')).toBe(before);
  });

  it('retries a job that always fails, then records it as failed with its error', async () => {
    await f.pool().query(`insert into joist_jobs (job, payload, max_attempts) values ('notes.always-fails', '{"reason":"test"}', 2)`);
    const w = worker();
    w.start();
    const rows = await until(() => jobRows("job = 'notes.always-fails'"), (r) => r[0]?.status === 'failed');
    await w.stop();
    expect(rows).toEqual([{ job: 'notes.always-fails', status: 'failed', attempts: 2, last_error: 'always fails: test', payload: { reason: 'test' } }]);
  });

  it('fails an invalid payload at once, with no retry', async () => {
    await f.pool().query(`insert into joist_jobs (job, payload) values ('notes.reindex', '{"noteId":42}')`);
    const w = worker();
    expect(await w.runOnce()).toBe(true);
    const [row] = await jobRows("job = 'notes.reindex' and status <> 'done'");
    expect(row).toMatchObject({ status: 'failed', attempts: 1 });
    expect(row.last_error).toMatch(/^invalid payload: noteId: /);
    expect(await w.runOnce()).toBe(false);
  });

  it('never lets two workers run the same job', async () => {
    await f.pool().query('delete from joist_jobs');
    await f.pool().query("delete from notes_activity where kind = 'reindexed'");
    const ids = Array.from({ length: 30 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`);
    for (const id of ids) {
      await f.pool().query(`insert into joist_jobs (job, payload, actor) values ('notes.reindex', $1, $2)`, [{ noteId: id }, { userId: 'alice', organizationId: 'org-a', permissions: [] }]);
    }
    const a = worker(5);
    const b = worker(5);
    a.start();
    b.start();
    const rows = await until(() => jobRows(), (r) => r.every((j) => j.status === 'done'));
    await Promise.all([a.stop(), b.stop()]);
    expect(rows.map((r) => [r.status, r.attempts])).toEqual(ids.map(() => ['done', 1]));
    const done = await f.pool().query<{ note_id: string; n: number }>("select note_id, count(*)::int as n from notes_activity where kind = 'reindexed' group by note_id order by note_id");
    expect(done.rows).toEqual(ids.map((id) => ({ note_id: id, n: 1 })));
  });
});
