// Sessions (spec 006 research R1, FR-005): a random token in an HttpOnly cookie (set by the router),
// only its SHA-256 hash in the database. A session expires 30 days after it was created or last
// renewed; a use with less than 15 days left moves the expiry to 30 days from now; 400 days after
// sign-in it is refused whatever its renewals. Times are the database's, so tests can move them.
import type { Database, Transaction } from '@joistkit/primitives';
import { eq, sql } from 'drizzle-orm';
import { createHash, randomBytes } from 'node:crypto';
import { sessions } from './schema.js';

type Db = Database | Transaction;

export const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');

/** Creates a session and returns its token, which only the cookie carries. */
export async function createSession(db: Db, userId: string, actingOrganizationId: string | null): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  await db.insert(sessions.table).values({ tokenHash: hashToken(token), userId, actingOrganizationId, expiresAt: sql`now() + interval '30 days'` });
  return token;
}

export interface FoundSession {
  id: string;
  userId: string;
  actingOrganizationId: string | null;
}

/**
 * The session a cookie token names, renewed when due; null when there is none or it has ended (an
 * ended session is deleted when seen).
 */
export async function findSession(db: Db, token: string): Promise<FoundSession | null> {
  const t = sessions.table;
  const rows = await db
    .select({
      id: t.id,
      userId: t.userId,
      actingOrganizationId: t.actingOrganizationId,
      ended: sql<boolean>`${t.expiresAt} <= now() or ${t.createdAt} <= now() - interval '400 days'`,
      renew: sql<boolean>`${t.expiresAt} < now() + interval '15 days'`,
    })
    .from(t)
    .where(eq(t.tokenHash, hashToken(token)))
    .limit(1);
  const row = rows[0];
  if (row === undefined) return null;
  if (row.ended) {
    await db.delete(t).where(eq(t.id, row.id));
    return null;
  }
  if (row.renew) await db.update(t).set({ expiresAt: sql`now() + interval '30 days'` }).where(eq(t.id, row.id));
  return { id: row.id, userId: row.userId, actingOrganizationId: row.actingOrganizationId };
}

/** Stores the organization a session acts in (null: none). The resolver checks the membership. */
export async function setSessionOrganization(db: Db, sessionId: string, organizationId: string | null): Promise<void> {
  await db.update(sessions.table).set({ actingOrganizationId: organizationId }).where(eq(sessions.table.id, sessionId));
}

export async function endSession(db: Db, sessionId: string): Promise<void> {
  await db.delete(sessions.table).where(eq(sessions.table.id, sessionId));
}
