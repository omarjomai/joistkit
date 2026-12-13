// Preview and accept (spec 006 T038; FR-012, FR-013, FR-016, Story 3; research R8). Written before
// the operations; turned green by T039. The secret comes from the captured email, as a person's
// would.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { drainJobs } from '../../../test/support/jobs.js';
import { newEmail } from '../../../test/support/people.js';
import { useServer } from '../../../test/support/setup.js';
import { owner, secretOf, signUp, useEmailCapture, type Person } from '../../../test/support/team.js';

const env = useServer();
const mail = useEmailCapture();
afterEach(() => vi.restoreAllMocks());

/** An owner invites an address; the email is sent; returns the invitation's id and the secret. */
async function invited(o: Person, email = newEmail(), role: 'owner' | 'member' = 'member') {
  const { id } = (await env.server.call('invitations.create', { email, role }, { cookie: o.cookie })).body as { id: string };
  await drainJobs(env.t.db);
  const message = mail.sent.filter((m) => m.to === email).at(-1);
  return { id, email, secret: secretOf(message as NonNullable<typeof message>) };
}
const preview = (secret: string, cookie?: string) => env.server.call('invitations.preview', { id: secret }, { cookie });
const accept = (secret: string, cookie: string) => env.server.call('invitations.accept', { id: secret }, { cookie });
const membership = (organizationId: string, userId: string) => env.rows<{ role: string }>('select role from members_roles_membership where organization_id = $1 and user_id = $2', [organizationId, userId]);
const conflict = (message: string) => ({ status: 409, body: { error: { code: 'conflict', message } } });
const answer = (r: { status: number; body: unknown }) => ({ status: r.status, body: r.body });

describe('preview', () => {
  it('shows who invites, to what, with which role, the state, and whether the signed-in person is the invitee', async () => {
    const o = await owner(env, 'Olivia Owner', 'Blue Desk');
    const inv = await invited(o, undefined, 'owner');
    const expected = { organizationName: 'Blue Desk', inviterName: 'Olivia Owner', email: inv.email, role: 'owner', state: 'pending' };
    expect((await preview(inv.secret)).body).toEqual({ ...expected, signedInAsInvitee: null });
    const invitee = await signUp(env, 'Sam', { email: inv.email });
    expect((await preview(inv.secret, invitee.cookie)).body).toEqual({ ...expected, signedInAsInvitee: true });
    expect((await preview(inv.secret, o.cookie)).body).toEqual({ ...expected, signedInAsInvitee: false });
  });

  it('shows expired, revoked and accepted', async () => {
    const o = await owner(env);
    const expired = await invited(o);
    await env.t.pool.query("update invitations_invitation set expires_at = now() - interval '1 second' where id = $1", [expired.id]);
    expect((await preview(expired.secret)).body).toMatchObject({ state: 'expired' });
    const revoked = await invited(o);
    await env.server.call('invitations.revoke', { id: revoked.id }, { cookie: o.cookie });
    expect((await preview(revoked.secret)).body).toMatchObject({ state: 'revoked' });
    const done = await invited(o);
    const invitee = await signUp(env, 'Sam', { email: done.email });
    expect((await accept(done.secret, invitee.cookie)).status).toBe(200);
    expect((await preview(done.secret)).body).toMatchObject({ state: 'accepted' });
  });

  it('an unknown secret, and an invitation\'s id in place of its secret, are not found', async () => {
    const o = await owner(env);
    const inv = await invited(o);
    expect((await preview('not-a-secret-at-all')).status).toBe(404);
    expect((await preview(inv.id)).status).toBe(404);
  });

  it('an old link stops working after a resend', async () => {
    const o = await owner(env);
    const first = await invited(o);
    const second = await invited(o, first.email);
    expect(second.id).toBe(first.id);
    expect((await preview(first.secret)).status).toBe(404);
    expect((await preview(second.secret)).status).toBe(200);
  });
});

