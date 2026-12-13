import { describe, expect, it } from 'vitest';
import { anonymousActor, testActor } from '../../src/actor.js';
import { allows, can, publicAccess, signedIn } from '../../src/policy.js';

describe('policies and actors', () => {
  it("can('notes.create') passes only with that permission", () => {
    const p = can('notes.create');
    expect(allows(p, testActor({ permissions: ['notes.create'] }))).toBe(true);
    expect(allows(p, testActor({ permissions: ['notes.list'] }))).toBe(false);
    expect(allows(p, anonymousActor)).toBe(false);
  });

  it('publicAccess passes for anonymousActor', () => {
    expect(allows(publicAccess, anonymousActor)).toBe(true);
  });

  it('signedIn needs a userId', () => {
    expect(allows(signedIn, anonymousActor)).toBe(false);
    expect(allows(signedIn, testActor({ userId: 'u1' }))).toBe(true);
    expect(allows(signedIn, testActor({ userId: null }))).toBe(false);
  });

  it('testActor builds an actor with the given permissions and organization', () => {
    const a = testActor({ userId: 'u1', organizationId: 'org-1', permissions: ['notes.create'] });
    expect(a.userId).toBe('u1');
    expect(a.organizationId).toBe('org-1');
    expect([...a.permissions]).toEqual(['notes.create']);
    expect(testActor({ organizationId: null }).organizationId).toBeNull();
  });

  it('rejects permission names that are not <module>.<action>', () => {
    expect(() => can('Notes.Create' as `${string}.${string}`)).toThrow(/<module>\.<action>/);
  });
});
