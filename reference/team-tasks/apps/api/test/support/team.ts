// People, organizations and captured emails for the module tests (spec 006).
import { beforeEach, expect } from 'vitest';
import { configureEmail, type EmailMessage } from '../../src/notifications-email/server/public.js';
import { newEmail, newPassword } from './people.js';
import { PUBLIC_URL } from './server.js';
import type { TestEnvironment } from './setup.js';

export interface Person {
  userId: string;
  organizationId: string;
  cookie: string;
  email: string;
}

/** Signs a person up (with an organization when a name is given) and keeps their session cookie. */
export async function signUp(env: TestEnvironment, name: string, options: { organizationName?: string; language?: 'ar' | 'en'; email?: string } = {}): Promise<Person> {
  const email = options.email ?? newEmail();
  const res = await env.server.call('auth.sign-up', { name, email, password: newPassword(), language: options.language ?? 'en', ...(options.organizationName ? { organizationName: options.organizationName } : {}) });
  expect(res.status).toBe(200);
  const body = res.body as { id: string; organizationId: string | null };
  return { userId: body.id, organizationId: body.organizationId as string, cookie: res.cookie as string, email };
}

/** An owner with a new organization. */
export const owner = (env: TestEnvironment, name = 'Olivia Owner', organizationName = 'Acme') => signUp(env, name, { organizationName });

/** A member of the organization, added directly (for tests that do not go through an invitation). */
export async function memberOf(env: TestEnvironment, organizationId: string): Promise<Person> {
  const m = await signUp(env, 'Mark Member');
  await env.t.pool.query("insert into members_roles_membership (organization_id, user_id, role) values ($1, $2, 'member')", [organizationId, m.userId]);
  return { ...m, organizationId };
}

/** Emails sent during each test (`sent`); set `deliver` to fail on purpose. */
export function useEmailCapture() {
  const box = {
    sent: [] as EmailMessage[],
    deliver: (async () => {}) as (message: EmailMessage) => Promise<void>,
  };
  beforeEach(() => {
    box.sent = [];
    box.deliver = async (m) => {
      box.sent.push(m);
    };
    configureEmail({ from: 'Team tasks <no-reply@team-tasks.invalid>', appUrl: PUBLIC_URL, deliver: (m) => box.deliver(m) });
  });
  return box;
}

/** The secret in an invitation email's link. */
export const secretOf = (m: EmailMessage): string => /\/invitations\/accept\/([\w-]+)/.exec(m.text)?.[1] ?? '';
