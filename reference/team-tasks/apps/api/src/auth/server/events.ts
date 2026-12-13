import { defineEvent } from '@joistkit/primitives';
import { z } from 'zod';

/**
 * A person signed up and named an organization (spec 006 research R6). `organizations` creates it
 * with the given id, so sign-up can answer with it without depending on that module.
 */
export const signedUp = defineEvent({
  name: 'signed-up',
  payload: z.object({ userId: z.uuid(), organizationId: z.uuid(), organizationName: z.string().min(1).max(100) }),
});
