// One disposable database and the real server per test file (spec 006 module tests).
import { afterAll, beforeAll } from 'vitest';
import { startDatabase, type TestDatabase } from './database.js';
import type { WorkerOptions } from '@joistkit/primitives';
import { startServer, type TestServer } from './server.js';

export interface TestEnvironment {
  readonly t: TestDatabase;
  readonly server: TestServer;
  /** Rows of a SQL query on the test database. */
  rows<T = Record<string, unknown>>(text: string, values?: unknown[]): Promise<T[]>;
}

/** Starts the database and the server before the file's tests and stops both after them. */
export function useServer(options: { worker?: WorkerOptions } = {}): TestEnvironment {
  const env = {
    async rows<T>(text: string, values: unknown[] = []) {
      return (await env.t.pool.query(text, values)).rows as T[];
    },
  } as TestEnvironment & { t: TestDatabase; server: TestServer };
  beforeAll(async () => {
    env.t = await startDatabase();
    env.server = await startServer(env.t.db, options);
  });
  afterAll(async () => {
    await env.server?.close();
    await env.t?.stop();
  });
  return env;
}
