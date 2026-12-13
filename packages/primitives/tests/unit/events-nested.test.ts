// Spec 006 T005 (research section 1, read from executor.ts): an event emitted by an event handler
// runs its own handlers in the operation's transaction, and an error thrown by such a handler is
// the operation's outcome and rolls everything back. Reference app #1's sign-up chain relies on it
// (auth.signed-up → organizations.created → the owner membership).
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { testActor } from '../../src/actor.js';
import { assemble, defineApp } from '../../src/app.js';
import { Conflict, toErrorResponse } from '../../src/errors.js';
import { defineEvent, on } from '../../src/event.js';
import { executeOperation } from '../../src/executor.js';
import { defineModule } from '../../src/module.js';
import { defineOperation } from '../../src/operation.js';
import { publicAccess } from '../../src/policy.js';
import { numberedStore } from './numbered-store.ts';

const seen: string[] = [];
const signedUp = defineEvent({ name: 'signed-up', payload: z.object({ name: z.string() }) });
const created = defineEvent({ name: 'created', payload: z.object({ name: z.string() }) });
const createOrganization = on(signedUp, async ({ payload, db, emit }) => {
  seen.push(`organization:${(db as unknown as { id: number }).id}`);
  await emit(created, { name: payload.name });
});
const createOwner = on(created, ({ payload, db }) => {
  seen.push(`owner:${(db as unknown as { id: number }).id}`);
  if (payload.name === 'taken') throw new Conflict('the owner membership exists');
});
const signUp = defineOperation({
  name: 'sign-up',
  kind: 'command',
  input: z.object({ name: z.string() }),
  output: z.object({ ok: z.boolean() }),
  policy: publicAccess,
  audit: true,
  handler: async ({ input, db, emit }) => {
    seen.push(`operation:${(db as unknown as { id: number }).id}`);
    await emit(signedUp, { name: input.name });
    return { ok: true };
  },
});
const auth = defineModule({ id: 'auth', operations: [signUp], events: [signedUp] });
const organizations = defineModule({ id: 'organizations', events: [created], handlers: [createOrganization] });
const members = defineModule({ id: 'members', handlers: [createOwner] });
const registry = assemble(defineApp({ name: 'nested-events', modules: [auth, organizations, members] }));
const op = registry.operations[0]!;

describe('nested events (spec 006 T005)', () => {
  it('runs a handler-emitted event in the same transaction as the operation', async () => {
    seen.length = 0;
    const store = numberedStore();
    await executeOperation(registry, store, op, { name: 'acme' }, testActor());
    expect(seen).toEqual(['operation:1', 'organization:1', 'owner:1']);
    expect([store.commits, store.rollbacks, store.audits.length]).toEqual([1, 0, 1]);
  });

  it('makes a nested handler error the outcome and rolls the whole call back', async () => {
    seen.length = 0;
    const store = numberedStore();
    const err = await executeOperation(registry, store, op, { name: 'taken' }, testActor()).catch((e: unknown) => e);
    expect(toErrorResponse(err, () => {}).body.error).toEqual({ code: 'conflict', message: 'the owner membership exists' });
    expect(seen).toEqual(['operation:1', 'organization:1', 'owner:1']);
    expect([store.commits, store.rollbacks, store.audits.length]).toEqual([0, 1, 0]);
  });
});
