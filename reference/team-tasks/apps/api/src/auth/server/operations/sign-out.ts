import { defineOperation, signedIn } from '@joistkit/primitives';
import { z } from 'zod';
import { endSession } from '../session.js';

// FR-005: sign-out ends the session on the server; the router clears the cookie.
export const signOut = defineOperation({
  name: 'sign-out',
  kind: 'command',
  session: 'end',
  input: z.object({}),
  output: z.void(),
  policy: signedIn,
  handler: async ({ db, actor }) => {
    if (actor.sessionId) await endSession(db, actor.sessionId);
  },
});
