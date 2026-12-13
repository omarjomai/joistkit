// Members (spec 006 T048; Story 5, FR-007, FR-008; research R7): list and view, remove, leave, and
// the last-owner rule in the operations, also under two concurrent requests. Changing a role was cut
// at the size checkpoint. Written before the operations; turned green by T049.
import { describe, expect, it } from 'vitest';
import { useServer } from '../../../test/support/setup.js';
import { owner, signUp, type Person } from '../../../test/support/team.js';

const env = useServer();

/** A person who belongs to the organization with the role (added directly). */
async function join(o: Person, role: 'owner' | 'member', name = 'Joined') {
  const p = await signUp(env, name);
  await env.t.pool.query('insert into members_roles_membership (organization_id, user_id, role) values ($1, $2, $3)', [o.organizationId, p.userId, role]);
  return { ...p, organizationId: o.organizationId };
}
const call = (name: string, input: Record<string, unknown>, who: Person) => env.server.call(name, input, { cookie: who.cookie });
const rolesOf = async (organizationId: string) =>
  (await env.rows<{ user_id: string; role: string }>('select user_id, role from members_roles_membership where organization_id = $1 order by user_id', [organizationId])).map((r) => `${r.user_id}:${r.role}`);
const lastOwner = { status: 409, body: { error: { code: 'conflict', message: 'An organization must keep at least one owner.' } } };
const answer = (r: { status: number; body: unknown }) => ({ status: r.status, body: r.body });

describe('list and view', () => {
  it('owner and member see the members, with paging', async () => {
    const o = await owner(env, 'Olivia Owner', 'Members Org');
    const m = await join(o, 'member', 'Mark Member');
    await join(o, 'member', 'Third');
    for (const who of [o, m]) {
      const all = (await call('members-roles.list', {}, who)).body as { members: { id: string; name: string; email: string; role: string; joinedAt: string }[]; total: number };
      expect(all.total).toBe(3);
      expect(all.members.map((x) => x.name)).toEqual(['Olivia Owner', 'Mark Member', 'Third']);
      expect(all.members[0]).toMatchObject({ id: o.userId, email: o.email, role: 'owner' });
      const page = (await call('members-roles.list', { limit: 1, offset: 1 }, who)).body as { members: { name: string }[]; total: number };
      expect(page).toMatchObject({ total: 3, members: [{ name: 'Mark Member' }] });
    }
  });

  it('get shows one member; a person of another organization is not found', async () => {
    const o = await owner(env);
    const m = await join(o, 'member', 'Mark Member');
    const stranger = await owner(env, 'Stranger', 'Elsewhere');
    expect((await call('members-roles.get', { id: m.userId }, o)).body).toMatchObject({ id: m.userId, name: 'Mark Member', email: m.email, role: 'member' });
    expect((await call('members-roles.get', { id: o.userId }, m)).body).toMatchObject({ id: o.userId, role: 'owner' });
    expect((await call('members-roles.get', { id: stranger.userId }, o)).status).toBe(404);
  });
});

