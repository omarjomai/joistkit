import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { testActor } from '../../src/actor.js';
import { assemble, defineApp } from '../../src/app.js';
import { executeOperation } from '../../src/executor.js';
import { defineJob } from '../../src/job.js';
import { defineModule } from '../../src/module.js';
import { defineOperation } from '../../src/operation.js';
import { can } from '../../src/policy.js';
import { fakeStore } from './fakes.ts';

const send = defineJob({ name: 'send-mail', payload: z.object({ to: z.email(), retries: z.number().int().optional() }), handler: () => {} });
const invite = can('people.invite');
const inviteOp = defineOperation({
  name: 'invite',
  kind: 'command',
  input: z.object({ email: z.string(), fail: z.boolean().default(false) }),
  output: z.void(),
  policy: invite,
  handler: async ({ input, enqueue }) => {
    await enqueue(send, { to: input.email });
    if (input.fail) throw new Error('failed after enqueuing');
  },
});
const people = defineModule({ id: 'people', policies: [invite], operations: [inviteOp], jobs: [send] });
const registry = assemble(defineApp({ name: 'jobs', modules: [people] }));
const actor = testActor({ userId: 'u1', organizationId: 'o1', permissions: ['people.invite'] });

describe('jobs (FR-017, research R8)', () => {
  it('defaults maxAttempts to 3 and validates its options', () => {
    expect(send.maxAttempts).toBe(3);
    expect(defineJob({ name: 'x', payload: z.object({}), maxAttempts: 1, handler: () => {} }).maxAttempts).toBe(1);
    expect(() => defineJob({ name: 'x', payload: z.object({}), maxAttempts: 0, handler: () => {} })).toThrow(/maxAttempts must be a positive integer/);
    expect(() => defineJob({ name: 'Send Mail', payload: z.object({}), handler: () => {} })).toThrow(/kebab-case/);
  });

  it('enqueues inside the transaction, as <module>.<job>, with the payload and the enqueuing actor', async () => {
    const store = fakeStore();
    await executeOperation(registry, store, registry.operations[0]!, { email: 'a@example.com' }, actor);
    expect(store.jobs).toEqual([{ job: 'people.send-mail', payload: { to: 'a@example.com' }, actor: { userId: 'u1', organizationId: 'o1', permissions: ['people.invite'] }, maxAttempts: 3 }]);
  });

  it('enqueues nothing when the operation fails after enqueuing', async () => {
    const store = fakeStore();
    await expect(executeOperation(registry, store, registry.operations[0]!, { email: 'a@example.com', fail: true }, actor)).rejects.toThrow('failed after enqueuing');
    expect(store.jobs).toEqual([]);
  });

  it('checks the payload at run time too (enqueue typing is also checked at compile time, case g)', async () => {
    const store = fakeStore();
    const err = await executeOperation(registry, store, registry.operations[0]!, { email: 'not-an-email' }, actor).catch((e: unknown) => e);
    expect((err as Error).message).toMatch(/job people.send-mail: invalid payload/);
    expect(store.jobs).toEqual([]);
  });
});
