import { defineOperation, NotFound, signedIn } from '@joistkit/primitives';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { organizations } from '../schema.js';

// The organization start page's record. Only the organization the caller acts in is found; any
// other is not_found, so its existence is not revealed. Not a permission policy: 004 refuses a
// module that uses another module's permission, and every member may view it (FR-008).
export const get = defineOperation({
  name: 'get',
  kind: 'query',
  input: z.object({ id: z.uuid() }),
  output: z.object({ id: z.uuid(), name: z.string(), slug: z.string() }),
  policy: signedIn,
  handler: async ({ db, actor, input }) => {
    if (input.id !== actor.organizationId) throw new NotFound('Organization not found');
    const t = organizations.table;
    const [row] = await db.select({ id: t.id, name: t.name, slug: t.slug }).from(t).where(eq(t.id, input.id)).limit(1);
    if (row === undefined) throw new NotFound('Organization not found');
    return row;
  },
});
