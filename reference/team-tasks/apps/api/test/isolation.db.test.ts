// No one sees or changes another organization's data (spec 006 US4, FR-014, FR-015; rule 4's
// isolation part): every operation of the app is called by organization B's owner and member with
// organization A's identifiers; each call is refused or returns none of A's data, and A's rows do
// not change. An operation with no case fails this test, naming it.
import { isolationSuite, type IsolationCase } from '@joistkit/primitives/testing';
import { describe, expect, it } from 'vitest';
import app from '../src/app.js';
import { inputsWithAIds, seedTwoOrganizations, type SeedData } from './support/seed.js';
import { useServer } from './support/setup.js';

const env = useServer();

/** One entry per operation: A's identifiers in B's hands, or why the operation holds no organization data. */
export const cases: Record<string, IsolationCase<SeedData>> = {
  'system.health': { exempt: 'reads no organization data' },
  'auth.sign-up': { exempt: 'creates a new person, and an organization of their own; reads no organization data' },
  'auth.sign-in': { exempt: "signs the caller in; reads no organization data (the matrix signs in with real credentials)" },
  'auth.sign-out': { exempt: "ends the caller's own session" },
  'auth.me': { exempt: "the caller's own account" },
  // The rest take A's ids. auth.switch-organization stores A's id on B's session only; that the next
  // request still sees nothing of A is proved through HTTP with the real resolver (actor.db.test.ts).
  ...inputsWithAIds,
};

describe('cross-organization isolation (every operation)', () => {
  it('B\'s owner and member, with A\'s ids, are refused or see nothing of A, and A\'s rows do not change', async () => {
    const report = await isolationSuite(app, { db: env.t.db, seed: seedTwoOrganizations, cases });
    expect(report.failures).toEqual([]);
    expect(report.exemptions.map((e) => e.operation).sort()).toEqual(['auth.me', 'auth.sign-in', 'auth.sign-out', 'auth.sign-up', 'system.health']);
    // Every operation with a case was called by both of B's people.
    expect(report.calls).toBe(2 * (Object.keys(cases).length - report.exemptions.length));
    console.log(`isolation suite: ${report.calls} calls, ${report.exemptions.length} exemptions, ${report.durationMs} ms`);
  });

  it('a random value as the secret of preview and accept is not found, for B\'s people too', async () => {
    const random = 'x'.repeat(43);
    const report = await isolationSuite(app, {
      db: env.t.db,
      seed: seedTwoOrganizations,
      cases: { ...cases, 'invitations.preview': () => ({ id: random }), 'invitations.accept': () => ({ id: random }) },
    });
    expect(report.failures).toEqual([]);
  });
});
