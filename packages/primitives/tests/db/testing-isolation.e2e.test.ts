// Spec 006 T014 (contracts/isolation-suite.md): the isolation suite and the permission matrix, on a
// toy app with deliberate leaks, against a real PostgreSQL.
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api';
import { eq } from 'drizzle-orm';
import { text } from 'drizzle-orm/pg-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { anonymousActor, testActor } from '../../src/actor.js';
import { defineApp } from '../../src/app.js';
import { defineEntity } from '../../src/entity.js';
import { NotFound } from '../../src/errors.js';
import { defineModule } from '../../src/module.js';
import { defineOperation } from '../../src/operation.js';
import { can, publicAccess } from '../../src/policy.js';
import { isolationSuite, permissionMatrix, type IsolationSeed } from '../../src/testing/index.js';
import { startDatabase, type TestDatabase } from './pg.ts';

const note = defineEntity({ module: 'notes', name: 'note', tenant: true, columns: { title: text('title').notNull() } });
const read = can('notes.read');
const write = can('notes.write');
const list = defineOperation({
  name: 'list',
  kind: 'query',
  input: z.object({}),
  output: z.object({ notes: z.array(z.object({ id: z.string(), title: z.string() })) }),
  policy: read,
  handler: async ({ tenant }) => ({ notes: (await tenant(note).list()).map((n) => ({ id: n.id, title: n.title })) }),
});
// Leaks on purpose: reads by id without the organization filter.
const peek = defineOperation({
  name: 'peek',
  kind: 'query',
  input: z.object({ id: z.string() }),
  output: z.object({ title: z.string() }),
  policy: read,
  handler: async ({ input, db }) => {
    const row = (await db.select().from(note.table).where(eq(note.table.id, input.id)))[0];
    if (!row) throw new NotFound();
    return { title: row.title };
  },
});
const rename = defineOperation({
  name: 'rename',
  kind: 'command',
  input: z.object({ id: z.string(), title: z.string() }),
  output: z.object({ id: z.string() }),
  policy: write,
  handler: async ({ input, tenant }) => {
    const row = await tenant(note).update(input.id, { title: input.title });
    if (!row) throw new NotFound();
    return { id: row.id };
  },
});
// Leaks on purpose: writes by id without the organization filter.
const scribble = defineOperation({
  name: 'scribble',
  kind: 'command',
  input: z.object({ id: z.string() }),
  output: z.void(),
  policy: write,
  handler: async ({ input, db }) => {
    await db.update(note.table).set({ title: 'scribbled' }).where(eq(note.table.id, input.id));
  },
});
const ping = defineOperation({ name: 'ping', kind: 'query', input: z.object({}), output: z.object({ ok: z.boolean() }), policy: publicAccess, handler: () => ({ ok: true }) });
const notes = defineModule({ id: 'notes', policies: [read, write], entities: [note], operations: [list, peek, rename, scribble, ping] });
const app = defineApp({ name: 'isolation-toy', modules: [notes] });

let t: TestDatabase;
beforeAll(async () => {
  t = await startDatabase();
  for (const statement of await generateMigration(generateDrizzleJson({}), generateDrizzleJson({ note: note.table }))) await t.exec(statement);
}, 300_000);
afterAll(async () => t?.stop());

type Ids = { noteA: string; noteB: string };
const seed = async (): Promise<IsolationSeed<Ids>> => {
  await t.exec('delete from notes_note');
  const insert = async (org: string, title: string) => (await t.pool.query(`insert into notes_note (organization_id, title) values ($1, $2) returning id`, [org, title])).rows[0].id as string;
  const noteA = await insert('org-a', 'A secret plan');
  const noteB = await insert('org-b', 'B notes');
  return {
    a: { organizationId: 'org-a', ids: [noteA, 'A secret plan'] },
    b: {
      owner: testActor({ userId: 'b-owner', organizationId: 'org-b', permissions: ['notes.read', 'notes.write'] }),
      member: testActor({ userId: 'b-member', organizationId: 'org-b', permissions: ['notes.read'] }),
    },
    data: { noteA, noteB },
  };
};

