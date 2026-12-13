// Every command writes one audit entry (spec 006 FR-017): the app's commands are listed from its
// modules, and each is called once with valid input through the real server. Each successful call
// writes exactly one entry with the operation, the user, the organization (the caller's, or the new
// or joined one for sign-up and accept) and the subject where the command has a record. Queries and
// refused calls write none; a failed sign-in writes its entry. No entry holds a password, a session
// token or an invitation secret.
import type { ModuleDefinition } from '@joistkit/primitives';
import { describe, expect, it } from 'vitest';
import app from '../src/app.js';
import { drainJobs } from './support/jobs.js';
import { newEmail, newPassword } from './support/people.js';
import { useServer } from './support/setup.js';
import { owner, secretOf, signUp, useEmailCapture } from './support/team.js';

const env = useServer();
const mail = useEmailCapture();

const modules = app.modules.map((entry) => (entry.type === 'configured-module' ? entry.module : entry) as ModuleDefinition);
const named = (kind: 'command' | 'query') => modules.flatMap((m) => m.operations.filter((op) => op.kind === kind).map((op) => `${m.id}.${op.name}`)).sort();

interface Entry {
  operation: string;
  user_id: string | null;
  organization_id: string | null;
  subject_id: string | null;
  input: unknown;
}
const entries = () => env.rows<Entry & { id: string }>('select id, operation, user_id, organization_id, subject_id, input from joist_audit_entries order by occurred_at');
const tokenOf = (cookie: string) => decodeURIComponent(cookie.replace(/^session=/, ''));

/** Calls `run` and returns the audit entries it wrote. */
async function written(run: () => Promise<unknown>): Promise<Entry[]> {
  const before = new Set((await entries()).map((e) => e.id));
  await run();
  return (await entries()).filter((e) => !before.has(e.id)).map((e) => ({ operation: e.operation, user_id: e.user_id, organization_id: e.organization_id, subject_id: e.subject_id, input: e.input }));
}

