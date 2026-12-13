// The tables of module `auth` (spec 006 data-model.md): people, their sessions and failed sign-ins.
// None of them is organization data, so none is a tenant entity.
import { defineEntity } from '@joistkit/primitives';
import { text, timestamp, uuid } from 'drizzle-orm/pg-core';

export const users = defineEntity({
  module: 'auth',
  name: 'user',
  columns: {
    /** Stored normalized: trimmed, lower case. */
    email: text('email').notNull().unique(),
    name: text('name').notNull(),
    language: text('language', { enum: ['ar', 'en'] }).notNull(),
    /** `scrypt$N$r$p$salt$hash` (research R2). */
    passwordHash: text('password_hash').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  sensitive: ['passwordHash'],
});

export const sessions = defineEntity({
  module: 'auth',
  name: 'session',
  columns: {
    /** SHA-256 of the cookie token; the token itself is never stored. */
    tokenHash: text('token_hash').notNull().unique(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.table.id, { onDelete: 'cascade' }),
    /**
     * The organization the session acts in. Not a reference: `auth` does not depend on
     * `organizations`, and the value grants nothing by itself (the resolver checks the membership).
     */
    actingOrganizationId: uuid('acting_organization_id'),
    /** 30 days after creation or the last renewal. */
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    /** Sign-in time: the session is refused 400 days after it, whatever its renewals. */
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  sensitive: ['tokenHash'],
});

/** One row per failed password check, for the throttle (FR-004); rows older than a day are deleted. */
export const failedSignIns = defineEntity({
  module: 'auth',
  name: 'failed-sign-in',
  columns: {
    email: text('email').notNull(),
    failedAt: timestamp('failed_at', { withTimezone: true }).notNull().defaultNow(),
  },
});
