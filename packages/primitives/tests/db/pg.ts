// A disposable PostgreSQL for the real-database tests (research R11): the template's pinned image
// (read from templates/web-business/compose.yaml, so there is one pin), with the primitives'
// runtime migration applied. Each test file starts its own and stops it in afterAll.
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { drizzle } from 'drizzle-orm/node-postgres';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import type { Database } from '../../src/context.js';

const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');

export function postgresImage(): string {
  const m = /image:\s*(postgres:[^\s]+@sha256:[0-9a-f]{64})/.exec(read('../../../../templates/web-business/compose.yaml'));
  if (!m) throw new Error('No pinned postgres image in templates/web-business/compose.yaml');
  return m[1] as string;
}

export const runtimeMigration = (): string[] =>
  read('../../src/migrations/0000_joist_runtime.sql')
    .split('--> statement-breakpoint')
    .map((s) => s.trim())
    .filter(Boolean);

export interface TestDatabase {
  container: StartedPostgreSqlContainer;
  pool: pg.Pool;
  db: Database;
  url: string;
  /** Runs extra DDL, for fixture tables. */
  exec(sql: string): Promise<void>;
  stop(): Promise<void>;
}

export async function startDatabase(): Promise<TestDatabase> {
  const container = await new PostgreSqlContainer(postgresImage()).start();
  const url = container.getConnectionUri();
  const pool = new pg.Pool({ connectionString: url, max: 10 });
  pool.on('error', () => {});
  for (const statement of runtimeMigration()) await pool.query(statement);
  return {
    container,
    pool,
    db: drizzle(pool),
    url,
    exec: async (sql) => {
      await pool.query(sql);
    },
    stop: async () => {
      await pool.end().catch(() => {});
      await container.stop();
    },
  };
}
