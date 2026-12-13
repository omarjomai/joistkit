// Reads of people for other modules (spec 006 research R6): names, emails and languages by id, and
// the account of an email. Other modules never read auth's tables themselves.
import type { Database, Transaction } from '@joistkit/primitives';
import { eq, inArray } from 'drizzle-orm';
import { users } from './schema.js';

type Db = Database | Transaction;

export interface Person {
  id: string;
  name: string;
  email: string;
  language: 'ar' | 'en';
}

export async function usersByIds(db: Db, ids: readonly string[]): Promise<Map<string, Person>> {
  if (ids.length === 0) return new Map();
  const t = users.table;
  const rows = await db.select({ id: t.id, name: t.name, email: t.email, language: t.language }).from(t).where(inArray(t.id, [...new Set(ids)]));
  return new Map(rows.map((r) => [r.id, r]));
}

/** The account of a normalized email, or null. */
export async function userIdByEmail(db: Db, email: string): Promise<string | null> {
  const [row] = await db.select({ id: users.table.id }).from(users.table).where(eq(users.table.email, email)).limit(1);
  return row?.id ?? null;
}
