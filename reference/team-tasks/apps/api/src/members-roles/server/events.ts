import { Conflict, on } from '@joistkit/primitives';
import { eq } from 'drizzle-orm';
import { userIdByEmail } from '../../auth/server/public.js';
import { accepted as invitationAccepted, created as invitationCreated } from '../../invitations/server/public.js';
import { created } from '../../organizations/server/public.js';
import { memberships } from './schema.js';

/**
 * A new organization's first owner (spec 006 research R6). Written through the transaction, not
 * `ctx.tenant(...)`: the signing-up person does not act in the new organization yet (research R7
 * lists this access).
 */
export const onOrganizationCreated = on(created, async ({ db, payload }) => {
  await db.insert(memberships.table).values({ organizationId: payload.organizationId, userId: payload.ownerUserId, role: 'owner' });
});

/** Inviting an address that already belongs to the organization is refused (FR-009); the call rolls back. */
export const onInvitationCreated = on(invitationCreated, async ({ db, tenant, payload }) => {
  const userId = await userIdByEmail(db, payload.email);
  if (userId === null) return;
  const [member] = await tenant(memberships).list({ where: eq(memberships.table.userId, userId), limit: 1 });
  if (member !== undefined) throw new Conflict('This person is already a member.');
});

/**
 * An accepted invitation's membership (FR-012), or the existing one kept as it is (idempotent).
 * Written through the transaction: the person does not act in that organization yet (research R7).
 */
export const onInvitationAccepted = on(invitationAccepted, async ({ db, payload }) => {
  const t = memberships.table;
  await db.insert(t).values({ organizationId: payload.organizationId, userId: payload.userId, role: payload.role }).onConflictDoNothing({ target: [t.organizationId, t.userId] });
});
