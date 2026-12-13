// Members of the caller's organization (spec 006 Story 5): how a member is shown, and the
// last-owner check of remove and leave (FR-007, research R7).
import { Conflict, NotFound, type Context, type Transaction } from '@joistkit/primitives';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { usersByIds } from '../../auth/server/public.js';
import { ROLES, memberships } from './schema.js';

export const MemberView = z.object({ id: z.uuid(), name: z.string(), email: z.string(), role: z.enum(ROLES), joinedAt: z.string() });

type Row = (typeof memberships.table)['$inferSelect'];

export async function viewOf(db: Transaction, rows: readonly Row[]): Promise<z.input<typeof MemberView>[]> {
  const people = await usersByIds(
    db,
    rows.map((r) => r.userId),
  );
  return rows.map((r) => ({ id: r.userId, name: people.get(r.userId)?.name ?? '', email: people.get(r.userId)?.email ?? '', role: r.role, joinedAt: r.joinedAt.toISOString() }));
}

/**
 * Removes the person's membership in the caller's organization, unless that leaves it without an
 * owner. The organization's owner rows are locked first (`FOR UPDATE`, through the transaction:
 * `ctx.tenant(...)` has no lock option; filtered by the caller's organization, research R7), so two
 * requests that would each remove one of the last two owners are counted one after the other, and
 * the second is refused here, not by the database's trigger.
 */
export async function removeMembership({ db, actor, tenant }: Context, userId: string): Promise<{ id: string }> {
  const t = memberships.table;
  const owners = await db
    .select({ userId: t.userId })
    .from(t)
    .where(and(eq(t.organizationId, actor.organizationId as string), eq(t.role, 'owner')))
    .for('update');
  const [membership] = await tenant(memberships).list({ where: eq(t.userId, userId), limit: 1 });
  if (membership === undefined) throw new NotFound('Member not found');
  if (membership.role === 'owner' && owners.every((o) => o.userId === userId)) throw new Conflict('An organization must keep at least one owner.');
  await tenant(memberships).remove(membership.id);
  return { id: userId };
}