describe('accept', () => {
  it('a signed-in person with the invited email joins with the invited role; the answer names the organization', async () => {
    const o = await owner(env);
    const inv = await invited(o, undefined, 'owner');
    const invitee = await signUp(env, 'Sam', { email: inv.email });
    const res = await accept(inv.secret, invitee.cookie);
    expect(answer(res)).toEqual({ status: 200, body: { id: inv.id, organizationId: o.organizationId } });
    expect(await membership(o.organizationId, invitee.userId)).toEqual([{ role: 'owner' }]);
    expect((await env.rows('select status from invitations_invitation where id = $1', [inv.id]))[0]).toEqual({ status: 'accepted' });
  });

  it('accepting twice returns the same result and keeps one membership (idempotent)', async () => {
    const o = await owner(env);
    const inv = await invited(o);
    const invitee = await signUp(env, 'Sam', { email: inv.email });
    const first = answer(await accept(inv.secret, invitee.cookie));
    const second = answer(await accept(inv.secret, invitee.cookie));
    expect(second).toEqual(first);
    expect(await membership(o.organizationId, invitee.userId)).toHaveLength(1);
  });

  it('signed out, accept answers 401 and changes nothing', async () => {
    const o = await owner(env);
    const inv = await invited(o);
    expect((await env.server.call('invitations.accept', { id: inv.secret })).status).toBe(401);
    expect((await env.rows('select status from invitations_invitation where id = $1', [inv.id]))[0]).toEqual({ status: 'pending' });
  });

  it('expired (at and after the expiry time), revoked, and accepted by someone else are refused with their message, and nothing changes', async () => {
    const o = await owner(env);
    const atExpiry = await invited(o);
    const sam = await signUp(env, 'Sam', { email: atExpiry.email });
    await env.t.pool.query('update invitations_invitation set expires_at = now() where id = $1', [atExpiry.id]);
    expect(answer(await accept(atExpiry.secret, sam.cookie))).toEqual(conflict('This invitation has expired.'));
    await env.t.pool.query("update invitations_invitation set expires_at = now() - interval '1 day' where id = $1", [atExpiry.id]);
    expect(answer(await accept(atExpiry.secret, sam.cookie))).toEqual(conflict('This invitation has expired.'));
    expect(await membership(o.organizationId, sam.userId)).toEqual([]);

    const revoked = await invited(o);
    const rita = await signUp(env, 'Rita', { email: revoked.email });
    await env.server.call('invitations.revoke', { id: revoked.id }, { cookie: o.cookie });
    expect(answer(await accept(revoked.secret, rita.cookie))).toEqual(conflict('This invitation was revoked.'));
    expect(await membership(o.organizationId, rita.userId)).toEqual([]);

    const taken = await invited(o);
    const first = await signUp(env, 'First', { email: taken.email });
    expect((await accept(taken.secret, first.cookie)).status).toBe(200);
    // Someone else holding the same link, signed in with an address of their own.
    const other = await signUp(env, 'Other');
    expect(answer(await accept(taken.secret, other.cookie))).toEqual(conflict('This invitation was accepted by someone else.'));
  });

  it('a person signed in with another email is refused: "This invitation is for another email address. Sign in with that address."', async () => {
    const o = await owner(env);
    const inv = await invited(o);
    const stranger = await signUp(env, 'Stranger');
    expect(answer(await accept(inv.secret, stranger.cookie))).toEqual(conflict('This invitation is for another email address. Sign in with that address.'));
    expect(await membership(o.organizationId, stranger.userId)).toEqual([]);
    expect((await env.rows('select status from invitations_invitation where id = $1', [inv.id]))[0]).toEqual({ status: 'pending' });
  });

  it("an existing member's accept keeps one membership and its role", async () => {
    const o = await owner(env);
    const m = await signUp(env, 'Mia');
    await env.t.pool.query("insert into members_roles_membership (organization_id, user_id, role) values ($1, $2, 'member')", [o.organizationId, m.userId]);
    const { id } = (await env.server.call('invitations.create', { email: newEmail(), role: 'owner' }, { cookie: o.cookie })).body as { id: string };
    // Invited before they joined: the invitation is for their address.
    await env.t.pool.query('update invitations_invitation set email = $1 where id = $2', [m.email, id]);
    await drainJobs(env.t.db);
    const secret = secretOf(mail.sent.filter((x) => x.to === m.email).at(-1) as NonNullable<(typeof mail.sent)[number]>);
    expect((await accept(secret, m.cookie)).status).toBe(200);
    expect(await membership(o.organizationId, m.userId)).toEqual([{ role: 'member' }]);
  });

  it('an unknown secret is not found', async () => {
    const someone = await signUp(env, 'Someone');
    expect((await accept('not-a-secret-at-all', someone.cookie)).status).toBe(404);
  });

  it('accept racing a revoke ends in exactly one of the two', async () => {
    const o = await owner(env);
    const inv = await invited(o);
    const invitee = await signUp(env, 'Sam', { email: inv.email });
    const [accepted, revoked] = await Promise.all([accept(inv.secret, invitee.cookie), env.server.call('invitations.revoke', { id: inv.id }, { cookie: o.cookie })]);
    const acceptWon = accepted.status === 200;
    const revokeWon = revoked.status === 204;
    expect(acceptWon !== revokeWon).toBe(true);
    const [row] = await env.rows<{ status: string }>('select status from invitations_invitation where id = $1', [inv.id]);
    expect(row?.status).toBe(acceptWon ? 'accepted' : 'revoked');
    expect(await membership(o.organizationId, invitee.userId)).toHaveLength(acceptWon ? 1 : 0);
  });

  it('the accept audit entry redacts the secret, names the invitation as subject and records the joined organization', async () => {
    const o = await owner(env);
    const inv = await invited(o);
    const invitee = await signUp(env, 'Sam', { email: inv.email });
    await accept(inv.secret, invitee.cookie);
    const audit = await env.rows<{ user_id: string; organization_id: string; subject_id: string; input: unknown }>(
      "select user_id, organization_id, subject_id, input from joist_audit_entries where operation = 'invitations.accept' and user_id = $1",
      [invitee.userId],
    );
    expect(audit).toEqual([{ user_id: invitee.userId, organization_id: o.organizationId, subject_id: inv.id, input: { id: '[redacted]' } }]);
    expect(JSON.stringify(await env.rows('select input, subject_id from joist_audit_entries'))).not.toContain(inv.secret);
  });
});
