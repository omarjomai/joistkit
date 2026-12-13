// The permission matrix (spec 006 FR-008, US4 scenario 3): every operation is called as an owner, a
// member and a signed-out person of organization A, with A's own ids. An allowed call is not refused
// by its policy; a refused one fails with exactly `unauthenticated` (signed out) or `forbidden`
// (signed in) and changes no row. An operation with no row fails this test.
import { anonymousActor } from '@joistkit/primitives';
import { permissionMatrix } from '@joistkit/primitives/testing';
import { describe, expect, it } from 'vitest';
import app from '../src/app.js';
import { newEmail, newPassword } from './support/people.js';
import { inputsWithAIds, seedTwoOrganizations, type SeedData } from './support/seed.js';
import { useServer } from './support/setup.js';

const env = useServer();
const ALL = ['owner', 'member', 'signedOut'];
const SIGNED_IN = ['owner', 'member'];
const OWNER = ['owner'];

/** FR-008: who may call each operation (changing a role was cut at the size checkpoint). */
export const expected: Record<string, readonly string[]> = {
  'system.health': ALL,
  'auth.sign-up': ALL,
  'auth.sign-in': ALL,
  'auth.me': ALL,
  'auth.sign-out': SIGNED_IN,
  'auth.switch-organization': SIGNED_IN,
  'organizations.get': SIGNED_IN,
  'members-roles.mine': SIGNED_IN,
  'members-roles.list': SIGNED_IN,
  'members-roles.get': SIGNED_IN,
  'members-roles.remove': OWNER,
  'members-roles.leave': SIGNED_IN,
  'invitations.create': OWNER,
  'invitations.list': OWNER,
  'invitations.get': OWNER,
  'invitations.revoke': OWNER,
  'invitations.preview': ALL,
  'invitations.accept': SIGNED_IN,
};

type Inputs = Record<string, (seed: { data: SeedData }) => unknown>;
/** A valid input per operation, with organization A's own ids. */
export const inputs: Inputs = {
  'system.health': () => ({}),
  'auth.sign-up': () => ({ name: 'New person', email: newEmail(), password: newPassword(), language: 'en', organizationName: 'New' }),
  'auth.sign-in': ({ data }) => ({ email: data.a.owner.email, password: data.ownerPassword }),
  'auth.me': () => ({}),
  'auth.sign-out': () => ({}),
  ...inputsWithAIds,
};

describe('permission matrix (FR-008)', () => {
  it('owner, member and signed out of organization A get exactly the access the matrix gives', async () => {
    const { failures } = await permissionMatrix(app, {
      db: env.t.db,
      seed: seedTwoOrganizations,
      roles: ({ data }) => ({ owner: data.a.owner.actor, member: data.a.member.actor, signedOut: anonymousActor }),
      expected,
      inputs: inputs as Record<string, (seed: unknown) => unknown>,
    });
    expect(failures).toEqual([]);
  });
});
