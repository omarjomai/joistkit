import type { Database } from '@joistkit/primitives';
import { createServer } from '@joistkit/primitives';
import type { AddressInfo } from 'node:net';
import { describe, expect, it } from 'vitest';
import app from '../src/app.js';

// FR-012 (003), FR-015 (004): GET /api/health is the public system.health operation. 200 when the
// database answers; otherwise 503 with the standard "unavailable" error body.
const answering = { transaction: async (fn: (tx: unknown) => unknown) => fn({ execute: async () => ({ rows: [] }) }) };
const down = {
  transaction: async () => {
    throw Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:55432'), { code: 'ECONNREFUSED' });
  },
};

async function getHealth(db: unknown): Promise<{ status: number; body: unknown }> {
  const nest = await createServer(app, { db: db as Database, worker: false, logger: [], publicUrl: 'http://app.test' });
  await nest.listen(0, '127.0.0.1');
  try {
    const { port } = nest.getHttpServer().address() as AddressInfo;
    const res = await fetch(`http://127.0.0.1:${port}/api/health`);
    return { status: res.status, body: await res.json() };
  } finally {
    await nest.close();
  }
}

describe('system.health', () => {
  it('200 ok when the database answers', async () => {
    const res = await getHealth(answering);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', database: 'ok' });
  });

  it('503 unavailable when the database is down', async () => {
    const res = await getHealth(down);
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ error: { code: 'unavailable', message: 'The database is unavailable', retryable: true } });
  });
});
