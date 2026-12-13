// Module invitations, first part (spec 006 T033; FR-009 to FR-011, Story 2; research R8,
// contracts/email.md): create and resend, the send job, list, get, revoke. Written before the module;
// turned green by T034–T036. Emails are captured by the test's `deliver`; jobs run through
// `drainJobs`, so a test sees each job before it runs.
import { createHash } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { drainJobs } from '../../../test/support/jobs.js';
import { newEmail } from '../../../test/support/people.js';
import { PUBLIC_URL } from '../../../test/support/server.js';
import { useServer } from '../../../test/support/setup.js';
import { memberOf as addMember, owner as newOwner, secretOf, signUp, useEmailCapture } from '../../../test/support/team.js';
import type { EmailMessage } from '../../notifications-email/server/public.js';

const env = useServer();
const mail = useEmailCapture();
afterEach(() => vi.restoreAllMocks());

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
const row = async (id: string) =>
  (await env.rows<{ status: string; pending: boolean | null; token_hash: string | null; role: string; days: string }>(
    "select status, pending, token_hash, role, extract(epoch from expires_at - now()) / 86400 as days from invitations_invitation where id = $1",
    [id],
  ))[0];
const jobsFor = async (id: string) => env.rows<{ job: string; payload: unknown; status: string; attempts: number }>("select job, payload, status, attempts from joist_jobs where payload->>'invitationId' = $1 order by created_at", [id]);
const owner = (name?: string, organizationName?: string) => newOwner(env, name, organizationName);
const memberOf = (organizationId: string) => addMember(env, organizationId);
const invite = (cookie: string, email: string, role = 'member') => env.server.call('invitations.create', { email, role }, { cookie });

