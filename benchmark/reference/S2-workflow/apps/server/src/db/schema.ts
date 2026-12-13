// Database tables. Every business table belongs to an organization (an auction house); each house only
// ever sees its own rows. Invariants that matter are constraints here too, not only checks in code.
import { sql } from 'drizzle-orm';
import { boolean, check, index, integer, pgTable, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';

const createdAt = () => timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow();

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
    /** Null until a member added by the owner sets a password from the emailed link. */
    passwordHash: text('password_hash'),
    role: text('role', { enum: ['owner', 'auctioneer', 'bidder'] }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('users_organization_idx').on(t.organizationId), check('users_role_check', sql`${t.role} in ('owner', 'auctioneer', 'bidder')`)],
);

export const sessions = pgTable('sessions', {
  /** SHA-256 of the session token; the token itself only lives in the cookie. */
  id: text('id').primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }).notNull(),
});

/** Single-use "set password" links sent to members the owner adds. */
export const passwordLinks = pgTable('password_links', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }).notNull(),
  usedAt: timestamp('used_at', { withTimezone: true, mode: 'date' }),
});

export const auctions = pgTable(
  'auctions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    startingPrice: integer('starting_price').notNull(),
    bidIncrement: integer('bid_increment').notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true, mode: 'date' }).notNull(),
    status: text('status', { enum: ['draft', 'published', 'live', 'closed'] }).notNull().default('draft'),
    createdById: uuid('created_by_id').notNull().references(() => users.id),
    winnerId: uuid('winner_id').references(() => users.id),
    closedAt: timestamp('closed_at', { withTimezone: true, mode: 'date' }),
    closedAutomatically: boolean('closed_automatically').notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [
    index('auctions_organization_idx').on(t.organizationId),
    index('auctions_live_ends_at_idx').on(t.status, t.endsAt),
    check('auctions_status_check', sql`${t.status} in ('draft', 'published', 'live', 'closed')`),
    check('auctions_prices_check', sql`${t.startingPrice} > 0 and ${t.bidIncrement} > 0`),
  ],
);

export const bids = pgTable(
  'bids',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    auctionId: uuid('auction_id').notNull().references(() => auctions.id, { onDelete: 'cascade' }),
    bidderId: uuid('bidder_id').notNull().references(() => users.id),
    amount: integer('amount').notNull(),
    placedAt: timestamp('placed_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  },
  (t) => [
    // Two bids of the same amount: the one committed first wins, the other fails here.
    unique('bids_auction_amount_unique').on(t.auctionId, t.amount),
    check('bids_amount_check', sql`${t.amount} > 0`),
  ],
);
