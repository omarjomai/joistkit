// Memberships (spec 006 data-model.md): organization data, so a tenant entity. One membership per
// person and organization; the organization always keeps an owner (the operations refuse first,
// the database's constraint triggers refuse at commit: research R7).
import { defineEntity } from '@joistkit/primitives';
import { text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { users } from '../../auth/server/public.js';

export const ROLES = ['owner', 'member'] as const;
export type Role = (typeof ROLES)[number];

export const memberships = defineEntity({
  module: 'members-roles',
  name: 'membership',
  tenant: true,
  columns: {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.table.id),
    role: text('role', { enum: ROLES }).notNull(),
    joinedAt: timestamp('joined_at', { withTimezone: true }).notNull().defaultNow(),
  },
  unique: [['organizationId', 'userId']],
});