describe('audit entries (FR-017)', () => {
  it('every command writes exactly one entry with its operation, user, organization and subject', async () => {
    const secrets: string[] = [];
    const o = await owner(env);
    const password = newPassword();
    const email = newEmail();
    const results: Record<string, { entries: Entry[]; want: Partial<Entry> }> = {};

    // auth
    let created = { id: '', organizationId: '' };
    let cookie = '';
    results['auth.sign-up'] = {
      entries: await written(async () => {
        const res = await env.server.call('auth.sign-up', { name: 'Audited', email, password, language: 'en', organizationName: 'Audited org' });
        created = res.body as typeof created;
        cookie = res.cookie as string;
      }),
      want: {},
    };
    results['auth.sign-up'].want = { user_id: null, organization_id: created.organizationId, subject_id: created.id };
    secrets.push(password, tokenOf(cookie));
    let signedIn = '';
    results['auth.sign-in'] = {
      entries: await written(async () => {
        signedIn = (await env.server.call('auth.sign-in', { email, password })).cookie as string;
      }),
      want: { user_id: null, organization_id: null, subject_id: created.id },
    };
    secrets.push(tokenOf(signedIn));
    results['auth.switch-organization'] = {
      entries: await written(() => env.server.call('auth.switch-organization', { organizationId: created.organizationId }, { cookie: signedIn })),
      want: { user_id: created.id, organization_id: created.organizationId, subject_id: null },
    };
    results['auth.sign-out'] = {
      entries: await written(() => env.server.call('auth.sign-out', {}, { cookie: signedIn })),
      want: { user_id: created.id, organization_id: created.organizationId, subject_id: null },
    };

    // invitations
    const invitee = newEmail();
    let invitationId = '';
    results['invitations.create'] = {
      entries: await written(async () => {
        invitationId = ((await env.server.call('invitations.create', { email: invitee, role: 'member' }, { cookie: o.cookie })).body as { id: string }).id;
      }),
      want: { user_id: o.userId, organization_id: o.organizationId },
    };
    results['invitations.create'].want.subject_id = invitationId;
    await drainJobs(env.t.db);
    const secret = secretOf(mail.sent.at(-1) as NonNullable<(typeof mail.sent)[number]>);
    secrets.push(secret);
    const joiner = await signUp(env, 'Joiner', { email: invitee });
    secrets.push(tokenOf(joiner.cookie));
    results['invitations.accept'] = {
      entries: await written(() => env.server.call('invitations.accept', { id: secret }, { cookie: joiner.cookie })),
      want: { user_id: joiner.userId, organization_id: o.organizationId, subject_id: invitationId },
    };
    const other = ((await env.server.call('invitations.create', { email: newEmail(), role: 'member' }, { cookie: o.cookie })).body as { id: string }).id;
    results['invitations.revoke'] = {
      entries: await written(() => env.server.call('invitations.revoke', { id: other }, { cookie: o.cookie })),
      want: { user_id: o.userId, organization_id: o.organizationId, subject_id: other },
    };

    // members-roles
    const removed = await signUp(env, 'Removed');
    await env.t.pool.query("insert into members_roles_membership (organization_id, user_id, role) values ($1, $2, 'member')", [o.organizationId, removed.userId]);
    results['members-roles.remove'] = {
      entries: await written(() => env.server.call('members-roles.remove', { userId: removed.userId }, { cookie: o.cookie })),
      want: { user_id: o.userId, organization_id: o.organizationId, subject_id: removed.userId },
    };
    results['members-roles.leave'] = {
      entries: await written(() => env.server.call('members-roles.leave', {}, { cookie: joiner.cookie })),
      want: { user_id: joiner.userId, organization_id: o.organizationId, subject_id: joiner.userId },
    };

    // A new command must be added here: the list comes from the app.
    expect(Object.keys(results).sort()).toEqual(named('command'));
    for (const [operation, { entries: got, want }] of Object.entries(results)) {
      expect(got, operation).toHaveLength(1);
      expect(got[0], operation).toMatchObject({ operation, ...want });
    }
    expect(results['auth.sign-up']?.entries[0]?.input).toMatchObject({ password: '[redacted]' });
    expect(results['auth.sign-in']?.entries[0]?.input).toMatchObject({ password: '[redacted]' });
    expect(results['invitations.accept']?.entries[0]?.input).toEqual({ id: '[redacted]' });

    const all = JSON.stringify(await entries());
    for (const s of secrets) expect(all).not.toContain(s);
  });

  it('queries write no entry', async () => {
    const o = await owner(env);
    const { id } = (await env.server.call('invitations.create', { email: newEmail(), role: 'member' }, { cookie: o.cookie })).body as { id: string };
    const calls: Record<string, () => Promise<unknown>> = {
      'system.health': () => env.server.call('system.health'),
      'auth.me': () => env.server.call('auth.me', {}, { cookie: o.cookie }),
      'organizations.get': () => env.server.call('organizations.get', { id: o.organizationId }, { cookie: o.cookie }),
      'members-roles.mine': () => env.server.call('members-roles.mine', {}, { cookie: o.cookie }),
      'members-roles.list': () => env.server.call('members-roles.list', {}, { cookie: o.cookie }),
      'members-roles.get': () => env.server.call('members-roles.get', { id: o.userId }, { cookie: o.cookie }),
      'invitations.list': () => env.server.call('invitations.list', {}, { cookie: o.cookie }),
      'invitations.get': () => env.server.call('invitations.get', { id }, { cookie: o.cookie }),
      'invitations.preview': () => env.server.call('invitations.preview', { id: 'no-such-secret' }),
    };
    expect(Object.keys(calls).sort()).toEqual(named('query'));
    for (const [name, call] of Object.entries(calls)) expect(await written(call), name).toEqual([]);
  });

  it('a refused call writes no entry; a failed sign-in writes its entry, with the password redacted', async () => {
    const o = await owner(env);
    const m = await signUp(env, 'Member');
    await env.t.pool.query("insert into members_roles_membership (organization_id, user_id, role) values ($1, $2, 'member')", [o.organizationId, m.userId]);
    expect(await written(() => env.server.call('invitations.create', { email: newEmail(), role: 'member' }, { cookie: m.cookie }))).toEqual([]);
    expect(await written(() => env.server.call('auth.sign-out'))).toEqual([]);
    const wrong = newPassword();
    const failed = await written(() => env.server.call('auth.sign-in', { email: o.email, password: wrong }));
    expect(failed).toEqual([{ operation: 'auth.sign-in', user_id: null, organization_id: null, subject_id: null, input: { email: o.email, password: '[redacted]' } }]);
    expect(JSON.stringify(failed)).not.toContain(wrong);
  });
});
