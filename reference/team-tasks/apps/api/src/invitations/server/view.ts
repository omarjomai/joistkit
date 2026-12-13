// How an invitation is shown to its organization's owners (list and get).
import type { Transaction } from '@joistkit/primitives';
import { z } from 'zod';
import { usersByIds } from '../../auth/server/public.js';
import { shownStatus, type InvitationRow } from './schema.js';

export const InvitationView = z.object({
  id: z.uuid(),
  email: z.string(),
  role: z.enum(['owner', 'member']),
  status: z.enum(['pending', 'expired', 'accepted', 'revoked']),
  expiresAt: z.string(),
  /** The inviter's name. */
  invitedBy: z.string(),
});

export async function viewOf(db: Transaction, rows: readonly InvitationRow[]): Promise<z.input<typeof InvitationView>[]> {
  const people = await usersByIds(
    db,
    rows.map((r) => r.invitedBy),
  );
  const now = new Date();
  return rows.map((r) => ({ id: r.id, email: r.email, role: r.role, status: shownStatus(r, now), expiresAt: r.expiresAt.toISOString(), invitedBy: people.get(r.invitedBy)?.name ?? '' }));
}
