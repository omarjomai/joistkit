// Two organizations, A and B, each with an owner, a member and a pending invitation (spec 006
// contracts/isolation-suite.md). Used by the isolation suite (B's people call with A's ids) and by
// the permission matrix (A's people call with A's ids). Every person has a session, and A's owner a
// generated password, so sign-in can be called with real credentials.
import type { Actor, Database, Transaction } from '@joistkit/primitives';
import type { IsolationSeed } from '@joistkit/primitives/testing';
import { randomUUID } from 'node:crypto';
import { inArray, sql } from 'drizzle-orm';
import { hashPassword } from '../../src/auth/server/password.js';
import { roles } from '../../src/roles.js';
import { newEmail, newPassword } from './people.js';

export interface Org {
  organizationId: string;
  owner: { userId: string; email: string; actor: Actor };
  member: { userId: string; email: string; actor: Actor };
  invitation: { id: string; email: string };
}

export interface SeedData {
  a: Org;
  b: Org;
  /** A's owner's password, for sign-in. */
  ownerPassword: string;
}

async function org(tx: Transaction, name: string, ownerHash: string): Promise<Org> {
  const organizationId = randomUUID();
  const person = async (role: 'owner' | 'member', passwordHash: string) => {
    const email = newEmail(`${name}-${role}`);
    const [user] = (await tx.execute<{ id: string }>(sql`insert into auth_user (email, name, language, password_hash) values (${email}, ${`${name} ${role}`}, 'en', ${passwordHash}) returning id`)).rows;
    const userId = (user as { id: string }).id;
    const [session] = (await tx.execute<{ id: string }>(sql`insert into auth_session (token_hash, user_id, acting_organization_id, expires_at) values (${randomUUID()}, ${userId}, ${organizationId}, now() + interval '30 days') returning id`)).rows;
    const actor: Actor = { userId, organizationId, permissions: new Set(roles[role]), sessionId: (session as { id: string }).id };
    return { userId, email, actor };
  };
  await tx.execute(sql`insert into organizations_organization (id, name, slug) values (${organizationId}, ${name}, ${`${name.toLowerCase()}-${organizationId.slice(0, 8)}`})`);
  const owner = await person('owner', ownerHash);
  const member = await person('member', 'not-a-hash');
  await tx.execute(sql`insert into members_roles_membership (organization_id, user_id, role) values (${organizationId}, ${owner.userId}, 'owner'), (${organizationId}, ${member.userId}, 'member')`);
  const email = newEmail(`${name}-invitee`);
  const [invitation] = (
    await tx.execute<{ id: string }>(
      sql`insert into invitations_invitation (organization_id, email, role, status, pending, token_hash, expires_at, invited_by) values (${organizationId}, ${email}, 'member', 'pending', true, ${randomUUID()}, now() + interval '7 days', ${owner.userId}) returning id`,
    )
  ).rows;
  return { organizationId, owner, member, invitation: { id: (invitation as { id: string }).id, email } };
}

export async function seedTwoOrganizations(db: Database): Promise<IsolationSeed<SeedData>> {
  const ownerPassword = newPassword();
  const ownerHash = await hashPassword(ownerPassword);
  const { a, b } = await db.transaction(async (tx) => ({ a: await org(tx, 'Alpha', ownerHash), b: await org(tx, 'Beta', await hashPassword(newPassword())) }));
  const aPeople = [a.owner.userId, a.member.userId];
  return {
    a: { organizationId: a.organizationId, ids: [a.organizationId, ...aPeople, a.invitation.id, a.owner.email, a.member.email, a.invitation.email] },
    b: { owner: b.owner.actor, member: b.member.actor },
    // A's organization, A's people and their sessions, which are not tenant rows, must not change either.
    protect: async (tx) => [
      (await tx.execute(sql`select * from organizations_organization where id = ${a.organizationId}`)).rows,
      (await tx.execute(sql`select id, email, name, language, password_hash from auth_user where ${inArray(sql`id`, aPeople)} order by id`)).rows,
      (await tx.execute(sql`select * from auth_session where ${inArray(sql`user_id`, aPeople)} order by id`)).rows,
    ],
    data: { a, b, ownerPassword },
  };
}

/**
 * A valid input with organization A's ids, per operation that takes organization data: the isolation
 * suite gives them to B's people, the permission matrix to A's. Preview and accept are keyed by a
 * secret, which B cannot know: A's invitation id stands in its place (both are not found).
 */
export const inputsWithAIds: Record<string, (seed: { data: SeedData }) => unknown> = {
  'auth.switch-organization': ({ data }) => ({ organizationId: data.a.organizationId }),
  'organizations.get': ({ data }) => ({ id: data.a.organizationId }),
  'members-roles.mine': () => ({}),
  'members-roles.list': () => ({}),
  'members-roles.get': ({ data }) => ({ id: data.a.owner.userId }),
  'members-roles.remove': ({ data }) => ({ userId: data.a.member.userId }),
  // B's people leave B (their own organization); A is not involved.
  'members-roles.leave': () => ({}),
  'invitations.create': ({ data }) => ({ email: data.a.invitation.email, role: 'owner' }),
  'invitations.list': () => ({}),
  'invitations.get': ({ data }) => ({ id: data.a.invitation.id }),
  'invitations.revoke': ({ data }) => ({ id: data.a.invitation.id }),
  'invitations.preview': ({ data }) => ({ id: data.a.invitation.id }),
  'invitations.accept': ({ data }) => ({ id: data.a.invitation.id }),
};
