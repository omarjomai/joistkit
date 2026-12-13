// Module auth on a real PostgreSQL through the real server (spec 006 T023; FR-001 to FR-005,
// FR-017; research R1, R2, R4). Written before the module; turned green by T026–T029.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { newEmail, newPassword } from '../../../test/support/people.js';
import { useServer } from '../../../test/support/setup.js';
import { passwordHashing } from '../server/password.js';
import { findSession, hashToken } from '../server/session.js';

const env = useServer();
afterEach(() => vi.restoreAllMocks());

const REFUSED = { error: { code: 'unauthenticated', message: 'The sign-in was not accepted.' } };
const rows = <T = Record<string, unknown>>(text: string, values: unknown[] = []) => env.rows<T>(text, values);
const signUp = (input: Record<string, unknown>) => env.server.call('auth.sign-up', { name: 'Rana', language: 'en', ...input });
const tokenOf = (cookie: string | null) => decodeURIComponent((cookie ?? '').replace(/^session=/, ''));

describe('sign-up', () => {
  it('creates the account, the organization and its owner membership, and records the new organization in the audit entry', async () => {
    const email = newEmail();
    const password = newPassword();
    const res = await signUp({ email, password, organizationName: 'Blue Desk' });
    expect(res.status).toBe(200);
    const body = res.body as { id: string; organizationId: string };
    expect(Object.keys(body).sort()).toEqual(['id', 'organizationId']);
    expect(res.cookie).not.toBeNull();
    const [org] = await rows<{ id: string; name: string; slug: string }>('select id, name, slug from organizations_organization where id = $1', [body.organizationId]);
    expect(org).toMatchObject({ name: 'Blue Desk', slug: expect.stringMatching(/^blue-desk/) });
    expect(await rows('select role from members_roles_membership where organization_id = $1 and user_id = $2', [body.organizationId, body.id])).toEqual([{ role: 'owner' }]);
    const audit = await rows<{ user_id: string | null; organization_id: string | null; subject_id: string | null; input: Record<string, unknown> }>(
      "select user_id, organization_id, subject_id, input from joist_audit_entries where operation = 'auth.sign-up' and subject_id = $1",
      [body.id],
    );
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({ user_id: null, organization_id: body.organizationId, subject_id: body.id });
    expect(audit[0]?.input.password).toBe('[redacted]');
    expect(JSON.stringify(audit)).not.toContain(password);
  });

  it('two organizations with the same name get different slugs; an Arabic name gets "org"', async () => {
    const a = (await signUp({ email: newEmail(), password: newPassword(), organizationName: 'Twin Name' })).body as { organizationId: string };
    const b = (await signUp({ email: newEmail(), password: newPassword(), organizationName: 'Twin Name' })).body as { organizationId: string };
    const c = (await signUp({ email: newEmail(), password: newPassword(), organizationName: 'فريق المهام' })).body as { organizationId: string };
    const slugs = await rows<{ id: string; slug: string }>('select id, slug from organizations_organization where id = any($1)', [[a.organizationId, b.organizationId, c.organizationId]]);
    const slug = (id: string) => slugs.find((s) => s.id === id)?.slug;
    expect(slug(a.organizationId)).toMatch(/^twin-name(-[a-z0-9]{4})?$/);
    expect(slug(b.organizationId)).toMatch(/^twin-name(-[a-z0-9]{4})?$/);
    expect(slug(a.organizationId)).not.toBe(slug(b.organizationId));
    expect(slug(c.organizationId)).toMatch(/^org(-[a-z0-9]{4})?$/);
  });

  it('with a blank organization name creates the account only', async () => {
    const res = await signUp({ email: newEmail(), password: newPassword(), organizationName: '   ' });
    expect(res.status).toBe(200);
    const body = res.body as { id: string; organizationId: string | null };
    expect(body.organizationId).toBeNull();
    expect(await rows('select 1 from members_roles_membership where user_id = $1', [body.id])).toEqual([]);
  });

  it('stores the email normalized and refuses it again in any letter case: "An account with this email already exists."', async () => {
    const email = newEmail('Mixed.Case');
    const first = await signUp({ email: `  ${email.toUpperCase()} `, password: newPassword() });
    expect(first.status).toBe(200);
    expect(await rows('select email from auth_user where id = $1', [(first.body as { id: string }).id])).toEqual([{ email: email.toLowerCase() }]);
    const again = await signUp({ email, password: newPassword(), organizationName: 'Second' });
    expect(again.status).toBe(409);
    expect(again.body).toEqual({ error: { code: 'conflict', message: 'An account with this email already exists.' } });
    expect(again.setCookie).toBeNull();
    expect(await rows("select 1 from organizations_organization where name = 'Second'")).toEqual([]);
  });

  it('two sign-ups with one email at the same moment leave exactly one account', async () => {
    const email = newEmail();
    const results = await Promise.all([signUp({ email, password: newPassword() }), signUp({ email, password: newPassword() })]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await rows('select 1 from auth_user where email = $1', [email])).toHaveLength(1);
  });

  it('refuses passwords of 11 and 129 characters and accepts 12 and 128 (FR-002)', async () => {
    expect((await signUp({ email: newEmail(), password: newPassword(11) })).status).toBe(400);
    expect((await signUp({ email: newEmail(), password: newPassword(129) })).status).toBe(400);
    expect((await signUp({ email: newEmail(), password: newPassword(12) })).status).toBe(200);
    expect((await signUp({ email: newEmail(), password: newPassword(128) })).status).toBe(200);
  });

  it('stores only a salted scrypt hash, never the password', async () => {
    const password = newPassword();
    const res = await signUp({ email: newEmail(), password });
    const [user] = await rows<{ password_hash: string }>('select password_hash from auth_user where id = $1', [(res.body as { id: string }).id]);
    expect(user?.password_hash).toMatch(/^scrypt\$\d+\$8\$1\$[\w-]{22}\$[\w-]{86}$/);
    expect(user?.password_hash).not.toContain(password);
  });
});

