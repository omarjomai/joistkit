import { defineEvent } from '@joistkit/primitives';
import { z } from 'zod';

/**
 * An address is being invited (spec 006 research R6). `members-roles` refuses it when that address
 * already belongs to the organization, which rolls the whole call back.
 */
export const created = defineEvent({
  name: 'created',
  payload: z.object({ organizationId: z.string(), email: z.string() }),
});

/** A person accepted an invitation; `members-roles` adds the membership, or keeps the existing one. */
export const accepted = defineEvent({
  name: 'accepted',
  payload: z.object({ organizationId: z.string(), userId: z.uuid(), role: z.enum(['owner', 'member']) }),
});
