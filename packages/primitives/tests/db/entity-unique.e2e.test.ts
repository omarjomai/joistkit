// Spec 006 T010 (contracts/package-changes.md item 3), on a real PostgreSQL: a duplicate pair of a
// multi-column unique constraint is a `conflict`.
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api';
import { text, uuid } from 'drizzle-orm/pg-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { testActor } from '../../src/actor.js';
import { assemble, defineApp } from '../../src/app.js';
import { defineEntity } from '../../src/entity.js';
import { toErrorResponse } from '../../src/errors.js';
import { executeOperation } from '../../src/executor.js';
import { defineModule } from '../../src/module.js';
import { defineOperation } from '../../src/operation.js';
import { signedIn } from '../../src/policy.js';
import { databaseStore } from '../../src/store.js';
import { startDatabase, type TestDatabase } from './pg.ts';

const membership = defineEntity({
  module: 'members',
  name: 'membership',
  tenant: true,
  columns: { userId: uuid('user_id').notNull(), role: text('role').notNull() },
  unique: [['organizationId', 'userId']],
});
const join = defineOperation({
  name: 'join',
  kind: 'command',
  input: z.object({ userId: z.uuid(), role: z.string() }),
  output: z.object({ id: z.string() }),
  policy: signedIn,
  handler: async ({ input, tenant }) => ({ id: (await tenant(membership).insert({ userId: input.userId, role: input.role })).id }),
});
const registry = assemble(defineApp({ name: 'unique-e2e', modules: [defineModule({ id: 'members', entities: [membership], operations: [join] })] }));
const op = registry.operations[0]!;

let t: TestDatabase;
beforeAll(async () => {
  t = await startDatabase();
  for (const statement of await generateMigration(generateDrizzleJson({}), generateDrizzleJson({ membership: membership.table }))) await t.exec(statement);
}, 300_000);
afterAll(async () => t?.stop());

describe('multi-column unique on PostgreSQL (item 3)', () => {
  it('accepts the same user in two organizations and refuses a duplicate pair as conflict', async () => {
    const store = databaseStore(t.db);
    const user = '00000000-0000-4000-8000-000000000001';
    await executeOperation(registry, store, op, { userId: user, role: 'owner' }, testActor({ organizationId: 'org-a' }));
    await executeOperation(registry, store, op, { userId: user, role: 'member' }, testActor({ organizationId: 'org-b' }));
    const err = await executeOperation(registry, store, op, { userId: user, role: 'member' }, testActor({ organizationId: 'org-a' })).catch((e: unknown) => e);
    expect(toErrorResponse(err, () => {})).toEqual({ status: 409, body: { error: { code: 'conflict', message: 'The record conflicts with an existing one' } } });
    expect(Number((await t.pool.query('select count(*) from members_membership')).rows[0].count)).toBe(2);
  });
});