describe('sign-in', () => {
  it('signs in with the right password and sets the session cookie (HttpOnly, SameSite=Lax, Path=/, Max-Age 400 days)', async () => {
    const email = newEmail();
    const password = newPassword();
    const up = await signUp({ email, password });
    const res = await env.server.call('auth.sign-in', { email: email.toUpperCase(), password });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ id: (up.body as { id: string }).id });
    expect(res.setCookie).toMatch(/^session=[\w-]{43}; Path=\/; HttpOnly; SameSite=Lax; Max-Age=34560000$/);
  });

  it('answers a wrong password and an unknown email the same way, with exactly one password hash each (FR-003)', async () => {
    const email = newEmail();
    await signUp({ email, password: newPassword() });
    const derive = vi.spyOn(passwordHashing, 'derive');
    const wrong = await env.server.call('auth.sign-in', { email, password: newPassword() });
    expect(derive).toHaveBeenCalledTimes(1);
    const unknown = await env.server.call('auth.sign-in', { email: newEmail('nobody'), password: newPassword() });
    expect(derive).toHaveBeenCalledTimes(2);
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body).toEqual(REFUSED);
    expect(unknown.body).toEqual(REFUSED);
    expect(wrong.setCookie).toBeNull();
    expect(unknown.setCookie).toBeNull();
  });

  it('records each failed check: one failure row and one audit entry with the password redacted', async () => {
    const email = newEmail();
    const password = newPassword();
    await env.server.call('auth.sign-in', { email, password });
    expect(await rows('select email from auth_failed_sign_in where email = $1', [email])).toEqual([{ email }]);
    const audit = await rows<{ user_id: string | null; organization_id: string | null; subject_id: string | null; input: Record<string, unknown> }>(
      "select user_id, organization_id, subject_id, input from joist_audit_entries where operation = 'auth.sign-in' and input->>'email' = $1",
      [email],
    );
    expect(audit).toEqual([{ user_id: null, organization_id: null, subject_id: null, input: { email, password: '[redacted]' } }]);
  });

  it('after 5 failures within 15 minutes refuses the next attempt without a password check and adds no row (FR-004)', async () => {
    const email = newEmail();
    const password = newPassword();
    await signUp({ email, password });
    for (let i = 0; i < 5; i++) expect((await env.server.call('auth.sign-in', { email, password: newPassword() })).status).toBe(401);
    const derive = vi.spyOn(passwordHashing, 'derive');
    const blocked = await env.server.call('auth.sign-in', { email, password });
    expect(blocked.status).toBe(401);
    expect(blocked.body).toEqual(REFUSED);
    expect(derive).not.toHaveBeenCalled();
    expect(await rows('select 1 from auth_failed_sign_in where email = $1', [email])).toHaveLength(5);
    // A minute after the last failure the right password works again.
    await env.t.pool.query("update auth_failed_sign_in set failed_at = failed_at - interval '61 seconds' where email = $1", [email]);
    expect((await env.server.call('auth.sign-in', { email, password })).status).toBe(200);
  });

  it('10 parallel wrong attempts for one email leave exactly the 5 rows the throttle allows (the per-email lock)', async () => {
    const email = newEmail();
    await signUp({ email, password: newPassword() });
    const results = await Promise.all(Array.from({ length: 10 }, () => env.server.call('auth.sign-in', { email, password: newPassword() })));
    expect(results.every((r) => r.status === 401)).toBe(true);
    expect(await rows('select 1 from auth_failed_sign_in where email = $1', [email])).toHaveLength(5);
  });

  it('deletes failure rows older than a day at each sign-in', async () => {
    const email = newEmail();
    await env.t.pool.query("insert into auth_failed_sign_in (email, failed_at) values ($1, now() - interval '25 hours')", [email]);
    await env.server.call('auth.sign-in', { email: newEmail(), password: newPassword() });
    expect(await rows('select 1 from auth_failed_sign_in where email = $1', [email])).toEqual([]);
  });
});

