import { defineOperation, publicAccess } from '@joistkit/primitives';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { languageField } from '../fields.js';
import { users } from '../schema.js';

/** The signed-in person, or null: the header reads it for the page language and the name. */
export const me = defineOperation({
  name: 'me',
  kind: 'query',
  input: z.object({}),
  output: z.object({ user: z.object({ id: z.uuid(), name: z.string(), email: z.string(), language: languageField }).nullable() }),
  policy: publicAccess,
  handler: async ({ db, actor }) => {
    if (actor.userId === null) return { user: null };
    const t = users.table;
    const [user] = await db.select({ id: t.id, name: t.name, email: t.email, language: t.language }).from(t).where(eq(t.id, actor.userId)).limit(1);
    return { user: user ?? null };
  },
});
