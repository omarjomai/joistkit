import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { testActor } from '../../src/actor.js';
import { assemble, defineApp } from '../../src/app.js';
import { defineEvent, on } from '../../src/event.js';
import { executeOperation } from '../../src/executor.js';
import { defineModule } from '../../src/module.js';
import { defineOperation } from '../../src/operation.js';
import { can } from '../../src/policy.js';
import { numberedStore } from './numbered-store.ts';

const seen: string[] = [];
const placed = defineEvent({ name: 'placed', payload: z.object({ orderId: z.string(), total: z.number().nonnegative() }) });
const first = on(placed, ({ payload, db }) => {
  seen.push(`first:${payload.orderId}:${(db as unknown as { id: number }).id}`);
});
const second = on(placed, ({ payload, db }) => {
  seen.push(`second:${payload.orderId}:${(db as unknown as { id: number }).id}`);
  if (payload.orderId === 'bad') throw new Error('handler failed');
});
const place = can('orders.place');
const placeOrder = defineOperation({
  name: 'place-order',
  kind: 'command',
  input: z.object({ orderId: z.string(), total: z.number() }),
  output: z.object({ ok: z.boolean() }),
  policy: place,
  audit: true,
  handler: async ({ input, emit, db }) => {
    seen.push(`op:${(db as unknown as { id: number }).id}`);
    await emit(placed, { orderId: input.orderId, total: input.total });
    return { ok: true };
  },
});
const orders = defineModule({ id: 'orders', policies: [place], operations: [placeOrder], events: [placed], handlers: [first, second] });
const registry = assemble(defineApp({ name: 'events', modules: [orders] }));
const op = registry.operations[0]!;
const actor = testActor({ permissions: ['orders.place'] });

describe('events (FR-016, option A)', () => {
  it('defineEvent validates its name and on() needs an event', () => {
    expect(() => defineEvent({ name: 'Bad Name', payload: z.object({}) })).toThrow(/kebab-case/);
    expect(() => on('orders.placed' as never, () => {})).toThrow(/must be an event from defineEvent/);
  });

  it('runs the handlers in registration order, in the operation transaction', async () => {
    seen.length = 0;
    const store = numberedStore();
    await executeOperation(registry, store, op, { orderId: 'o1', total: 5 }, actor);
    expect(seen).toEqual(['op:1', 'first:o1:1', 'second:o1:1']);
    expect([store.commits, store.audits.length]).toEqual([1, 1]);
  });

  it('validates the payload when emitting', async () => {
    const err = await executeOperation(registry, numberedStore(), op, { orderId: 'o2', total: -1 }, actor).catch((e: unknown) => e);
    expect((err as Error).message).toMatch(/event orders.placed: invalid payload/);
  });

  it('a handler error aborts the operation: rolled back, not audited', async () => {
    seen.length = 0;
    const store = numberedStore();
    const err = await executeOperation(registry, store, op, { orderId: 'bad', total: 1 }, actor).catch((e: unknown) => e);
    expect((err as Error).message).toBe('handler failed');
    expect([store.commits, store.rollbacks, store.audits.length]).toEqual([0, 1, 0]);
    expect(seen).toEqual(['op:1', 'first:bad:1', 'second:bad:1']);
  });

  it('refuses at assembly a handler for an event no module lists', () => {
    const stray = defineEvent({ name: 'stray', payload: z.object({}) });
    const m = defineModule({ id: 'other', handlers: [on(stray, () => {})] });
    expect(() => assemble(defineApp({ name: 'x', modules: [m] }))).toThrow('module other: a handler is registered for event "stray", which no module lists in its events');
  });
});
