// The two tables the primitives runtime owns (data-model.md), as Drizzle tables for queries. The
// DDL is migrations/0000_joist_runtime.sql, which apps copy into their migrations folder.
import { index, integer, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import type { StoredActor } from './actor.js';

export const auditEntries = pgTable(
  'joist_audit_entries',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    operation: text('operation').notNull(),
    userId: text('user_id'),
    organizationId: text('organization_id'),
    subjectId: text('subject_id'),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().defaultNow(),
    input: jsonb('input').notNull(),
  },
  (t) => [index('joist_audit_entries_organization_id_idx').on(t.organizationId)],
);

export type JobStatus = 'queued' | 'running' | 'done' | 'failed';

export const jobs = pgTable(
  'joist_jobs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    job: text('job').notNull(),
    payload: jsonb('payload').notNull(),
    actor: jsonb('actor').$type<StoredActor>(),
    status: text('status').$type<JobStatus>().notNull().default('queued'),
    attempts: integer('attempts').notNull().default(0),
    maxAttempts: integer('max_attempts').notNull().default(3),
    runAt: timestamp('run_at', { withTimezone: true }).notNull().defaultNow(),
    lockedAt: timestamp('locked_at', { withTimezone: true }),
    lastError: text('last_error'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
  },
  (t) => [index('joist_jobs_status_run_at_idx').on(t.status, t.runAt)],
);
