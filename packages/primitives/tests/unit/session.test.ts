// Spec 006 T006 (contracts/package-changes.md items 1, 1b, 1c): start and end a session from an
// operation, the session cookie, the Origin check, readSessionToken and Actor.sessionId.
import express from 'express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { anonymousActor, testActor, type Actor } from '../../src/actor.js';
import { AssemblyError, assemble, defineApp } from '../../src/app.js';
import type { Database } from '../../src/context.js';
import { buildOpenApi } from '../../src/gen/openapi.js';
import { defineModule } from '../../src/module.js';
import { defineOperation } from '../../src/operation.js';
import { publicAccess, signedIn } from '../../src/policy.js';
import { buildRouter, readSessionToken } from '../../src/router.js';
import { createServer } from '../../src/server.js';
import { fakeStore, type FakeStore } from './fakes.ts';
import { listen, type Listening } from './listen.ts';

const signIn = defineOperation({
  name: 'sign-in',
  kind: 'command',
  input: z.object({ email: z.string(), password: z.string() }),
  output: z.object({ id: z.string().nullable(), sessionToken: z.string().nullable() }),
  policy: publicAccess,
  session: 'start',
  audit: true,
  // A wrong password still returns normally (it records the failure); the token is then null.
  handler: ({ input }) => (input.password === 'right' ? { id: 'u1', sessionToken: 'tok-123' } : { id: null, sessionToken: null }),
});
const signOut = defineOperation({ name: 'sign-out', kind: 'command', input: z.object({}), output: z.void(), policy: signedIn, session: 'end', handler: () => {} });
const whoami = defineOperation({
  name: 'whoami',
  kind: 'command',
  input: z.object({}),
  output: z.object({ sessionId: z.string().nullable() }),
  policy: signedIn,
  handler: ({ actor }) => ({ sessionId: actor.sessionId ?? null }),
});
const rename = defineOperation({ name: 'rename', kind: 'command', input: z.object({ name: z.string() }), output: z.void(), policy: signedIn, http: { method: 'PATCH', path: '/api/auth/rename' }, handler: () => {} });
const drop = defineOperation({ name: 'drop', kind: 'command', input: z.object({ id: z.string() }), output: z.void(), policy: signedIn, http: { method: 'DELETE', path: '/api/auth/drop' }, handler: () => {} });
const replace = defineOperation({ name: 'replace', kind: 'command', input: z.object({ name: z.string() }), output: z.void(), policy: signedIn, http: { method: 'PUT', path: '/api/auth/replace' }, handler: () => {} });
const status = defineOperation({ name: 'status', kind: 'query', input: z.object({}), output: z.object({ ok: z.boolean() }), policy: signedIn, handler: () => ({ ok: true }) });
const auth = defineModule({ id: 'auth', operations: [signIn, signOut, whoami, rename, drop, replace, status] });
const app = defineApp({ name: 'session-test', modules: [auth] });
const registry = assemble(app);

/** The caller is signed in when the request carries the session cookie (sessionId = the token). */
const resolver = (req: express.Request): Actor => {
  const token = readSessionToken(req);
  return token ? { ...testActor({ userId: 'u1' }), sessionId: `s-${token}` } : anonymousActor;
};

function serve(publicUrl: string) {
  let server: Listening;
  let store: FakeStore;
  beforeAll(async () => {
    store = fakeStore();
    const ex = express();
    ex.use(buildRouter(registry, store, resolver, () => {}, { publicUrl }));
    server = await listen(ex);
  });
  afterAll(() => server.close());
  return { base: () => server.base, store: () => store };
}

const json = (body: unknown, extra: Record<string, string> = {}) => ({ headers: { 'content-type': 'application/json', ...extra }, body: JSON.stringify(body) });

describe('session start and end (item 1)', () => {
  const s = serve('http://localhost:3000');

  it('a started session sets the cookie and leaves the token out of the body', async () => {
    const res = await fetch(`${s.base()}/api/auth/sign-in`, { method: 'POST', ...json({ email: 'a@b.c', password: 'right' }) });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ id: 'u1' });
    const cookie = res.headers.get('set-cookie') ?? '';
    expect(cookie).toMatch(/^session=tok-123;/);
    expect(cookie).toMatch(/; Path=\//);
    expect(cookie).toMatch(/; HttpOnly/);
    expect(cookie).toMatch(/; SameSite=Lax/);
    expect(cookie).toMatch(/; Max-Age=34560000/);
    expect(cookie).not.toMatch(/Secure/);
  });

  it('a null token answers 401 with no cookie, and the call has committed', async () => {
    const before = s.store().commits;
    const audits = s.store().audits.length;
    const res = await fetch(`${s.base()}/api/auth/sign-in`, { method: 'POST', ...json({ email: 'a@b.c', password: 'wrong' }) });
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: { code: 'unauthenticated', message: 'The sign-in was not accepted.' } });
    expect(res.headers.get('set-cookie')).toBeNull();
    expect(s.store().commits).toBe(before + 1);
    expect(s.store().audits.length).toBe(audits + 1);
  });

  it('an ended session clears the cookie', async () => {
    const res = await fetch(`${s.base()}/api/auth/sign-out`, { method: 'POST', ...json({}, { cookie: 'session=tok-123', origin: 'http://localhost:3000' }) });
    expect(res.status).toBe(204);
    expect(res.headers.get('set-cookie')).toMatch(/^session=; Path=\/; HttpOnly; SameSite=Lax; Max-Age=0/);
  });

  it('the actor carries the session id to the handler (item 1b)', async () => {
    const res = await fetch(`${s.base()}/api/auth/whoami`, { method: 'POST', ...json({}, { cookie: 'other=1; session=tok-9', origin: 'http://localhost:3000' }) });
    expect(await res.json()).toEqual({ sessionId: 's-tok-9' });
  });
});

