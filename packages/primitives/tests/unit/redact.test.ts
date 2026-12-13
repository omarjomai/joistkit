// Spec 006 T012 (contracts/package-changes.md items 4 and 10): redacted operation inputs and the
// audit entry's organization.
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { anonymousActor, testActor } from '../../src/actor.js';
import { assemble, defineApp, type RegisteredOperation } from '../../src/app.js';
import { executeOperation } from '../../src/executor.js';
import { defineModule } from '../../src/module.js';
import { defineOperation } from '../../src/operation.js';
import { publicAccess, signedIn } from '../../src/policy.js';
import { fakeStore } from './fakes.ts';

const PASSWORD = 'correct horse battery staple';
const SECRET = 'invitation-secret-123';

const signUp = defineOperation({
  name: 'sign-up',
  kind: 'command',
  input: z.object({ email: z.string(), password: z.string() }),
  output: z.object({ id: z.string(), organizationId: z.string().nullable() }),
  policy: publicAccess,
  audit: true,
  redact: ['password'],
  auditOrganization: (out) => out.organizationId,
  handler: ({ input }) => ({ id: `user-${input.email}`, organizationId: 'org-new' }),
});
const accept = defineOperation({
  name: 'accept',
  kind: 'command',
  input: z.object({ id: z.string() }),
  output: z.object({ organizationId: z.string() }),
  policy: signedIn,
  audit: true,
  redact: ['id'],
  handler: () => ({ organizationId: 'org-joined' }),
});
const acceptWithId = defineOperation({
  name: 'accept-with-id',
  kind: 'command',
  input: z.object({ id: z.string() }),
  output: z.object({ id: z.string(), organizationId: z.string() }),
  policy: signedIn,
  audit: true,
  redact: ['id'],
  auditOrganization: (out) => out.organizationId,
  handler: () => ({ id: 'invitation-7', organizationId: 'org-joined' }),
});
const plain = defineOperation({ name: 'plain', kind: 'command', input: z.object({ id: z.string(), note: z.string() }), output: z.void(), policy: signedIn, audit: true, handler: () => {} });
const registry = assemble(defineApp({ name: 'redact', modules: [defineModule({ id: 'auth', operations: [signUp, accept, acceptWithId, plain] })] }));
const op = (name: string) => registry.operations.find((o) => o.def.name === name) as RegisteredOperation;

describe('redact (item 4)', () => {
  it('stores a redacted input field as "[redacted]" and keeps the others', async () => {
    const store = fakeStore();
    await executeOperation(registry, store, op('sign-up'), { email: 'a@b.c', password: PASSWORD }, anonymousActor);
    expect(store.audits[0]?.input).toEqual({ email: 'a@b.c', password: '[redacted]' });
  });

  it('never uses a redacted field as the subject: no output id gives a null subject', async () => {
    const store = fakeStore();
    await executeOperation(registry, store, op('accept'), { id: SECRET }, testActor());
    expect(store.audits[0]).toMatchObject({ subjectId: null, input: { id: '[redacted]' } });
    await executeOperation(registry, store, op('accept-with-id'), { id: SECRET }, testActor());
    expect(store.audits[1]).toMatchObject({ subjectId: 'invitation-7', input: { id: '[redacted]' } });
  });

  it('leaves an operation without redact as before: the input id is still the subject', async () => {
    const store = fakeStore();
    await executeOperation(registry, store, op('plain'), { id: 'rec-1', note: 'x' }, testActor());
    expect(store.audits[0]).toMatchObject({ subjectId: 'rec-1', input: { id: 'rec-1', note: 'x' } });
  });

  it('writes no test password or secret into any audit row', async () => {
    const store = fakeStore();
    await executeOperation(registry, store, op('sign-up'), { email: 'x@y.z', password: PASSWORD }, anonymousActor);
    await executeOperation(registry, store, op('accept'), { id: SECRET }, testActor());
    await executeOperation(registry, store, op('accept-with-id'), { id: SECRET }, testActor());
    const all = JSON.stringify(store.audits);
    expect(all).not.toContain(PASSWORD);
    expect(all).not.toContain(SECRET);
  });
});

describe('auditOrganization (item 10)', () => {
  it('records the organization the operation names instead of the caller one', async () => {
    const store = fakeStore();
    await executeOperation(registry, store, op('sign-up'), { email: 'a@b.c', password: PASSWORD }, anonymousActor);
    await executeOperation(registry, store, op('accept-with-id'), { id: SECRET }, testActor({ organizationId: 'org-old' }));
    expect(store.audits.map((a) => a.organizationId)).toEqual(['org-new', 'org-joined']);
  });

  it('keeps the caller organization when the option is absent', async () => {
    const store = fakeStore();
    await executeOperation(registry, store, op('accept'), { id: SECRET }, testActor({ organizationId: 'org-old' }));
    expect(store.audits[0]?.organizationId).toBe('org-old');
  });
});
