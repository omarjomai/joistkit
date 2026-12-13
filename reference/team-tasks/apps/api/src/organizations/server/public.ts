// What other modules may use from module organizations (spec 006 research R6; rule 1).
import type { Database, Transaction } from '@joistkit/primitives';
import { inArray } from 'drizzle-orm';
import { organizations } from './schema.js';

export { created } from './events.js';
export { organizations };

/** Names and slugs of organizations by id. */
export async function organizationsByIds(db: Database | Transaction, ids: readonly string[]): Promise<Map<string, { id: string; name: string; slug: string }>> {
  if (ids.length === 0) return new Map();
  const t = organizations.table;
  const rows = await db.select({ id: t.id, name: t.name, slug: t.slug }).from(t).where(inArray(t.id, [...new Set(ids)]));
  return new Map(rows.map((r) => [r.id, r]));
}