describe('the Origin check (item 1c)', () => {
  const s = serve('http://localhost:3000');
  const withCookie = (origin?: string) => ({ cookie: 'session=tok-1', ...(origin ? { origin } : {}) });

  it('refuses a POST, PUT, PATCH or DELETE that carries the cookie with a missing or foreign Origin', async () => {
    const calls: [string, string, unknown][] = [
      ['POST', '/api/auth/whoami', {}],
      ['PUT', '/api/auth/replace', { name: 'x' }],
      ['PATCH', '/api/auth/rename', { name: 'x' }],
    ];
    for (const origin of [undefined, 'http://evil.example']) {
      for (const [method, path, body] of calls) {
        const res = await fetch(`${s.base()}${path}`, { method, ...json(body, withCookie(origin)) });
        expect([method, origin, res.status, await res.json()]).toEqual([method, origin, 403, { error: { code: 'forbidden', message: 'Cross-site request refused' } }]);
      }
      const del = await fetch(`${s.base()}/api/auth/drop?id=1`, { method: 'DELETE', headers: withCookie(origin) });
      expect(del.status).toBe(403);
    }
  });

  it('lets the same origin through, and never checks a GET or a request without the cookie', async () => {
    expect((await fetch(`${s.base()}/api/auth/whoami`, { method: 'POST', ...json({}, withCookie('http://localhost:3000')) })).status).toBe(200);
    expect((await fetch(`${s.base()}/api/auth/status`, { headers: withCookie('http://evil.example') })).status).toBe(200);
    expect((await fetch(`${s.base()}/api/auth/sign-in`, { method: 'POST', ...json({ email: 'a', password: 'right' }, { origin: 'http://evil.example' }) })).status).toBe(200);
  });
});

describe('Secure cookies on https', () => {
  const s = serve('https://app.example.test');
  it('adds Secure when the public URL is https', async () => {
    const res = await fetch(`${s.base()}/api/auth/sign-in`, { method: 'POST', ...json({ email: 'a', password: 'right' }) });
    expect(res.headers.get('set-cookie')).toMatch(/; Secure/);
  });
});

describe('readSessionToken', () => {
  it('reads the session cookie among others, or gives null', () => {
    const req = (cookie?: string) => ({ headers: cookie === undefined ? {} : { cookie } }) as unknown as express.Request;
    expect(readSessionToken(req('a=1; session=abc%2Fd; b=2'))).toBe('abc/d');
    expect(readSessionToken(req('a=1'))).toBeNull();
    expect(readSessionToken(req())).toBeNull();
    expect(readSessionToken(req('session='))).toBeNull();
  });
});

describe('the API description and assembly', () => {
  it('leaves sessionToken out of the description of a session-starting operation', () => {
    const doc = buildOpenApi(registry) as { paths: Record<string, { post: { responses: Record<string, { content: { 'application/json': { schema: { properties: Record<string, unknown>; required?: string[] } } } }> } }> };
    const schema = doc.paths['/api/auth/sign-in']!.post.responses['200']!.content['application/json'].schema;
    expect(Object.keys(schema.properties)).toEqual(['id']);
    expect(schema.required ?? []).not.toContain('sessionToken');
  });

  it('refuses a start operation without sessionToken, a session query and a command on GET', () => {
    const noToken = defineOperation({ name: 'start', kind: 'command', input: z.object({}), output: z.object({ id: z.string() }), policy: publicAccess, session: 'start', handler: () => ({ id: 'x' }) });
    const asQuery = defineOperation({ name: 'peek', kind: 'query', input: z.object({}), output: z.object({ sessionToken: z.string().nullable() }), policy: publicAccess, session: 'start', handler: () => ({ sessionToken: null }) });
    const onGet = defineOperation({ name: 'touch', kind: 'command', input: z.object({}), output: z.void(), policy: publicAccess, http: { method: 'GET', path: '/api/m/touch' }, handler: () => {} });
    const check = (op: ReturnType<typeof defineOperation>) => () => assemble(defineApp({ name: 'bad', modules: [defineModule({ id: 'm', operations: [op] })] }));
    expect(check(noToken)).toThrow(AssemblyError);
    expect(check(noToken)).toThrow(/operation m.start: a session-starting operation needs sessionToken in its output/);
    expect(check(asQuery)).toThrow(/operation m.peek: session is for commands only/);
    expect(check(onGet)).toThrow(/operation m.touch: a command cannot be served on GET/);
  });

  it('createServer refuses to start with a session operation and no publicUrl', async () => {
    await expect(createServer(app, { db: {} as Database, worker: false })).rejects.toThrow(/session operation auth.sign-in needs the server option publicUrl/);
  });
});