const goodCases = {
  'notes.list': () => ({}),
  'notes.rename': (s: IsolationSeed<Ids>) => ({ id: s.data.noteA, title: 'hijacked' }),
  'notes.ping': { exempt: 'holds no organization data' },
};

describe('isolationSuite (FR-014, FR-015)', () => {
  it('passes a well-scoped app and lists its exemptions', async () => {
    const app2 = defineApp({ name: 'scoped', modules: [defineModule({ id: 'notes', policies: [read, write], entities: [note], operations: [list, rename, ping] })] });
    const r = await isolationSuite(app2, { db: t.db, seed, cases: goodCases });
    expect(r.failures).toEqual([]);
    expect(r.exemptions).toEqual([{ operation: 'notes.ping', reason: 'holds no organization data' }]);
    expect(r.calls).toBe(4);
  });

  it('catches a read leak and a write leak, naming the operation and the caller', async () => {
    const r = await isolationSuite(app, {
      db: t.db,
      seed,
      cases: { ...goodCases, 'notes.peek': (s) => ({ id: s.data.noteA }), 'notes.scribble': (s) => ({ id: s.data.noteA }) },
    });
    expect(r.failures).toEqual([
      'notes.peek as owner: the output holds A data',
      'notes.peek as member: the output holds A data',
      "notes.scribble as owner: A's rows changed",
    ]);
    // Every case ran on the seeded state: the leaky write was rolled back.
    expect((await t.pool.query('select title from notes_note where organization_id = $1', ['org-a'])).rows).toEqual([{ title: 'A secret plan' }]);
  });

  it('fails on an operation without a case and on a case for an unknown operation', async () => {
    const r = await isolationSuite(app, { db: t.db, seed, cases: { ...goodCases, 'notes.nope': () => ({}) } });
    expect(r.failures).toEqual(expect.arrayContaining(['operation notes.peek has no isolation case', 'operation notes.scribble has no isolation case', 'isolation case for unknown operation notes.nope']));
  });
});

describe('permissionMatrix (FR-008)', () => {
  const roles = (s: IsolationSeed<Ids>) => ({ owner: s.b['owner']!, member: s.b['member']!, signedOut: anonymousActor });
  const inputs = {
    'notes.list': () => ({}),
    'notes.peek': (s: IsolationSeed<Ids>) => ({ id: s.data.noteB }),
    'notes.rename': (s: IsolationSeed<Ids>) => ({ id: s.data.noteB, title: 'x' }),
    'notes.scribble': (s: IsolationSeed<Ids>) => ({ id: s.data.noteB }),
    'notes.ping': () => ({}),
  };
  const right = {
    'notes.list': ['owner', 'member'],
    'notes.peek': ['owner', 'member'],
    'notes.rename': ['owner'],
    'notes.scribble': ['owner'],
    'notes.ping': ['owner', 'member', 'signedOut'],
  };

  it('passes when every operation matches its row', async () => {
    expect((await permissionMatrix(app, { db: t.db, seed, roles, expected: right, inputs })).failures).toEqual([]);
  });

  it('catches a wrong policy, a missing row and a signed-out call that is let through', async () => {
    const wrong = { ...right, 'notes.rename': ['owner', 'member'], 'notes.ping': ['owner', 'member'] } as Record<string, string[]>;
    delete wrong['notes.scribble'];
    const r = await permissionMatrix(app, { db: t.db, seed, roles, expected: wrong, inputs });
    expect(r.failures).toEqual([
      'notes.rename as member: refused (forbidden) but the matrix allows it',
      'operation notes.scribble has no row in the permission matrix',
      'notes.ping as signedOut: allowed but the matrix refuses it',
    ]);
  });
});
