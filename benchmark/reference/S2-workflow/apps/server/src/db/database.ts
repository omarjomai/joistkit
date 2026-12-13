import { Inject } from '@nestjs/common';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import * as schema from './schema.js';

export type Database = NodePgDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];

export const DATABASE = Symbol('DATABASE');
/** Constructor-parameter decorator for the database. */
export const InjectDb = () => Inject(DATABASE);

export function createDatabase(url: string): { db: Database; pool: pg.Pool } {
  const pool = new pg.Pool({ connectionString: url, max: 10 });
  return { db: drizzle(pool, { schema }), pool };
}

/** Applies pending migrations, waiting for the database to accept connections first. */
export async function migrateWithRetry(db: Database, attempts = 30): Promise<void> {
  const migrationsFolder = fileURLToPath(new URL('../../drizzle', import.meta.url));
  for (let i = 1; ; i++) {
    try {
      await migrate(db, { migrationsFolder });
      return;
    } catch (err) {
      if (i >= attempts || !isConnectionError(err)) throw err;
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
}

function isConnectionError(err: unknown): boolean {
  const code = (err as { code?: string; cause?: { code?: string } }).code ?? (err as { cause?: { code?: string } }).cause?.code;
  return code === 'ECONNREFUSED' || code === 'ENOTFOUND' || code === '57P03';
}
