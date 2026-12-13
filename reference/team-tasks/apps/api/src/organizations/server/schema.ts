// The organizations table (spec 006 data-model.md). An organization is the tenant itself, so it is
// not a tenant entity. Organizations are never deleted in v1.
import { defineEntity } from '@joistkit/primitives';
import { text, timestamp } from 'drizzle-orm/pg-core';

export const organizations = defineEntity({
  module: 'organizations',
  name: 'organization',
  columns: {
    name: text('name').notNull(),
    slug: text('slug').notNull().unique(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
});
