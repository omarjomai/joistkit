// Database tables. Every candidate carries organization_id: each agency only ever sees its own
// rows. Invariants that matter are constraints here too, not only checks in code.
import { sql } from 'drizzle-orm';
import { check, index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

const createdAt = () => timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow();

/** A recruitment agency. */
export const organizations = pgTable('organizations', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  createdAt: createdAt(),
});

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    email: text('email').notNull().unique(),
    passwordHash: text('password_hash').notNull(),
    role: text('role', { enum: ['owner'] }).notNull(),
    /** Language of the screens, applied at sign-in. */
    language: text('language', { enum: ['en', 'ar'] }).notNull().default('en'),
    createdAt: createdAt(),
  },
  (t) => [
    index('users_organization_idx').on(t.organizationId),
    check('users_role_check', sql`${t.role} in ('owner')`),
    check('users_language_check', sql`${t.language} in ('en', 'ar')`),
  ],
);

export const sessions = pgTable('sessions', {
  /** SHA-256 of the session token; the token itself only lives in the cookie. */
  id: text('id').primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }).notNull(),
});

export const candidates = pgTable(
  'candidates',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
    fullName: text('full_name').notNull(),
    nationality: text('nationality').notNull(),
    age: integer('age').notNull(),
    yearsOfExperience: integer('years_of_experience').notNull(),
    languages: text('languages').array().notNull(),
    /** Whole currency units per month. */
    monthlySalary: integer('monthly_salary').notNull(),
    status: text('status', { enum: ['available', 'reserved', 'hired'] }).notNull().default('available'),
    createdAt: createdAt(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  },
  (t) => [
    index('candidates_organization_name_idx').on(t.organizationId, t.fullName),
    check('candidates_status_check', sql`${t.status} in ('available', 'reserved', 'hired')`),
    check('candidates_age_check', sql`${t.age} between 18 and 70`),
    check('candidates_experience_check', sql`${t.yearsOfExperience} between 0 and 50`),
    check('candidates_salary_check', sql`${t.monthlySalary} > 0`),
    check('candidates_languages_check', sql`cardinality(${t.languages}) > 0`),
  ],
);
