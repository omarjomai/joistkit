import { Conflict, defineOperation, publicAccess } from '@joistkit/primitives';
import { eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { signedUp } from '../events.js';
import { emailField, languageField } from '../fields.js';
import { hashPassword } from '../password.js';
import { users } from '../schema.js';
import { createSession } from '../session.js';

// FR-001, FR-002, FR-003 (owner answer 7a): the account, and with an organization name the
// organization and its owner membership (through the event chain, research R6), in one transaction;
// the person is signed in. A blank organization name creates the account only.
export const signUp = defineOperation({
  name: 'sign-up',
  kind: 'command',
  session: 'start',
  redact: ['password'],
  input: z.object({
    name: z.string().trim().min(1).max(100),
    email: emailField,
    password: z.string().min(12).max(128),
    language: languageField,
    organizationName: z.string().trim().max(100).optional(),
  }),
  output: z.object({ id: z.uuid(), organizationId: z.uuid().nullable(), sessionToken: z.string() }),
  policy: publicAccess,
  // The entry records the new organization, not the signed-out caller's (none).
  auditOrganization: (output) => output.organizationId,
  handler: async ({ db, input, emit }) => {
    const taken = await db.select({ id: users.table.id }).from(users.table).where(eq(users.table.email, input.email)).limit(1);
    if (taken.length > 0) throw new Conflict('An account with this email already exists.');
    const passwordHash = await hashPassword(input.password);
    const [user] = await db.insert(users.table).values({ email: input.email, name: input.name, language: input.language, passwordHash }).returning({ id: users.table.id });
    const id = (user as { id: string }).id;
    let organizationId: string | null = null;
    if (input.organizationName) {
      organizationId = randomUUID();
      await emit(signedUp, { userId: id, organizationId, organizationName: input.organizationName });
    }
    return { id, organizationId, sessionToken: await createSession(db, id, organizationId) };
  },
});
