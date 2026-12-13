import { PageInput } from '@app/contracts';
import { defineOperation } from '@joistkit/primitives';
import { and, count, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { manage } from '../policies.js';
import { invitations } from '../schema.js';
import { InvitationView, viewOf } from '../view.js';

/** FR-011: the organization's pending invitations, the expired ones included, newest first. */
export const list = defineOperation({
  name: 'list',
  kind: 'query',
  input: PageInput,
  output: z.object({ invitations: z.array(InvitationView), total: z.number().int() }),
  policy: manage,
  handler: async ({ db, actor, tenant, input }) => {
    const t = invitations.table;
    const rows = await tenant(invitations).list({ where: eq(t.status, 'pending'), orderBy: desc(t.createdAt), limit: input.limit, offset: input.offset });
    const [total] = await db
      .select({ n: count() })
      .from(t)
      .where(and(eq(t.organizationId, actor.organizationId as string), eq(t.status, 'pending')));
    return { invitations: await viewOf(db, rows), total: total?.n ?? 0 };
  },
});
