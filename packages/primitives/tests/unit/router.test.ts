import express from 'express';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { testActor } from '../../src/actor.js';
import { assemble, defineApp } from '../../src/app.js';
import { NotFound } from '../../src/errors.js';
import { defineModule } from '../../src/module.js';
import { defineOperation } from '../../src/operation.js';
import { can, publicAccess } from '../../src/policy.js';
import { buildRouter } from '../../src/router.js';
import { fakeStore } from './fakes.ts';

const read = can('items.read');
const search = defineOperation({
  name: 'search-items',
  kind: 'query',
  input: z.object({ q: z.string(), limit: z.number().int().max(50).default(10), archived: z.boolean().optional() }),
  output: z.object({ q: z.string(), limit: z.number(), archived: z.boolean().nullable() }),
  policy: read,
  handler: ({ input }) => ({ q: input.q, limit: input.limit, archived: input.archived ?? null }),
});
const add = defineOperation({
  name: 'add-item',
  kind: 'command',
  input: z.object({ name: z.string() }),
  output: z.object({ id: z.string() }),
  policy: publicAccess,
  handler: ({ input }) => {
    if (input.name === 'missing') throw new NotFound('nope');
    return { id: `id-${input.name}` };
  },
});
const ping = defineOperation({ name: 'ping', kind: 'query', input: z.object({}), output: z.void(), policy: publicAccess, http: { method: 'GET', path: '/api/ping' }, handler: () => {} });
const items = defineModule({ id: 'items', policies: [read], operations: [search, add, ping] });
const registry = assemble(defineApp({ name: 'router-test', modules: [items] }));

let server: Server;
let base = '';
beforeAll(async () => {
  const app = express();
  app.use(buildRouter(registry, fakeStore(), (req) => (req.header('x-test-reader') ? testActor({ permissions: ['items.read'] }) : testActor()), () => {}));
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

const reader = { 'x-test-reader': '1' };

describe('router (contracts/http-api.md)', () => {
  it('serves queries as GET /api/<module>/<operation> with typed query-string input', async () => {
    const res = await fetch(`${base}/api/items/search-items?q=pen&limit=5&archived=false`, { headers: reader });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ q: 'pen', limit: 5, archived: false });
    expect(await (await fetch(`${base}/api/items/search-items?q=pen`, { headers: reader })).json()).toEqual({ q: 'pen', limit: 10, archived: null });
  });

  it('serves commands as POST with a JSON body', async () => {
    const res = await fetch(`${base}/api/items/add-item`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'a' }) });
    expect([res.status, await res.json()]).toEqual([200, { id: 'id-a' }]);
    expect((await fetch(`${base}/api/items/add-item`)).status).toBe(404);
  });

  it('honours the http override and answers 204 for void output', async () => {
    const res = await fetch(`${base}/api/ping`);
    expect(res.status).toBe(204);
    expect(await res.text()).toBe('');
  });

  it('returns the standard error bodies and statuses', async () => {
    const bad = await fetch(`${base}/api/items/search-items?limit=500`, { headers: reader });
    expect(bad.status).toBe(400);
    expect(((await bad.json()) as { error: { issues: { path: string }[] } }).error.issues.map((i) => i.path)).toEqual(['q', 'limit']);
    const forbidden = await fetch(`${base}/api/items/search-items?q=x`);
    expect([forbidden.status, ((await forbidden.json()) as { error: { code: string } }).error.code]).toEqual([403, 'forbidden']);
    const missing = await fetch(`${base}/api/items/add-item`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"name":"missing"}' });
    expect([missing.status, await missing.json()]).toEqual([404, { error: { code: 'not_found', message: 'nope' } }]);
    const garbled = await fetch(`${base}/api/items/add-item`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{nope' });
    expect([garbled.status, ((await garbled.json()) as { error: { code: string } }).error.code]).toEqual([400, 'validation']);
  });

  it('refuses a query operation whose input is not flat, when the app is assembled', () => {
    const nested = defineOperation({ name: 'nested', kind: 'query', input: z.object({ filter: z.object({ q: z.string() }) }), output: z.void(), policy: publicAccess, handler: () => {} });
    expect(() => assemble(defineApp({ name: 'x', modules: [defineModule({ id: 'bad', operations: [nested] })] }))).toThrow(
      /operation bad.nested: a query input read from the query string must be a flat object .*field "filter"/,
    );
  });
});