describe('sessions', () => {
  async function session() {
    const email = newEmail();
    const password = newPassword();
    await signUp({ email, password });
    const res = await env.server.call('auth.sign-in', { email, password });
    return { cookie: res.cookie as string, token: tokenOf(res.cookie) };
  }
  const expiresIn = async (token: string) =>
    (await rows<{ days: number }>("select extract(epoch from expires_at - now()) / 86400 as days from auth_session where token_hash = $1", [hashToken(token)]))[0]?.days;

  it('stores only the hash of the token', async () => {
    const { token } = await session();
    expect(await rows('select 1 from auth_session where token_hash = $1', [token])).toEqual([]);
    expect(await rows('select 1 from auth_session where token_hash = $1', [hashToken(token)])).toHaveLength(1);
  });

  it('a session with under 15 days left is renewed to 30 days; one with more is left alone', async () => {
    const { token } = await session();
    await env.t.pool.query("update auth_session set expires_at = now() + interval '20 days' where token_hash = $1", [hashToken(token)]);
    expect(await findSession(env.t.db, token)).not.toBeNull();
    expect(Number(await expiresIn(token))).toBeCloseTo(20, 1);
    await env.t.pool.query("update auth_session set expires_at = now() + interval '10 days' where token_hash = $1", [hashToken(token)]);
    expect(await findSession(env.t.db, token)).not.toBeNull();
    expect(Number(await expiresIn(token))).toBeCloseTo(30, 1);
  });

  it('a session past its expiry is refused and deleted', async () => {
    const { token } = await session();
    await env.t.pool.query("update auth_session set expires_at = now() - interval '1 minute' where token_hash = $1", [hashToken(token)]);
    expect(await findSession(env.t.db, token)).toBeNull();
    expect(await rows('select 1 from auth_session where token_hash = $1', [hashToken(token)])).toEqual([]);
  });

  it('a session 400 days after sign-in is refused whatever its expiry', async () => {
    const { token } = await session();
    await env.t.pool.query("update auth_session set created_at = now() - interval '400 days', expires_at = now() + interval '20 days' where token_hash = $1", [hashToken(token)]);
    expect(await findSession(env.t.db, token)).toBeNull();
  });

  it('sign-out ends the session on the server and clears the cookie; the old cookie is signed out', async () => {
    const { cookie, token } = await session();
    expect(((await env.server.call('auth.me', {}, { cookie })).body as { user: unknown }).user).not.toBeNull();
    const out = await env.server.call('auth.sign-out', {}, { cookie });
    expect(out.status).toBe(204);
    expect(out.setCookie).toMatch(/^session=; Path=\/; HttpOnly; SameSite=Lax; Max-Age=0$/);
    expect(await rows('select 1 from auth_session where token_hash = $1', [hashToken(token)])).toEqual([]);
    expect((await env.server.call('auth.me', {}, { cookie })).body).toEqual({ user: null });
    expect((await env.server.call('auth.sign-out', {}, { cookie })).status).toBe(401);
  });

  it('a state-changing request with the cookie from another origin is refused (FR-005)', async () => {
    const { cookie } = await session();
    const res = await env.server.call('auth.sign-out', {}, { cookie, origin: 'http://evil.test' });
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: { code: 'forbidden', message: 'Cross-site request refused' } });
    expect((await env.server.call('auth.sign-out', {}, { cookie, origin: null })).status).toBe(403);
  });
});
