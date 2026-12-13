// The database half of FR-007 and of the memberships' organization reference (spec 006 T030,
// research R7): direct SQL that bypasses the operations, so only the constraint triggers of
// migration 0002 can refuse it, at commit.
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { describe, expect, it } from 'vitest';
import { newEmail } from '../../../test/support/people.js';
import { useServer } from '../../../test/support/setup.js';

const env = useServer();

async function user(): Promise<string> {
  const [row] = await env.rows<{ id: string }>("insert into auth_user (email, name, language, password_hash) values ($1, 'Test', 'en', 'not-a-hash') returning id", [newEmail()]);
  return (row as { id: string }).id;
}

/** An organization with the given owners (and members), created in one committed transaction. */
async function organization(owners: string[], members: string[] = []): Promise<string> {
  const id = randomUUID();
  await inTransaction(async (c) => {
    await c.query("insert into organizations_organization (id, name, slug) values ($1, 'Org', $2)", [id, `org-${id}`]);
    for (const u of owners) await c.query("insert into members_roles_membership (organization_id, user_id, role) values ($1, $2, 'owner')", [id, u]);
    for (const u of members) await c.query("insert into members_roles_membership (organization_id, user_id, role) values ($1, $2, 'member')", [id, u]);
  });
  return id;
}

async function inTransaction(fn: (c: pg.PoolClient) => Promise<void>): Promise<void> {
  const c = await env.t.pool.connect();
  try {
    await c.query('begin');
    await fn(c);
    await c.query('commit');
  } catch (err) {
    await c.query('rollback').catch(() => {});
    throw err;
  } finally {
    c.release();
  }
}

const refusedAtCommit = (message: RegExp) => expect.objectContaining({ code: '23514', message: expect.stringMatching(message) });
const roleOf = async (org: string, u: string) => (await env.rows<{ role: string }>('select role from members_roles_membership where organization_id = $1 and user_id = $2', [org, u]))[0]?.role;

describe('an organization always has an owner (database)', () => {
  it('demoting the last owner fails at commit, and nothing changes', async () => {
    const owner = await user();
    const org = await organization([owner]);
    await expect(inTransaction((c) => c.query("update members_roles_membership set role = 'member' where organization_id = $1", [org]).then(() => {}))).rejects.toEqual(refusedAtCommit(/must keep at least one owner/));
    expect(await roleOf(org, owner)).toBe('owner');
  });

  it('deleting the last owner fails at commit', async () => {
    const owner = await user();
    const org = await organization([owner], [await user()]);
    await expect(inTransaction((c) => c.query("delete from members_roles_membership where organization_id = $1 and role = 'owner'", [org]).then(() => {}))).rejects.toEqual(refusedAtCommit(/must keep at least one owner/));
    expect(await roleOf(org, owner)).toBe('owner');
  });

  it('an organization inserted without an owner fails at commit', async () => {
    const id = randomUUID();
    await expect(inTransaction((c) => c.query("insert into organizations_organization (id, name, slug) values ($1, 'Lonely', $2)", [id, `lonely-${id}`]).then(() => {}))).rejects.toEqual(refusedAtCommit(/has no owner/));
    expect(await env.rows('select 1 from organizations_organization where id = $1', [id])).toEqual([]);
  });

  it('demoting one of two owners commits; so does adding and removing a member', async () => {
    const [a, b, m] = [await user(), await user(), await user()];
    const org = await organization([a, b]);
    await inTransaction((c) => c.query("update members_roles_membership set role = 'member' where organization_id = $1 and user_id = $2", [org, a]).then(() => {}));
    expect(await roleOf(org, a)).toBe('member');
    await inTransaction((c) => c.query("insert into members_roles_membership (organization_id, user_id, role) values ($1, $2, 'member')", [org, m]).then(() => {}));
    await inTransaction((c) => c.query('delete from members_roles_membership where organization_id = $1 and user_id = $2', [org, m]).then(() => {}));
    expect(await roleOf(org, m)).toBeUndefined();
  });

  it('two transactions that each demote a different one of two owners: one commits, the other fails', async () => {
    const [a, b] = [await user(), await user()];
    const org = await organization([a, b]);
    const c1 = await env.t.pool.connect();
    const c2 = await env.t.pool.connect();
    try {
      await c1.query('begin');
      await c2.query('begin');
      await c1.query("update members_roles_membership set role = 'member' where organization_id = $1 and user_id = $2", [org, a]);
      await c2.query("update members_roles_membership set role = 'member' where organization_id = $1 and user_id = $2", [org, b]);
      const results = await Promise.allSettled([c1.query('commit'), c2.query('commit')]);
      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      const failed = results.find((r) => r.status === 'rejected') as PromiseRejectedResult;
      // The second one is refused by the owner check, or chosen as the deadlock victim while both
      // wait for each other's membership rows: either way it changes nothing.
      expect(['23514', '40P01']).toContain((failed.reason as { code?: string }).code);
    } finally {
      await c1.query('rollback').catch(() => {});
      await c2.query('rollback').catch(() => {});
      c1.release();
      c2.release();
    }
    const owners = await env.rows("select user_id from members_roles_membership where organization_id = $1 and role = 'owner'", [org]);
    expect(owners).toHaveLength(1);
  });
});

describe("a membership's organization exists (database)", () => {
  it('a membership of an unknown organization fails at commit', async () => {
    const u = await user();
    const unknown = randomUUID();
    await expect(inTransaction((c) => c.query("insert into members_roles_membership (organization_id, user_id, role) values ($1, $2, 'member')", [unknown, u]).then(() => {}))).rejects.toEqual(refusedAtCommit(/does not exist/));
  });

  it('moving a membership to an unknown organization fails at commit', async () => {
    const [a, m] = [await user(), await user()];
    const org = await organization([a], [m]);
    await expect(inTransaction((c) => c.query('update members_roles_membership set organization_id = $1 where organization_id = $2 and user_id = $3', [randomUUID(), org, m]).then(() => {}))).rejects.toEqual(refusedAtCommit(/does not exist/));
    expect(await roleOf(org, m)).toBe('member');
  });
});
