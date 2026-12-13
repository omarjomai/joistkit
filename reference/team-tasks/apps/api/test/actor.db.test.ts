// The actor resolver through HTTP with real cookies (spec 006 T024; FR-005, FR-006; research R3).
// The isolation suite calls operations with fixed actors, so the organization a request acts in is
// proved here. Written before the resolver; turned green by T028–T029.
import { describe, expect, it } from 'vitest';
import { roles } from '../src/roles.js';
import { newEmail, newPassword } from './support/people.js';
import { useServer } from './support/setup.js';

const env = useServer();

interface Mine {
  organizations: { id: string; name: string; role: string }[];
  activeOrganizationId: string | null;
  permissions: string[];
}

/** Signs up a person with an organization; returns the ids and the session cookie. */
async function person(organizationName: string) {
  const res = await env.server.call('auth.sign-up', { name: 'Test person', email: newEmail(), password: newPassword(), language: 'en', organizationName });
  expect(res.status).toBe(200);
  const body = res.body as { id: string; organizationId: string };
  return { userId: body.id, organizationId: body.organizationId, cookie: res.cookie as string };
}
const mine = async (cookie: string) => {
  const res = await env.server.call('members-roles.mine', {}, { cookie });
  expect(res.status).toBe(200);
  return res.body as Mine;
};
const sorted = (list: readonly string[]) => [...list].sort();

describe('the actor of a request', () => {
  it('a valid cookie acts as the person in the session organization, with that role permissions', async () => {
    const p = await person('One');
    const m = await mine(p.cookie);
    expect(m.activeOrganizationId).toBe(p.organizationId);
    expect(m.organizations).toEqual([{ id: p.organizationId, name: 'One', role: 'owner' }]);
    expect(sorted(m.permissions)).toEqual(sorted(roles.owner));
    const org = await env.server.call('organizations.get', { id: p.organizationId }, { cookie: p.cookie });
    expect(org.status).toBe(200);
    expect(org.body).toMatchObject({ id: p.organizationId, name: 'One' });
  });

  it('no cookie is signed out: a signed-in operation answers 401 and auth.me has no user', async () => {
    expect((await env.server.call('members-roles.mine')).status).toBe(401);
    expect((await env.server.call('auth.me')).body).toEqual({ user: null });
  });

  it('a request renews a session with under 15 days left; 400 days after sign-in the cookie is signed out', async () => {
    const p = await person('Renewed');
    await env.t.pool.query("update auth_session set expires_at = now() + interval '10 days' where user_id = $1", [p.userId]);
    expect((await env.server.call('auth.me', {}, { cookie: p.cookie })).body).toMatchObject({ user: { id: p.userId } });
    const [row] = (await env.t.pool.query("select extract(epoch from expires_at - now()) / 86400 as days from auth_session where user_id = $1", [p.userId])).rows as { days: string }[];
    expect(Number(row?.days)).toBeCloseTo(30, 1);
    await env.t.pool.query("update auth_session set created_at = now() - interval '400 days' where user_id = $1", [p.userId]);
    expect((await env.server.call('auth.me', {}, { cookie: p.cookie })).body).toEqual({ user: null });
    expect((await env.t.pool.query('select 1 from auth_session where user_id = $1', [p.userId])).rows).toEqual([]);
  });

  it('switching to an organization the person belongs to makes the next request act there', async () => {
    const p = await person('Home');
    const other = await person('Other');
    await env.t.pool.query("insert into members_roles_membership (organization_id, user_id, role, joined_at) values ($1, $2, 'member', now())", [other.organizationId, p.userId]);
    expect((await env.server.call('auth.switch-organization', { organizationId: other.organizationId }, { cookie: p.cookie })).status).toBe(204);
    const m = await mine(p.cookie);
    expect(m.activeOrganizationId).toBe(other.organizationId);
    expect(sorted(m.permissions)).toEqual(sorted(roles.member));
    expect((await env.server.call('organizations.get', { id: other.organizationId }, { cookie: p.cookie })).status).toBe(200);
    expect((await env.server.call('organizations.get', { id: p.organizationId }, { cookie: p.cookie })).status).toBe(404);
  });

  it('switching to an organization the person does not belong to grants nothing: the next request acts in no organization, the one after is back in their own', async () => {
    const p = await person('Mine');
    const stranger = await person('Not mine');
    expect((await env.server.call('auth.switch-organization', { organizationId: stranger.organizationId }, { cookie: p.cookie })).status).toBe(204);
    const m = await mine(p.cookie);
    expect(m.activeOrganizationId).toBeNull();
    expect(m.permissions).toEqual([]);
    expect(m.organizations.map((o) => o.id)).toEqual([p.organizationId]);
    expect((await env.server.call('organizations.get', { id: stranger.organizationId }, { cookie: p.cookie })).status).toBe(404);
    expect((await mine(p.cookie)).activeOrganizationId).toBe(p.organizationId);
  });

  it("a removed member's next request acts in no organization, and the request after falls back to another of their organizations", async () => {
    const p = await person('Stays');
    const other = await person('Removes');
    await env.t.pool.query("insert into members_roles_membership (organization_id, user_id, role, joined_at) values ($1, $2, 'member', now())", [other.organizationId, p.userId]);
    await env.server.call('auth.switch-organization', { organizationId: other.organizationId }, { cookie: p.cookie });
    expect((await mine(p.cookie)).activeOrganizationId).toBe(other.organizationId);
    await env.t.pool.query('delete from members_roles_membership where organization_id = $1 and user_id = $2', [other.organizationId, p.userId]);
    // The first request after the removal acts in no organization: not the old one, and not the
    // person's other one either.
    expect((await env.server.call('organizations.get', { id: p.organizationId }, { cookie: p.cookie })).status).toBe(404);
    expect((await mine(p.cookie)).activeOrganizationId).toBe(p.organizationId);
    // Removed again, the first request's permissions are none.
    await env.server.call('auth.switch-organization', { organizationId: other.organizationId }, { cookie: p.cookie });
    const removed = await mine(p.cookie);
    expect(removed.activeOrganizationId).toBeNull();
    expect(removed.permissions).toEqual([]);
  });

  it('a person with no organization acts in none, with no permissions', async () => {
    const res = await env.server.call('auth.sign-up', { name: 'Alone', email: newEmail(), password: newPassword(), language: 'ar' });
    const m = await mine(res.cookie as string);
    expect(m).toEqual({ organizations: [], activeOrganizationId: null, permissions: [] });
  });
});
