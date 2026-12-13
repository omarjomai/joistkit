// A person's own memberships, across organizations (spec 006 research R7: read by the user, for
// the resolver and `members-roles.mine`, before the person acts in any organization).
import type { Database, Transaction } from '@joistkit/primitives';
import { and, asc, eq } from 'drizzle-orm';
import { memberships, type Role } from './schema.js';

type Db = Database | Transaction;

export interface Membership {
  organizationId: string;
  role: Role;
}

/** The person's membership in one organization, or null. */
export async function membershipOf(db: Db, userId: string, organizationId: string): Promise<Membership | null> {
  const t = memberships.table;
  const [row] = await db
    .select({ organizationId: t.organizationId, role: t.role })
    .from(t)
    .where(and(eq(t.userId, userId), eq(t.organizationId, organizationId)))
    .limit(1);
  return row ?? null;
}

/** Every membership of the person, oldest first. */
export async function membershipsOf(db: Db, userId: string): Promise<Membership[]> {
  const t = memberships.table;
  return db.select({ organizationId: t.organizationId, role: t.role }).from(t).where(eq(t.userId, userId)).orderBy(asc(t.joinedAt), asc(t.organizationId));
}
