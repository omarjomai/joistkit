import { defineOperation, signedIn } from '@joistkit/primitives';
import { z } from 'zod';
import { setSessionOrganization } from '../session.js';

// FR-006 (research R3): stores the organization on the caller's session. It reads no membership (no
// module cycle) and grants nothing by itself: on the next request the resolver checks that the
// person belongs to it, and falls back to one they belong to when they do not.
export const switchOrganization = defineOperation({
  name: 'switch-organization',
  kind: 'command',
  input: z.object({ organizationId: z.uuid() }),
  output: z.void(),
  policy: signedIn,
  handler: async ({ db, actor, input }) => {
    if (actor.sessionId) await setSessionOrganization(db, actor.sessionId, input.organizationId);
  },
});
