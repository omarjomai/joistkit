import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { testActor } from '../../src/actor.js';
import { assemble, defineApp, type RegisteredOperation } from '../../src/app.js';
import { JoistError, toErrorResponse } from '../../src/errors.js';
import { Conflict, NotFound, Unavailable } from '../../src/errors.js';
import { executeOperation } from '../../src/executor.js';
import { defineModule } from '../../src/module.js';
import { defineOperation } from '../../src/operation.js';
import { can, publicAccess } from '../../src/policy.js';
import { fakeStore } from './fakes.ts';

const write = can('demo.write');
const calls: string[] = [];
const create = defineOperation({
  name: 'create',
  kind: 'command',
  input: z.object({ title: z.string().min(2), tags: z.array(z.string()).optional(), secret: z.string().optional() }),
  output: z.object({ id: z.string(), title: z.string() }),
  policy: write,
  audit: true,
  handler: ({ input }) => {
    calls.push(`create:${input.title}`);
    // Extra fields (a stored hash, for example) must not reach the caller.
    return { id: 'n1', title: input.title, passwordHash: 'x' } as { id: string; title: string };
  },
});
const failing = defineOperation({
  name: 'failing',
  kind: 'command',
  input: z.object({ kind: z.enum(['not-found', 'conflict', 'unavailable', 'boom']) }),
  output: z.object({}),
  policy: write,
  audit: true,
  handler: ({ input }) => {
    if (input.kind === 'not-found') throw new NotFound('no such note');
    if (input.kind === 'conflict') throw new Conflict('taken');
    if (input.kind === 'unavailable') throw new Unavailable();
    throw new Error('secret internals');
  },
});
const wrongShape = defineOperation({
  name: 'wrong-shape',
  kind: 'query',
  input: z.object({}),
  output: z.object({ count: z.number() }),
  policy: publicAccess,
  handler: () => ({ count: 'many' }) as unknown as { count: number },
});
const plain = defineOperation({ name: 'plain', kind: 'command', input: z.object({ id: z.string() }), output: z.void(), policy: write, handler: () => {} });

const demo = defineModule({ id: 'demo', policies: [write], operations: [create, failing, wrongShape, plain], entities: [] });
const registry = assemble(defineApp({ name: 'unit', modules: [demo] }));
const op = (name: string) => registry.operations.find((o) => o.def.name === name) as RegisteredOperation;
const writer = testActor({ permissions: ['demo.write'] });

describe('executor', () => {
  it('rejects invalid input with field paths, before any transaction', async () => {
    const store = fakeStore();
    const err = await executeOperation(registry, store, op('create'), { title: 'x', tags: [1] }, writer).catch((e: unknown) => e);
    expect(toErrorResponse(err).body.error).toEqual({
      code: 'validation',
      message: 'Invalid input',
      issues: [
        { path: 'title', message: expect.stringContaining('>=2') },
        { path: 'tags.0', message: expect.stringContaining('expected string') },
      ],
    });
    expect(store.commits + store.rollbacks).toBe(0);
  });

  it('checks the policy before the handler runs', async () => {
    const store = fakeStore();
    calls.length = 0;
    const err = await executeOperation(registry, store, op('create'), { title: 'ok' }, testActor()).catch((e: unknown) => e);
    expect((err as JoistError).code).toBe('forbidden');
    expect(calls).toEqual([]);
    expect(store.commits + store.rollbacks).toBe(0);
  });

  it('runs in one transaction, strips undeclared output fields and audits once on success', async () => {
    const store = fakeStore();
    const out = await executeOperation(registry, store, op('create'), { title: 'Hello', secret: 's3' }, writer);
    expect(out).toEqual({ id: 'n1', title: 'Hello' });
    expect(store.commits).toBe(1);
    expect(store.audits).toEqual([{ operation: 'demo.create', userId: 'test-user', organizationId: 'test-org', subjectId: 'n1', input: { title: 'Hello', secret: 's3' } }]);
  });

  it('maps thrown NotFound, Conflict, Unavailable and unexpected errors, and never audits a failure', async () => {
    const store = fakeStore();
    const outcome = async (kind: string) => toErrorResponse(await executeOperation(registry, store, op('failing'), { kind }, writer).catch((e: unknown) => e), () => {});
    expect((await outcome('not-found')).status).toBe(404);
    expect((await outcome('conflict')).status).toBe(409);
    expect((await outcome('unavailable')).status).toBe(503);
    expect(await outcome('boom')).toEqual({ status: 500, body: { error: { code: 'internal', message: 'Internal error' } } });
    expect(store.rollbacks).toBe(4);
    expect(store.audits).toEqual([]);
  });

  it('treats output that breaks the output schema as an internal error', async () => {
    const err = await executeOperation(registry, fakeStore(), op('wrong-shape'), {}, writer).catch((e: unknown) => e);
    expect((err as JoistError).code).toBe('internal');
    expect((err as Error).message).toMatch(/demo.wrong-shape returned output that does not match/);
  });

  it('does not audit unless asked, and returns undefined for void output', async () => {
    const store = fakeStore();
    expect(await executeOperation(registry, store, op('plain'), { id: 'a' }, writer)).toBeUndefined();
    expect(store.audits).toEqual([]);
    expect(store.commits).toBe(1);
  });
});
