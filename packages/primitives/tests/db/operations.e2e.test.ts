// Quickstart V2: operations on a real database (US1, FR-010, SC-003).
import { describe, expect, it } from 'vitest';
import { tenantScope } from '../../src/context.js';
import { note } from '../fixture/notes/server/schema.ts';
import { alice, useFixture } from './fixture-server.ts';

const f = useFixture();

const all = alice.permissions;
const orgA = alice;
const orgB = { userId: 'bob', organizationId: 'org-b', permissions: all };

describe('operations on a real database (quickstart V2)', () => {
  it('creates, then lists, the record in the declared output shape', async () => {
    const created = await f.call('POST', '/api/notes/create-note', orgA, { title: 'First', slug: 'first', secret: 'hunter2' });
    expect(created.status).toBe(200);
    expect(created.body).toMatchObject({ title: 'First', slug: 'first', organizationId: 'org-a', archived: false });
    expect(created.body).not.toHaveProperty('secret');
    const list = await f.call('GET', '/api/notes/list-notes', orgA);
    expect(list.status).toBe(200);
    expect(list.body.items.map((n: { slug: string }) => n.slug)).toEqual(['first']);
    expect(list.body.items[0]).not.toHaveProperty('secret');
  });

  it('serves the operation added for SC-004 (get-note), scoped to the organization', async () => {
    const [first] = (await f.call('GET', '/api/notes/list-notes', orgA)).body.items as { id: string }[];
    const got = await f.call('GET', `/api/notes/get-note?id=${first!.id}`, orgA);
    expect([got.status, got.body.title]).toEqual([200, 'First']);
    expect((await f.call('GET', `/api/notes/get-note?id=${first!.id}`, orgB)).status).toBe(404);
  });

  it('never lets tenant insert or update set id or organizationId, even when the values carry them (FR-005)', async () => {
    const smuggled = { id: '00000000-0000-4000-8000-0000000000aa', organizationId: 'org-b' };
    const created = await f.t.db.transaction((tx) => tenantScope(tx, note, 'org-a').insert({ title: 'Smuggle', slug: 'smuggle', ...smuggled } as never));
    expect(created.organizationId).toBe('org-a');
    expect(created.id).not.toBe(smuggled.id);
    const updated = await f.t.db.transaction((tx) => tenantScope(tx, note, 'org-a').update(created.id, { title: 'Moved?', ...smuggled } as never));
    expect(updated).toMatchObject({ id: created.id, organizationId: 'org-a', title: 'Moved?' });
    const rows = await f.pool().query('select organization_id from notes_note where slug = $1', ['smuggle']);
    expect(rows.rows).toEqual([{ organization_id: 'org-a' }]);
    await f.pool().query("delete from notes_note where slug = 'smuggle'");
  });

  it('keeps organizations apart', async () => {
    expect((await f.call('GET', '/api/notes/list-notes', orgB)).body).toEqual({ items: [] });
  });

  it('redacts the sensitive field in the audit entry of an audited success', async () => {
    const r = await f.pool().query('select operation, user_id, organization_id, subject_id, input from joist_audit_entries');
    expect(r.rows).toHaveLength(1);
    expect(r.rows[0]).toMatchObject({ operation: 'notes.create-note', user_id: 'alice', organization_id: 'org-a', input: { title: 'First', slug: 'first', secret: '[redacted]' } });
    expect(r.rows[0].subject_id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('rejects invalid input with field paths and writes nothing', async () => {
    const before = await f.count('notes_note');
    const r = await f.call('POST', '/api/notes/create-note', orgA, { title: '', slug: 'Bad Slug' });
    expect(r.status).toBe(400);
    expect(r.body.error.issues.map((i: { path: string }) => i.path)).toEqual(['title', 'slug']);
    expect(await f.count('notes_note')).toBe(before);
  });

  it('rejects a page size above the documented maximum', async () => {
    const r = await f.call('GET', '/api/notes/list-notes?limit=101', orgA);
    expect([r.status, r.body.error.issues[0].path]).toEqual([400, 'limit']);
  });

  it('leaves no write and no audit entry when the handler fails after its first write (unique violation → conflict)', async () => {
    const notes = await f.count('notes_note');
    const audits = await f.count('joist_audit_entries');
    const r = await f.call('POST', '/api/notes/import-notes', orgA, { notes: [{ title: 'Second', slug: 'second' }, { title: 'Dup', slug: 'first' }] });
    expect([r.status, r.body.error.code]).toEqual([409, 'conflict']);
    expect(await f.count('notes_note')).toBe(notes);
    expect(await f.count('joist_audit_entries')).toBe(audits);
  });

  it('writes exactly one audit entry for an audited success', async () => {
    const audits = await f.count('joist_audit_entries');
    const r = await f.call('POST', '/api/notes/import-notes', orgA, { notes: [{ title: 'Third', slug: 'third' }] });
    expect([r.status, r.body]).toEqual([200, { imported: 1 }]);
    expect(await f.count('joist_audit_entries')).toBe(audits + 1);
  });

  it('refuses a caller without the permission: 403, no write, no audit', async () => {
    const notes = await f.count('notes_note');
    const audits = await f.count('joist_audit_entries');
    const r = await f.call('POST', '/api/notes/create-note', { userId: 'eve', organizationId: 'org-a', permissions: ['notes.read'] }, { title: 'X', slug: 'x' });
    expect([r.status, r.body.error.code]).toEqual([403, 'forbidden']);
    expect(await f.count('notes_note')).toBe(notes);
    expect(await f.count('joist_audit_entries')).toBe(audits);
    // A signed-out caller (null actor = anonymousActor) is unauthenticated since spec 006 (401).
    expect((await f.call('GET', '/api/notes/list-notes', null)).status).toBe(401);
  });

  it('refuses a tenant read when the caller has no organization', async () => {
    const r = await f.call('GET', '/api/notes/list-notes', { userId: 'carol', organizationId: null, permissions: all });
    expect([r.status, r.body.error.code]).toEqual([403, 'forbidden']);
  });

  it('answers 404 for a missing record', async () => {
    const r = await f.call('POST', '/api/notes/archive-note', orgB, { id: '00000000-0000-4000-8000-000000000000' });
    expect([r.status, r.body.error.code]).toEqual([404, 'not_found']);
  });
});
