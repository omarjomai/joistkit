// Finding an invitation by the secret of its link (spec 006 research R7, R8): the holder of the
// secret is not yet in the organization, so this read goes through the transaction, not
// `ctx.tenant(...)`. It is keyed by the secret's hash, which only the emailed link can give.
import type { Transaction } from '@joistkit/primitives';
import { eq, sql } from 'drizzle-orm';
import { createHash } from 'node:crypto';
import { invitations, type InvitationRow } from './schema.js';

export const hashSecret = (secret: string): string => createHash('sha256').update(secret).digest('hex');

/** The invitation whose newest secret this is, with whether it has expired (by the database's clock). */
export async function invitationBySecret(db: Transaction, secret: string): Promise<(InvitationRow & { expired: boolean }) | undefined> {
  const t = invitations.table;
  const [row] = await db
    .select({ invitation: t, expired: sql<boolean>`${t.expiresAt} <= now()` })
    .from(t)
    .where(eq(t.tokenHash, hashSecret(secret)))
    .limit(1);
  return row === undefined ? undefined : { ...row.invitation, expired: row.expired };
}

export type InvitationState = 'pending' | 'expired' | 'revoked' | 'accepted';

export const stateOf = (row: { status: InvitationRow['status']; expired: boolean }): InvitationState => (row.status === 'pending' && row.expired ? 'expired' : row.status);
