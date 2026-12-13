import { Conflict, defineOperation, NotFound } from '@joistkit/primitives';
import { and, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { manage } from '../policies.js';
import { invitations } from '../schema.js';

// FR-011, Story 2 scenario 2: a revoked invitation's link is refused. Its secret's hash is kept, so
// the accept page can say it was revoked (FR-013). A conditional update, so a
// revoke racing a resend or an accept changes the row at most once; when nothing changed, the
// current state says why.
export const revoke = defineOperation({
  name: 'revoke',
  kind: 'command',
  input: z.object({ id: z.uuid() }),
  output: z.void(),
  policy: manage,
  handler: async ({ db, actor, tenant, input }) => {
    const t = invitations.table;
    const changed = await db
      .update(t)
      .set({ status: 'revoked', pending: null, updatedAt: sql`now()` })
      .where(and(eq(t.id, input.id), eq(t.organizationId, actor.organizationId as string), eq(t.status, 'pending')))
      .returning({ id: t.id });
    if (changed.length > 0) return;
    if ((await tenant(invitations).get(input.id)) === undefined) throw new NotFound('Invitation not found');
    throw new Conflict('This invitation is no longer pending.');
  },
});
