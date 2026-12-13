import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { assemble, defineApp, type ModuleEntry } from '../../src/app.js';
import { defineEvent } from '../../src/event.js';
import { defineJob } from '../../src/job.js';
import { defineModule } from '../../src/module.js';
import { defineOperation } from '../../src/operation.js';
import { publicAccess } from '../../src/policy.js';

const op = (name: string, http?: { method: 'GET' | 'POST'; path: string }) =>
  defineOperation({ name, kind: 'command', input: z.object({}), output: z.void(), policy: publicAccess, http, handler: () => {} });
const shop = defineModule({ id: 'shop', config: z.object({ currency: z.string().length(3), maxItems: z.number().int().positive().default(50) }), operations: [op('buy')] });
const app = (...modules: ModuleEntry[]) => defineApp({ name: 'assembly', modules: modules as never });

describe('app assembly (FR-019, quickstart V5)', () => {
  it('assembles valid configuration, parsed with defaults', () => {
    const r = assemble(app(shop.configure({ currency: 'EUR' })));
    expect(r.config.get('shop')).toEqual({ currency: 'EUR', maxItems: 50 });
    expect(r.operations.map((o) => `${o.method} ${o.path}`)).toEqual(['POST /api/shop/buy']);
  });

  it('fails on invalid runtime configuration, naming the module and the field', () => {
    const fromEnv: unknown = { currency: 'EURO' };
    expect(() => assemble(app(shop.configure(fromEnv as { currency: string })))).toThrow(/^module shop: config\.currency: Too big: expected string to have exactly 3 characters$/);
    expect(() => assemble(app(shop))).toThrow(/^module shop: config\.currency: /);
  });

  it('fails on a duplicate module id', () => {
    expect(() => assemble(app(shop.configure({ currency: 'EUR' }), shop.configure({ currency: 'USD' })))).toThrow('duplicate module shop: it is listed twice in app assembly');
  });

  it('fails on a duplicate operation, event or job name, naming both places', () => {
    expect(() => assemble(app(defineModule({ id: 'a', operations: [op('x'), op('x')] })))).toThrow('duplicate operation a.x in module a');
    const shared = op('shared');
    expect(() => assemble(app(defineModule({ id: 'a', operations: [shared] }), defineModule({ id: 'b', operations: [shared] })))).toThrow('operation shared is listed in module a and module b');
    const ev = defineEvent({ name: 'done', payload: z.object({}) });
    expect(() => assemble(app(defineModule({ id: 'a', events: [ev] }), defineModule({ id: 'b', events: [ev] })))).toThrow('event done is listed in module a and module b');
    const ev2 = defineEvent({ name: 'done', payload: z.object({}) });
    expect(() => assemble(app(defineModule({ id: 'a', events: [ev, ev2] })))).toThrow('duplicate event a.done in module a');
    const job = defineJob({ name: 'sync', payload: z.object({}), handler: () => {} });
    const job2 = defineJob({ name: 'sync', payload: z.object({}), handler: () => {} });
    expect(() => assemble(app(defineModule({ id: 'a', jobs: [job, job2] })))).toThrow('duplicate job a.sync in module a');
    expect(() => assemble(app(defineModule({ id: 'a', jobs: [job] }), defineModule({ id: 'b', jobs: [job] })))).toThrow('job sync is listed in module a and module b');
  });

  it('fails on a duplicate route, naming both operations', () => {
    const a = defineModule({ id: 'a', operations: [op('one', { method: 'POST', path: '/api/same' })] });
    const b = defineModule({ id: 'b', operations: [op('two', { method: 'POST', path: '/api/same' })] });
    expect(() => assemble(app(a, b))).toThrow('duplicate route POST /api/same: operation a.one and operation b.two');
  });

  it('fails on a query operation with a non-flat input', () => {
    const q = defineOperation({ name: 'find', kind: 'query', input: z.object({ ids: z.array(z.string()) }), output: z.void(), policy: publicAccess, handler: () => {} });
    expect(() => assemble(app(defineModule({ id: 'a', operations: [q] })))).toThrow(/operation a.find: a query input read from the query string must be a flat object/);
  });

  it('defaults a module\'s commands to audited when it asks for it, unless the operation says otherwise', () => {
    const quiet = defineOperation({ name: 'quiet', kind: 'command', input: z.object({}), output: z.void(), policy: publicAccess, audit: false, handler: () => {} });
    const read = defineOperation({ name: 'read', kind: 'query', input: z.object({}), output: z.void(), policy: publicAccess, handler: () => {} });
    const r = assemble(app(defineModule({ id: 'a', auditCommands: true, operations: [op('loud'), quiet, read] })));
    expect(r.operations.map((o) => [o.fullName, o.audit])).toEqual([['a.loud', true], ['a.quiet', false], ['a.read', false]]);
  });
});
