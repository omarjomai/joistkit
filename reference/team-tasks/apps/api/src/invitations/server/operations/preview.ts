import { defineOperation, NotFound, publicAccess } from '@joistkit/primitives';
import { z } from 'zod';
import { usersByIds } from '../../../auth/server/public.js';
import { organizationsByIds } from '../../../organizations/server/public.js';
import { invitationBySecret, stateOf } from '../by-secret.js';

// The accept page's record (spec 006 research R8, FR-013): who invites, to what, with which role,
// the state, and whether the signed-in person has the invited address (null when signed out). Public:
// the secret is the invitee's, so what it shows to its holder is by design. The input `id` is the
// secret (a 004b detail page loads its record by `id`).
export const preview = defineOperation({
  name: 'preview',
  kind: 'query',
  input: z.object({ id: z.string().min(1).max(200) }),
  output: z.object({
    organizationName: z.string(),
    inviterName: z.string(),
    email: z.string(),
    role: z.enum(['owner', 'member']),
    state: z.enum(['pending', 'expired', 'revoked', 'accepted']),
    signedInAsInvitee: z.boolean().nullable(),
  }),
  policy: publicAccess,
  handler: async ({ db, actor, input }) => {
    const invitation = await invitationBySecret(db, input.id);
    if (invitation === undefined) throw new NotFound('Invitation not found');
    const people = await usersByIds(db, actor.userId === null ? [invitation.invitedBy] : [invitation.invitedBy, actor.userId]);
    const organization = (await organizationsByIds(db, [invitation.organizationId])).get(invitation.organizationId);
    return {
      organizationName: organization?.name ?? '',
      inviterName: people.get(invitation.invitedBy)?.name ?? '',
      email: invitation.email,
      role: invitation.role,
      state: stateOf(invitation),
      signedInAsInvitee: actor.userId === null ? null : people.get(actor.userId)?.email === invitation.email,
    };
  },
});
