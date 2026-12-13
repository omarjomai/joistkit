// Rule 4, isolation test: no one sees or changes another organization's data. Every operation of
// the app needs a case here, or an exemption with its reason; an operation without one fails this
// test, naming it. A case gives organization A's ids to organization B's people (`seed.b`): each call
// must be refused or return none of A's ids, and A's rows must not change. When the app gets
// organization data, the seed makes organizations A and B with records in every tenant table, and
// B's people (see `isolationSuite` in @joistkit/primitives/testing).
import { isolationSuite, type IsolationCase } from '@joistkit/primitives/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import app from '../src/app.js';
import { startDatabase, type TestDatabase } from './support/database.js';

let t: TestDatabase;
beforeAll(async () => {
  t = await startDatabase();
});
afterAll(async () => t?.stop());

const cases: Record<string, IsolationCase<Record<string, never>>> = {
  'system.health': { exempt: 'reads no organization data' },
};

describe('cross-organization isolation (rule 4)', () => {
  it('every operation has a case or an exemption, and no case reaches organization A', async () => {
    const report = await isolationSuite(app, {
      db: t.db,
      seed: async () => ({ a: { organizationId: '', ids: [] }, b: {}, data: {} }),
      cases,
    });
    expect(report.failures).toEqual([]);
  });
});
