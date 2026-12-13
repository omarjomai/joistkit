import { defineOperation, publicAccess } from '@joistkit/primitives';
import { and, eq, gt, sql } from 'drizzle-orm';
import { z } from 'zod';
import { emailField } from '../fields.js';
import { UNKNOWN_USER_HASH, verifyPassword } from '../password.js';
import { failedSignIns, users } from '../schema.js';
import { createSession } from '../session.js';

// FR-003, FR-004 (research R2). A failure never throws: a throw would roll back the failure row, so
// the call returns a null token, commits, and the router answers 401 "The sign-in was not accepted."
// with no cookie. A wrong password, an unknown email and the throttle look the same; the first two
// run exactly one password hash each. A per-email transaction lock makes parallel attempts for one
// email wait for each other, so they cannot pass the throttle together.
export const signIn = defineOperation({
  name: 'sign-in',
  kind: 'command',
  session: 'start',
  redact: ['password'],
  input: z.object({ email: emailField, password: z.string().min(1).max(128) }),
  output: z.object({ id: z.uuid().nullable(), sessionToken: z.string().nullable() }),
  policy: publicAccess,
  handler: async ({ db, input }) => {
    const refused = { id: null, sessionToken: null };
    const f = failedSignIns.table;
    await db.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`sign-in:${input.email}`}, 0))`);
    // Old rows go a few at a time, skipping rows another sign-in is deleting, so sign-ins for
    // different emails never wait for each other here.
    await db.execute(sql`delete from ${f} where ${f.id} in (select ${f.id} from ${f} where ${f.failedAt} < now() - interval '1 day' limit 100 for update skip locked)`);
    const [recent] = await db
      .select({ failures: sql<number>`count(*)::int`, lastMinute: sql<boolean>`coalesce(bool_or(${f.failedAt} > now() - interval '1 minute'), false)` })
      .from(f)
      .where(and(eq(f.email, input.email), gt(f.failedAt, sql`now() - interval '15 minutes'`)));
    // After 5 failures within 15 minutes, refused for 1 minute after each failure; no row is added.
    if (recent !== undefined && recent.failures >= 5 && recent.lastMinute) return refused;

    const [user] = await db.select({ id: users.table.id, passwordHash: users.table.passwordHash }).from(users.table).where(eq(users.table.email, input.email)).limit(1);
    const matches = await verifyPassword(input.password, user?.passwordHash ?? UNKNOWN_USER_HASH);
    if (user === undefined || !matches) {
      await db.insert(f).values({ email: input.email });
      return refused;
    }
    return { id: user.id, sessionToken: await createSession(db, user.id, null) };
  },
});
