// Quickstart V3: events on a real database (US4, option A).
import { describe, expect, it } from 'vitest';
import { alice, useFixture } from './fixture-server.ts';

const f = useFixture();

async function create(title: string, slug: string): Promise<string> {
  const r = await f.call('POST', '/api/notes/create-note', alice, { title, slug });
  expect(r.status).toBe(200);
  return r.body.id as string;
}

describe('events on a real database (quickstart V3)', () => {
  it('runs the archive handler exactly once when the operation succeeds', async () => {
    const id = await create('Keep', 'keep');
    const r = await f.call('POST', '/api/notes/archive-note', alice, { id });
    expect([r.status, r.body.archived]).toEqual([200, true]);
    const rows = await f.pool().query("select kind, note_id, organization_id from notes_activity where kind = 'archived'");
    expect(rows.rows).toEqual([{ kind: 'archived', note_id: id, organization_id: 'org-a' }]);
  });

  it('leaves neither the archive nor the handler write when the handler fails', async () => {
    const id = await create('handler-fails', 'handler-fails');
    const activity = await f.count('notes_activity');
    const audits = await f.count('joist_audit_entries');
    const jobs = await f.count('joist_jobs');
    const r = await f.call('POST', '/api/notes/archive-note', alice, { id });
    expect([r.status, r.body]).toEqual([500, { error: { code: 'internal', message: 'Internal error' } }]);
    const note = await f.pool().query('select archived from notes_note where id = $1', [id]);
    expect(note.rows[0].archived).toBe(false);
    expect(await f.count('notes_activity')).toBe(activity);
    expect(await f.count('joist_audit_entries')).toBe(audits);
    expect(await f.count('joist_jobs')).toBe(jobs);
  });
});