describe('create and the send job', () => {
  it('saves a pending invitation with no secret yet and enqueues one send job whose payload is only the id', async () => {
    const o = await owner();
    const email = newEmail('Invitee');
    const res = await invite(o.cookie, `  ${email.toUpperCase()} `);
    expect(res.status).toBe(200);
    const { id } = res.body as { id: string };
    expect(await row(id)).toMatchObject({ status: 'pending', pending: true, token_hash: null, role: 'member' });
    expect(Number((await row(id))?.days)).toBeCloseTo(7, 1);
    expect(await env.rows('select email from invitations_invitation where id = $1', [id])).toEqual([{ email: email.toLowerCase() }]);
    const jobs = await jobsFor(id);
    expect(jobs).toEqual([{ job: 'invitations.send', payload: { invitationId: id }, status: 'queued', attempts: 0 }]);
    // Run it now, so the next test's emails are its own.
    await drainJobs(env.t.db);
  });

  it('the job stores a hash and sends one email whose link holds the matching secret, with the names HTML-escaped', async () => {
    const o = await owner('<script>alert(1)</script> & Co', '<b>Evil</b> Org');
    const email = newEmail();
    const { id } = (await invite(o.cookie, email, 'owner')).body as { id: string };
    await drainJobs(env.t.db);
    expect(mail.sent).toHaveLength(1);
    const m = mail.sent[0] as EmailMessage;
    expect(m.to).toBe(email);
    const secret = secretOf(m);
    expect(secret).toMatch(/^[\w-]{43}$/);
    expect(m.text).toContain(`${PUBLIC_URL}/invitations/accept/${secret}`);
    expect(m.html).toContain(`${PUBLIC_URL}/invitations/accept/${secret}`);
    expect((await row(id))?.token_hash).toBe(sha256(secret));
    expect(m.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt; &amp; Co');
    expect(m.html).toContain('&lt;b&gt;Evil&lt;/b&gt; Org');
    expect(m.html).not.toContain('<script>');
    expect(m.html).not.toContain('<b>Evil');
    expect((await jobsFor(id)).map((j) => j.status)).toEqual(['done']);
  });

  it('the email is in the inviter\'s language', async () => {
    const { cookie } = await signUp(env, 'Rana', { organizationName: 'فريق', language: 'ar' });
    await invite(cookie, newEmail());
    await drainJobs(env.t.db);
    expect(mail.sent[0]?.subject).toContain('فريق');
    expect(mail.sent[0]?.text).toMatch(/[؀-ۿ]/);
  });

  it('inviting the same address again resends: the old secret stops at once, the expiry moves, one new job and one new email', async () => {
    const o = await owner();
    const email = newEmail();
    const { id } = (await invite(o.cookie, email)).body as { id: string };
    await drainJobs(env.t.db);
    const oldHash = (await row(id))?.token_hash;
    await env.t.pool.query("update invitations_invitation set expires_at = now() + interval '1 day' where id = $1", [id]);
    const again = await invite(o.cookie, email, 'owner');
    expect(again.body).toEqual({ id });
    expect(await row(id)).toMatchObject({ status: 'pending', token_hash: null, role: 'owner' });
    expect(Number((await row(id))?.days)).toBeCloseTo(7, 1);
    expect((await jobsFor(id)).map((j) => j.status)).toEqual(['done', 'queued']);
    await drainJobs(env.t.db);
    expect(mail.sent).toHaveLength(2);
    const newHash = (await row(id))?.token_hash;
    expect(newHash).toBe(sha256(secretOf(mail.sent[1] as EmailMessage)));
    expect(newHash).not.toBe(oldHash);
    expect(await env.rows("select 1 from invitations_invitation where email = $1 and status = 'pending'", [email])).toHaveLength(1);
  });

  it('the job sends nothing for an invitation that was revoked before it ran', async () => {
    const o = await owner();
    const { id } = (await invite(o.cookie, newEmail())).body as { id: string };
    expect((await env.server.call('invitations.revoke', { id }, { cookie: o.cookie })).status).toBe(204);
    await drainJobs(env.t.db);
    expect(mail.sent).toEqual([]);
    expect((await jobsFor(id)).map((j) => j.status)).toEqual(['done']);
    expect((await row(id))?.token_hash).toBeNull();
  });

  it('a failed send is retried; after the last attempt the job is failed and the invitation is still pending, with no secret kept', async () => {
    const o = await owner();
    mail.deliver = async () => {
      throw new Error('SMTP down');
    };
    const { id } = (await invite(o.cookie, newEmail())).body as { id: string };
    await drainJobs(env.t.db);
    expect(await jobsFor(id)).toEqual([expect.objectContaining({ status: 'failed', attempts: 5 })]);
    expect(await row(id)).toMatchObject({ status: 'pending', token_hash: null });
  });

  it('a send that fails once is retried and sends one email', async () => {
    const o = await owner();
    let tries = 0;
    mail.deliver = async (m) => {
      if (++tries === 1) throw new Error('SMTP hiccup');
      mail.sent.push(m);
    };
    const { id } = (await invite(o.cookie, newEmail())).body as { id: string };
    await drainJobs(env.t.db);
    expect(mail.sent).toHaveLength(1);
    expect((await row(id))?.token_hash).toBe(sha256(secretOf(mail.sent[0] as EmailMessage)));
    expect(await jobsFor(id)).toEqual([expect.objectContaining({ status: 'done', attempts: 2 })]);
  });

  it('inviting an existing member is refused: "This person is already a member.", with no row and no job', async () => {
    const o = await owner();
    const m = await memberOf(o.organizationId);
    const [member] = await env.rows<{ email: string }>('select email from auth_user where id = $1', [m.userId]);
    const res = await invite(o.cookie, (member as { email: string }).email.toUpperCase());
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: { code: 'conflict', message: 'This person is already a member.' } });
    expect(await env.rows('select 1 from invitations_invitation where email = $1', [(member as { email: string }).email])).toEqual([]);
    expect(await env.rows("select 1 from joist_jobs where job = 'invitations.send' and payload->>'invitationId' is null")).toEqual([]);
  });

  it('no job payload, audit row or log line holds a secret', async () => {
    const o = await owner();
    const log = vi.spyOn(console, 'log');
    const error = vi.spyOn(console, 'error');
    const { id } = (await invite(o.cookie, newEmail())).body as { id: string };
    await invite(o.cookie, (await env.rows<{ email: string }>('select email from invitations_invitation where id = $1', [id]))[0]?.email as string);
    await drainJobs(env.t.db);
    const secrets = mail.sent.map(secretOf);
    expect(secrets.length).toBeGreaterThan(0);
    const stored = JSON.stringify(await env.rows('select payload from joist_jobs')) + JSON.stringify(await env.rows('select input from joist_audit_entries'));
    const logged = JSON.stringify([...log.mock.calls, ...error.mock.calls]);
    for (const secret of secrets) {
      expect(stored).not.toContain(secret);
      expect(logged).not.toContain(secret);
    }
  });
});

