import { sql } from 'drizzle-orm';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

export type Database = NodePgDatabase;

export function createDatabase(url: string): { db: Database; pool: pg.Pool } {
  const pool = new pg.Pool({ connectionString: url, max: 10 });
  // An idle connection that the database drops (a restart, a stopped container) is reported here.
  // Without a listener Node would exit; with it the app keeps running, health answers 503, and the
  // pool reconnects once the database is back.
  pool.on('error', (err) => console.error(`Database connection lost: ${err.message}`));
  return { db: drizzle(pool), pool };
}

const MIGRATIONS = fileURLToPath(new URL('../drizzle', import.meta.url));

async function appliedCount(db: Database): Promise<number> {
  const exists = await db.execute<{ t: string | null }>(sql`select to_regclass('drizzle.__drizzle_migrations')::text as t`);
  if (!exists.rows[0]?.t) return 0;
  const rows = await db.execute<{ n: number }>(sql`select count(*)::int as n from drizzle.__drizzle_migrations`);
  return rows.rows[0]?.n ?? 0;
}

/**
 * Applies pending migrations (FR-013), waiting up to `attempts` seconds for the database to accept
 * connections. Each migration runs in a transaction, so a failure leaves nothing half-applied.
 * Returns how many migrations this run applied.
 */
export async function migrateWithRetry(db: Database, attempts = 30): Promise<number> {
  for (let i = 1; ; i++) {
    try {
      const before = await appliedCount(db);
      await migrate(db, { migrationsFolder: MIGRATIONS });
      return (await appliedCount(db)) - before;
    } catch (err) {
      if (i >= attempts || !isConnectionError(err)) throw err;
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
}

export function isConnectionError(err: unknown): boolean {
  const e = err as { code?: string; cause?: { code?: string } };
  const code = e.code ?? e.cause?.code;
  return code === 'ECONNREFUSED' || code === 'ENOTFOUND' || code === 'EAI_AGAIN' || code === '57P03';
}
