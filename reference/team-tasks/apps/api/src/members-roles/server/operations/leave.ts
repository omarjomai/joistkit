import { defineOperation } from '@joistkit/primitives';
import { z } from 'zod';
import { removeMembership } from '../members.js';
import { view } from '../policies.js';

/** A person leaves the organization they act in (FR-008); the last owner cannot (FR-007). */
export const leave = defineOperation({
  name: 'leave',
  kind: 'command',
  input: z.object({}),
  output: z.object({ id: z.uuid() }),
  policy: view,
  handler: (ctx) => removeMembership(ctx, ctx.actor.userId as string),
});