describe('list, get, revoke', () => {
  it('list shows pending and expired invitations, with limit and offset; revoked ones are not listed', async () => {
    const o = await owner();
    const ids = [];
    for (let i = 0; i < 3; i++) ids.push(((await invite(o.cookie, newEmail())).body as { id: string }).id);
    await env.server.call('invitations.revoke', { id: ids[0] }, { cookie: o.cookie });
    await env.t.pool.query("update invitations_invitation set expires_at = now() - interval '1 minute' where id = $1", [ids[1]]);
    const all = (await env.server.call('invitations.list', {}, { cookie: o.cookie })).body as { invitations: { id: string; status: string; invitedBy: string; role: string }[]; total: number };
    expect(all.total).toBe(2);
    expect(Object.fromEntries(all.invitations.map((i) => [i.id, i.status]))).toEqual({ [ids[1] as string]: 'expired', [ids[2] as string]: 'pending' });
    expect(all.invitations[0]).toMatchObject({ invitedBy: 'Olivia Owner', role: 'member' });
    const page = (await env.server.call('invitations.list', { limit: 1, offset: 1 }, { cookie: o.cookie })).body as { invitations: unknown[]; total: number };
    expect(page.invitations).toHaveLength(1);
    expect(page.total).toBe(2);
    expect((await env.server.call('invitations.list', { limit: 101 }, { cookie: o.cookie })).status).toBe(400);
  });

  it('get shows one invitation of the organization; one of another organization is not found', async () => {
    const o = await owner();
    const other = await owner('Other Owner', 'Other');
    const email = newEmail();
    const { id } = (await invite(o.cookie, email, 'owner')).body as { id: string };
    const res = await env.server.call('invitations.get', { id }, { cookie: o.cookie });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id, email, role: 'owner', status: 'pending', invitedBy: 'Olivia Owner' });
    expect(Object.keys(res.body as object).sort()).toEqual(['email', 'expiresAt', 'id', 'invitedBy', 'role', 'status']);
    expect((await env.server.call('invitations.get', { id }, { cookie: other.cookie })).status).toBe(404);
  });

  it('revoke ends a pending invitation; again is "This invitation is no longer pending."; unknown is not found', async () => {
    const o = await owner();
    const { id } = (await invite(o.cookie, newEmail())).body as { id: string };
    expect((await env.server.call('invitations.revoke', { id }, { cookie: o.cookie })).status).toBe(204);
    expect(await row(id)).toMatchObject({ status: 'revoked', pending: null, token_hash: null });
    const again = await env.server.call('invitations.revoke', { id }, { cookie: o.cookie });
    expect(again.status).toBe(409);
    expect(again.body).toEqual({ error: { code: 'conflict', message: 'This invitation is no longer pending.' } });
    expect((await env.server.call('invitations.revoke', { id: '7f0c1d2e-0000-4000-8000-000000000999' }, { cookie: o.cookie })).status).toBe(404);
  });

  it('revoke racing a resend leaves consistent rows: at most one pending invitation for the address', async () => {
    const o = await owner();
    const email = newEmail();
    const { id } = (await invite(o.cookie, email)).body as { id: string };
    const results = await Promise.all([env.server.call('invitations.revoke', { id }, { cookie: o.cookie }), invite(o.cookie, email)]);
    expect(results.map((r) => r.status).every((s) => s === 200 || s === 204 || s === 409)).toBe(true);
    const rows = await env.rows<{ status: string; pending: boolean | null }>('select status, pending from invitations_invitation where email = $1', [email]);
    expect(rows.filter((r) => r.status === 'pending')).toHaveLength(rows.filter((r) => r.pending === true).length);
    expect(rows.filter((r) => r.status === 'pending').length).toBeLessThanOrEqual(1);
  });

  it('a member is refused create, list, get and revoke as not permitted, and nothing changes', async () => {
    const o = await owner();
    const m = await memberOf(o.organizationId);
    const { id } = (await invite(o.cookie, newEmail())).body as { id: string };
    const before = await env.rows('select * from invitations_invitation order by id');
    expect((await invite(m.cookie, newEmail())).status).toBe(403);
    expect((await env.server.call('invitations.list', {}, { cookie: m.cookie })).status).toBe(403);
    expect((await env.server.call('invitations.get', { id }, { cookie: m.cookie })).status).toBe(403);
    expect((await env.server.call('invitations.revoke', { id }, { cookie: m.cookie })).status).toBe(403);
    expect(await env.rows('select * from invitations_invitation order by id')).toEqual(before);
  });
});
