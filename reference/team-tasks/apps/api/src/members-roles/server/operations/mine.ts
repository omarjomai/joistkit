import { defineOperation, signedIn } from '@joistkit/primitives';
import { z } from 'zod';
import { organizationsByIds } from '../../../organizations/server/public.js';
import { membershipsOf } from '../memberships.js';
import { ROLES } from '../schema.js';

/** The caller's organizations with their roles, the one they act in, and its permissions: the header reads it. */
export const mine = defineOperation({
  name: 'mine',
  kind: 'query',
  input: z.object({}),
  output: z.object({
    organizations: z.array(z.object({ id: z.uuid(), name: z.string(), role: z.enum(ROLES) })),
    activeOrganizationId: z.uuid().nullable(),
    permissions: z.array(z.string()),
  }),
  policy: signedIn,
  handler: async ({ db, actor }) => {
    const list = await membershipsOf(db, actor.userId as string);
    const names = await organizationsByIds(
      db,
      list.map((m) => m.organizationId),
    );
    return {
      organizations: list.flatMap((m) => {
        const org = names.get(m.organizationId);
        return org ? [{ id: org.id, name: org.name, role: m.role }] : [];
      }),
      activeOrganizationId: actor.organizationId,
      permissions: [...actor.permissions].sort(),
    };
  },
});
