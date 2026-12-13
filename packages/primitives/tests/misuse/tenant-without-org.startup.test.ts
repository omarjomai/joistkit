// Case j (start-up/runtime case): tenant data used by a caller with no organization is refused as
// forbidden before any query runs. The type system cannot know the caller's organization.
import { describe, expect, it } from 'vitest';
import { testActor } from '../../src/actor.js';
import { assemble } from '../../src/app.js';
import { toErrorResponse } from '../../src/errors.js';
import { executeOperation } from '../../src/executor.js';
import app from '../fixture/app.ts';
import { fakeStore } from '../unit/fakes.ts';

describe('misuse case j: tenant entity without an organization', () => {
  it('is refused as forbidden, and nothing is written', async () => {
    const registry = assemble(app);
    const list = registry.operations.find((o) => o.fullName === 'notes.list-notes');
    const store = fakeStore();
    const err = await executeOperation(registry, store, list!, {}, testActor({ organizationId: null, permissions: ['notes.read'] })).catch((e: unknown) => e);
    expect(toErrorResponse(err).body.error).toEqual({ code: 'forbidden', message: 'notes.note is organization data and the caller has no organization' });
    expect(store.commits).toBe(0);
    expect(store.rollbacks).toBe(1);
  });
});
