// A disposable PostgreSQL for tests on a real database (`*.db.test.ts`): the image pinned in
// compose.yaml (one pin for the app, its tests and CI), with every migration of apps/api/drizzle
// applied, the way the app applies them at start.
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const here = (rel: string) => fileURLToPath(new URL(rel, import.meta.url));

export function postgresImage(): string {
  const m = /image:\s*(postgres:[^\s]+@sha256:[0-9a-f]{64})/.exec(readFileSync(here('../../../../compose.yaml'), 'utf8'));
  if (!m) throw new Error('No pinned postgres image in compose.yaml');
  return m[1] as string;
}

export interface TestDatabase {
  container: StartedPostgreSqlContainer;
  pool: pg.Pool;
  db: NodePgDatabase;
  url: string;
  stop(): Promise<void>;
}

export async function startDatabase(): Promise<TestDatabase> {
  const container = await new PostgreSqlContainer(postgresImage()).start();
  const url = container.getConnectionUri();
  const pool = new pg.Pool({ connectionString: url, max: 10 });
  pool.on('error', () => {});
  const db = drizzle(pool);
  await migrate(db, { migrationsFolder: here('../../drizzle') });
  return {
    container,
    pool,
    db,
    url,
    stop: async () => {
      await pool.end().catch(() => {});
      await container.stop();
    },
  };
}
