// The database half of the invitations' invariants (spec 006 T035, research R7): direct SQL that
// bypasses the operations, so only migration 0004 can refuse it.
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { newEmail, newPassword } from '../../../test/support/people.js';
import { useServer } from '../../../test/support/setup.js';

const env = useServer();

async function organizationWithOwner() {
  const res = await env.server.call('auth.sign-up', { name: 'Owner', email: newEmail(), password: newPassword(), language: 'en', organizationName: 'Org' });
  return res.body as { id: string; organizationId: string };
}
const insert = (organizationId: string, invitedBy: string, status: string, pending: boolean | null) =>
  env.t.pool.query("insert into invitations_invitation (organization_id, email, role, status, pending, expires_at, invited_by) values ($1, $2, 'member', $3, $4, now() + interval '7 days', $5)", [organizationId, newEmail(), status, pending, invitedBy]);

describe('invitations (database)', () => {
  it('an invitation of an unknown organization fails at commit', async () => {
    const o = await organizationWithOwner();
    await expect(insert(randomUUID(), o.id, 'pending', true)).rejects.toEqual(expect.objectContaining({ code: '23514', message: expect.stringMatching(/does not exist/) }));
  });

  it('`pending` must follow the status: true while pending, null otherwise', async () => {
    const o = await organizationWithOwner();
    await expect(insert(o.organizationId, o.id, 'pending', null)).rejects.toEqual(expect.objectContaining({ code: '23514' }));
    await expect(insert(o.organizationId, o.id, 'revoked', true)).rejects.toEqual(expect.objectContaining({ code: '23514' }));
    await expect(insert(o.organizationId, o.id, 'pending', true)).resolves.toBeTruthy();
    await expect(insert(o.organizationId, o.id, 'accepted', null)).resolves.toBeTruthy();
  });

  it('a second pending invitation for one address is refused; a revoked one does not count', async () => {
    const o = await organizationWithOwner();
    const email = newEmail();
    const add = (status: string, pending: boolean | null) =>
      env.t.pool.query("insert into invitations_invitation (organization_id, email, role, status, pending, expires_at, invited_by) values ($1, $2, 'member', $3, $4, now() + interval '7 days', $5)", [o.organizationId, email, status, pending, o.id]);
    await add('revoked', null);
    await add('revoked', null);
    await add('pending', true);
    await expect(add('pending', true)).rejects.toEqual(expect.objectContaining({ code: '23505' }));
  });
});
