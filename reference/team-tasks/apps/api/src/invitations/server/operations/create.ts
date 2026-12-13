import { defineOperation } from '@joistkit/primitives';
import { and, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { emailField } from '../../../auth/server/public.js';
import { created } from '../events.js';
import { send } from '../jobs/send.js';
import { manage } from '../policies.js';
import { invitations } from '../schema.js';

// FR-009, FR-010 (Story 2): invite an address with a role. At most one pending invitation per
// address: inviting it again resends that one, with no secret until the job makes a new one (the
// old link stops working in this call), a new expiry and the new role. The send job is enqueued in
// this transaction, so a call that rolls back sends nothing. `members-roles` refuses an address that
// already belongs to the organization (the event's handler).
export const create = defineOperation({
  name: 'create',
  kind: 'command',
  input: z.object({ email: emailField, role: z.enum(['owner', 'member']) }),
  output: z.object({ id: z.uuid() }),
  policy: manage,
  handler: async ({ db, actor, tenant, input, emit, enqueue }) => {
    const organizationId = actor.organizationId as string;
    await emit(created, { organizationId, email: input.email });
    const t = invitations.table;
    const [existing] = await tenant(invitations).list({ where: and(eq(t.email, input.email), eq(t.status, 'pending')), limit: 1 });
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    let id: string | undefined;
    if (existing !== undefined) {
      // A resend changes the row only while it is still pending (a revoke may come first).
      const [resent] = await db
        .update(t)
        .set({ tokenHash: null, expiresAt, role: input.role, invitedBy: actor.userId as string, updatedAt: sql`now()` })
        .where(and(eq(t.id, existing.id), eq(t.organizationId, organizationId), eq(t.status, 'pending')))
        .returning({ id: t.id });
      id = resent?.id;
    }
    if (id === undefined) {
      const row = await tenant(invitations).insert({ email: input.email, role: input.role, status: 'pending', pending: true, tokenHash: null, expiresAt, invitedBy: actor.userId as string });
      id = row.id;
    }
    await enqueue(send, { invitationId: id });
    return { id };
  },
});
