import { Conflict, defineOperation, NotFound, signedIn, type Transaction } from '@joistkit/primitives';
import { and, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { usersByIds } from '../../../auth/server/public.js';
import { hashSecret, invitationBySecret, stateOf } from '../by-secret.js';
import { accepted } from '../events.js';
import { invitations } from '../schema.js';

// FR-012, FR-013 (Story 3; research R8): a signed-in person whose email is the invited address joins
// with the invited role. Accepting again by the same person returns the same answer. The secret is
// the input `id`: it is redacted in the audit entry and never its subject; the entry records the
// joined organization. A conditional update, so an accept racing a revoke ends in one of the two.
const REFUSED = {
  expired: 'This invitation has expired.',
  revoked: 'This invitation was revoked.',
  acceptedByOther: 'This invitation was accepted by someone else.',
  otherEmail: 'This invitation is for another email address. Sign in with that address.',
} as const;

export const accept = defineOperation({
  name: 'accept',
  kind: 'command',
  input: z.object({ id: z.string().min(1).max(200) }),
  output: z.object({ id: z.uuid(), organizationId: z.string() }),
  policy: signedIn,
  redact: ['id'],
  auditOrganization: (output) => output.organizationId,
  handler: async ({ db, actor, input, emit }) => {
    const userId = actor.userId as string;
    for (let attempt = 0; attempt < 2; attempt++) {
      const invitation = await invitationBySecret(db, input.id);
      if (invitation === undefined) throw new NotFound('Invitation not found');
      const answer = { id: invitation.id, organizationId: invitation.organizationId };
      const state = stateOf(invitation);
      if (state === 'accepted') {
        if (invitation.acceptedBy === userId) return answer;
        throw new Conflict(REFUSED.acceptedByOther);
      }
      if (state === 'revoked') throw new Conflict(REFUSED.revoked);
      if (state === 'expired') throw new Conflict(REFUSED.expired);
      const me = (await usersByIds(db, [userId])).get(userId);
      if (me?.email !== invitation.email) throw new Conflict(REFUSED.otherEmail);
      if (await markAccepted(db, invitation.id, input.id, userId)) {
        await emit(accepted, { organizationId: invitation.organizationId, userId, role: invitation.role });
        return answer;
      }
      // Changed in the meantime (revoked, resent or accepted): read it again and answer from its state.
    }
    throw new Conflict(REFUSED.revoked);
  },
});

async function markAccepted(db: Transaction, id: string, secret: string, userId: string): Promise<boolean> {
  const t = invitations.table;
  const rows = await db
    .update(t)
    .set({ status: 'accepted', pending: null, acceptedBy: userId, updatedAt: sql`now()` })
    .where(and(eq(t.id, id), eq(t.status, 'pending'), eq(t.tokenHash, hashSecret(secret)), sql`${t.expiresAt} > now()`))
    .returning({ id: t.id });
  return rows.length > 0;
}
