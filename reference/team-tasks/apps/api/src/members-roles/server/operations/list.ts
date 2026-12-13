import { PageInput } from '@app/contracts';
import { defineOperation } from '@joistkit/primitives';
import { asc, count, eq } from 'drizzle-orm';
import { z } from 'zod';
import { MemberView, viewOf } from '../members.js';
import { view } from '../policies.js';
import { memberships } from '../schema.js';

/** The members of the caller's organization, oldest first (FR-008: owner and member). */
export const list = defineOperation({
  name: 'list',
  kind: 'query',
  input: PageInput,
  output: z.object({ members: z.array(MemberView), total: z.number().int() }),
  policy: view,
  handler: async ({ db, actor, tenant, input }) => {
    const t = memberships.table;
    const rows = await tenant(memberships).list({ orderBy: asc(t.joinedAt), limit: input.limit, offset: input.offset });
    const [total] = await db
      .select({ n: count() })
      .from(t)
      .where(eq(t.organizationId, actor.organizationId as string));
    return { members: await viewOf(db, rows), total: total?.n ?? 0 };
  },
});
