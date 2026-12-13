// Invitations (spec 006 data-model.md): organization data, so a tenant entity. At most one pending
// invitation per organization and address: `pending` is true while the status is pending and null
// otherwise (nulls are distinct), and a CHECK in this module's migration ties the two together.
import { defineEntity } from '@joistkit/primitives';
import { boolean, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { users } from '../../auth/server/public.js';

export const INVITATION_STATUSES = ['pending', 'accepted', 'revoked'] as const;

export const invitations = defineEntity({
  module: 'invitations',
  name: 'invitation',
  tenant: true,
  columns: {
    /** Normalized: trimmed, lower case. */
    email: text('email').notNull(),
    role: text('role', { enum: ['owner', 'member'] }).notNull(),
    status: text('status', { enum: INVITATION_STATUSES }).notNull(),
    pending: boolean('pending'),
    /** SHA-256 of the newest secret; null until the send job made one (research R8). */
    tokenHash: text('token_hash').unique(),
    /** 7 days after creation or the last resend. */
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    invitedBy: uuid('invited_by')
      .notNull()
      .references(() => users.table.id),
    acceptedBy: uuid('accepted_by').references(() => users.table.id),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  sensitive: ['tokenHash'],
  unique: [['organizationId', 'email', 'pending']],
});

export type InvitationRow = (typeof invitations.table)['$inferSelect'];

/** The state a person sees: "expired" is a pending invitation past its expiry time. */
export function shownStatus(row: Pick<InvitationRow, 'status' | 'expiresAt'>, now = new Date()): 'pending' | 'expired' | 'accepted' | 'revoked' {
  return row.status === 'pending' && row.expiresAt.getTime() <= now.getTime() ? 'expired' : row.status;
}