describe('remove and leave', () => {
  it('the owner removes a member; the removed person loses access at their next request', async () => {
    const o = await owner(env);
    const m = await join(o, 'member');
    expect((await call('members-roles.list', {}, m)).status).toBe(200);
    expect(answer(await call('members-roles.remove', { userId: m.userId }, o))).toEqual({ status: 200, body: { id: m.userId } });
    expect(await rolesOf(o.organizationId)).toEqual([`${o.userId}:owner`]);
    expect((await call('members-roles.list', {}, m)).status).toBe(403);
  });

  it('a member cannot remove anyone; a person of another organization is not found', async () => {
    const o = await owner(env);
    const m = await join(o, 'member');
    const stranger = await owner(env, 'Stranger', 'Elsewhere');
    const before = await rolesOf(o.organizationId);
    expect((await call('members-roles.remove', { userId: o.userId }, m)).status).toBe(403);
    expect((await call('members-roles.remove', { userId: stranger.userId }, o)).status).toBe(404);
    expect(await rolesOf(o.organizationId)).toEqual(before);
    expect(await rolesOf(stranger.organizationId)).toEqual([`${stranger.userId}:owner`]);
  });

  it('a member leaves', async () => {
    const o = await owner(env);
    const m = await join(o, 'member');
    expect(answer(await call('members-roles.leave', {}, m))).toEqual({ status: 200, body: { id: m.userId } });
    expect(await rolesOf(o.organizationId)).toEqual([`${o.userId}:owner`]);
  });

  it('the last owner cannot be removed or leave: "An organization must keep at least one owner."', async () => {
    const o = await owner(env);
    const m = await join(o, 'member');
    expect(answer(await call('members-roles.leave', {}, o))).toEqual(lastOwner);
    expect(answer(await call('members-roles.remove', { userId: o.userId }, o))).toEqual(lastOwner);
    expect(await rolesOf(o.organizationId)).toEqual([`${o.userId}:owner`, `${m.userId}:member`].sort());
  });

  it('with two owners, one may remove the other or leave', async () => {
    const o = await owner(env);
    const second = await join(o, 'owner', 'Second Owner');
    expect((await call('members-roles.remove', { userId: second.userId }, o)).status).toBe(200);
    const third = await join(o, 'owner', 'Third Owner');
    expect((await call('members-roles.leave', {}, o)).status).toBe(200);
    expect(await rolesOf(o.organizationId)).toEqual([`${third.userId}:owner`]);
  });

  it.each([
    ['remove each other', (a: Person, b: Person) => [call('members-roles.remove', { userId: b.userId }, a), call('members-roles.remove', { userId: a.userId }, b)]],
    ['both leave', (a: Person, b: Person) => [call('members-roles.leave', {}, a), call('members-roles.leave', {}, b)]],
  ] as const)('two owners who %s at the same moment: one change holds, the other is refused, an owner is left', async (_what, both) => {
    const a = await owner(env);
    const b = await join(a, 'owner', 'Owner B');
    // Both callers are owners when their requests start; a third connection holds the owner rows'
    // lock until both requests wait for it, so they meet at the operations' lock (research R7).
    expect((await call('members-roles.mine', {}, a)).status).toBe(200);
    expect((await call('members-roles.mine', {}, b)).status).toBe(200);
    const blocker = await env.t.pool.connect();
    await blocker.query('begin');
    await blocker.query("select 1 from members_roles_membership where organization_id = $1 and role = 'owner' for update", [a.organizationId]);
    const pending = Promise.all(both(a, b));
    for (let i = 0; i < 200; i++) {
      const [w] = await env.rows<{ n: number }>("select count(*)::int as n from pg_stat_activity where wait_event_type = 'Lock' and datname = current_database()");
      if ((w?.n ?? 0) >= 2) break;
      await new Promise((r) => setTimeout(r, 25));
    }
    await blocker.query('commit');
    blocker.release();
    const results = await pending;
    expect(results.map((r) => answer(r))).toContainEqual(lastOwner);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await rolesOf(a.organizationId)).toHaveLength(1);
  });

  it('remove and leave record the member as the audit subject', async () => {
    const o = await owner(env);
    const m1 = await join(o, 'member', 'Removed');
    const m2 = await join(o, 'member', 'Leaver');
    await call('members-roles.remove', { userId: m1.userId }, o);
    await call('members-roles.leave', {}, m2);
    const audit = await env.rows<{ operation: string; user_id: string; organization_id: string; subject_id: string }>(
      "select operation, user_id, organization_id, subject_id from joist_audit_entries where operation in ('members-roles.remove', 'members-roles.leave') and organization_id = $1 order by operation",
      [o.organizationId],
    );
    expect(audit).toEqual([
      { operation: 'members-roles.leave', user_id: m2.userId, organization_id: o.organizationId, subject_id: m2.userId },
      { operation: 'members-roles.remove', user_id: o.userId, organization_id: o.organizationId, subject_id: m1.userId },
    ]);
  });
});
