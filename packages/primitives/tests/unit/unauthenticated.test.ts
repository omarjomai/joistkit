// Spec 006 T008 (contracts/package-changes.md item 2): a signed-out caller of a non-public
// operation is `unauthenticated` (401); a signed-in caller without the permission stays
// `forbidden` (403); public operations are unchanged.
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { anonymousActor, testActor } from '../../src/actor.js';
import { assemble, defineApp, type RegisteredOperation } from '../../src/app.js';
import { toErrorResponse } from '../../src/errors.js';
import { executeOperation } from '../../src/executor.js';
import { defineModule } from '../../src/module.js';
import { defineOperation } from '../../src/operation.js';
import { can, publicAccess, signedIn } from '../../src/policy.js';
import { fakeStore } from './fakes.ts';

const manage = can('club.manage');
const ok = z.object({ ok: z.boolean() });
const make = (name: string, policy: typeof manage | typeof signedIn | typeof publicAccess) =>
  defineOperation({ name, kind: 'command', input: z.object({}), output: ok, policy, handler: () => ({ ok: true }) });
const club = defineModule({ id: 'club', policies: [manage], operations: [make('manage', manage), make('member', signedIn), make('open', publicAccess)] });
const registry = assemble(defineApp({ name: 'unauthenticated', modules: [club] }));
const op = (name: string) => registry.operations.find((o) => o.def.name === name) as RegisteredOperation;
const outcome = async (name: string, actor = anonymousActor) => {
  const store = fakeStore();
  const result = await executeOperation(registry, store, op(name), {}, actor).then(
    (value) => ({ status: 200, body: value }),
    (err: unknown) => toErrorResponse(err, () => {}),
  );
  return { ...result, transactions: store.commits + store.rollbacks };
};

describe('the signed-out outcome (item 2)', () => {
  it('refuses a signed-out caller of a permission or signedIn operation with 401, before any transaction', async () => {
    for (const name of ['manage', 'member']) {
      const r = await outcome(name);
      expect([name, r.status, (r.body as { error: { code: string } }).error.code, r.transactions]).toEqual([name, 401, 'unauthenticated', 0]);
    }
  });

  it('keeps 403 for a signed-in caller without the permission', async () => {
    const r = await outcome('manage', testActor({ permissions: [] }));
    expect([r.status, (r.body as { error: { code: string } }).error.code]).toEqual([403, 'forbidden']);
  });

  it('lets anyone call a public operation, and a signed-in caller a signedIn one', async () => {
    expect((await outcome('open')).status).toBe(200);
    expect((await outcome('member', testActor())).status).toBe(200);
    expect((await outcome('manage', testActor({ permissions: ['club.manage'] }))).status).toBe(200);
  });
});
