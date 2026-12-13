import { defineOperation } from '@joistkit/primitives';
import { z } from 'zod';
import { removeMembership } from '../members.js';
import { manage } from '../policies.js';

/** The owner removes a member (Story 5); the last owner cannot be removed (FR-007). */
export const remove = defineOperation({
  name: 'remove',
  kind: 'command',
  input: z.object({ userId: z.uuid() }),
  output: z.object({ id: z.uuid() }),
  policy: manage,
  handler: (ctx) => removeMembership(ctx, ctx.input.userId),
});
