import { defineOperation, NotFound } from '@joistkit/primitives';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { MemberView, viewOf } from '../members.js';
import { view } from '../policies.js';
import { memberships } from '../schema.js';

/** One member of the caller's organization, by the person's id; anyone else is not found. */
export const get = defineOperation({
  name: 'get',
  kind: 'query',
  input: z.object({ id: z.uuid() }),
  output: MemberView,
  policy: view,
  handler: async ({ db, tenant, input }) => {
    const [row] = await tenant(memberships).list({ where: eq(memberships.table.userId, input.id), limit: 1 });
    if (row === undefined) throw new NotFound('Member not found');
    const [shown] = await viewOf(db, [row]);
    return shown as z.input<typeof MemberView>;
  },
});
