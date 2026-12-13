// Starts the "notes" fixture app over HTTP on a disposable PostgreSQL: the runtime tables, the
// fixture's tables (DDL generated from its entities by drizzle-kit), and createServer.
import type { NestExpressApplication } from '@nestjs/platform-express';
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api';
import type { AddressInfo } from 'node:net';
import { assemble } from '../../src/app.js';
import { createServer, type ServerOptions } from '../../src/server.js';
import { headerActor } from '../fixture/actor.ts';
import app from '../fixture/app.ts';
import { afterAll, beforeAll } from 'vitest';
import { startDatabase, type TestDatabase } from './pg.ts';

/** A caller in organization org-a with every "notes" permission. */
export const alice = { userId: 'alice', organizationId: 'org-a', permissions: ['notes.create', 'notes.read', 'notes.archive'] };

export async function fixtureDdl(): Promise<string[]> {
  const tables = Object.fromEntries(assemble(app).entities.map((e) => [e.tableName, e.table]));
  return generateMigration(generateDrizzleJson({}), generateDrizzleJson(tables));
}

export interface Fixture {
  t: TestDatabase;
  nest: NestExpressApplication;
  base: string;
  call(method: 'GET' | 'POST', path: string, actor: object | null, body?: unknown): Promise<{ status: number; body: any }>;
  count(sql: string): Promise<number>;
  pool(): TestDatabase['pool'];
  close(): Promise<void>;
}

export async function startFixture(options: Partial<ServerOptions> = { worker: false }): Promise<Fixture> {
  const t = await startDatabase();
  for (const statement of await fixtureDdl()) await t.exec(statement);
  const nest = await createServer(app, { db: t.db, actorResolver: headerActor, ...options });
  await nest.listen(0, '127.0.0.1');
  const base = `http://127.0.0.1:${(nest.getHttpServer().address() as AddressInfo).port}`;
  return {
    t,
    nest,
    base,
    async call(method, path, actor, body) {
      const headers: Record<string, string> = {};
      if (actor) headers['x-test-actor'] = JSON.stringify(actor);
      if (body !== undefined) headers['content-type'] = 'application/json';
      const res = await fetch(`${base}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
      const text = await res.text();
      return { status: res.status, body: text ? JSON.parse(text) : undefined };
    },
    pool: () => t.pool,
    async count(sql) {
      const r = await t.pool.query<{ n: number }>(`select count(*)::int as n from ${sql}`);
      return r.rows[0]?.n ?? 0;
    },
    async close() {
      await nest.close();
      await t.stop();
    },
  };
}

/**
 * Starts the fixture before the file's tests and stops it after. The returned object forwards to
 * the started fixture, so tests use it directly.
 */
export function useFixture(options?: Partial<ServerOptions>): Fixture {
  let f: Fixture | undefined;
  beforeAll(async () => {
    f = await startFixture(options);
  });
  afterAll(async () => {
    await f?.close();
  });
  return new Proxy({} as Fixture, {
    get(_target, key) {
      if (!f) throw new Error('the fixture is not started');
      return f[key as keyof Fixture];
    },
  });
}
