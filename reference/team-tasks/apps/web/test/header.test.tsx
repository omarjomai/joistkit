// Spec 006 T032: the header, the guard and `/` (contracts/screens.md "Header", "Guard"), on the app's
// real routes with the generated client over a stubbed fetch.
import { createWebApp, PagesProvider } from '@joistkit/web-primitives';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../src/api.js';
import { appRoutes } from '../src/header.js';
import { pages, publicPaths, slots } from '../src/pages.js';

const ORG = '7f0c1d2e-0000-4000-8000-0000000000a1';
const OTHER = '7f0c1d2e-0000-4000-8000-0000000000b2';
const user = { id: '7f0c1d2e-0000-4000-8000-000000000001', name: 'Rana', email: 'rana@example.test', language: 'en' };
const mine = (active: string | null, organizations = [{ id: ORG, name: 'Blue Desk', role: 'owner' }]) => ({ organizations, activeOrganizationId: active, permissions: [] as string[] });

type Answer = { status: number; body?: unknown };
let answers: Record<string, (body: unknown) => Answer>;
let calls: string[];

beforeEach(() => {
  localStorage.clear();
  calls = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      const url = new URL(request.url);
      const key = `${request.method} ${url.pathname}`;
      calls.push(key);
      const body = request.method === 'POST' ? await request.json().catch(() => null) : null;
      const answer = answers[key]?.(body) ?? { status: 404, body: { error: { code: 'not_found', message: key } } };
      return new Response(answer.status === 204 ? null : JSON.stringify(answer.body), { status: answer.status, headers: { 'content-type': 'application/json' } });
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderAt(path: string) {
  const router = createMemoryRouter(appRoutes(createWebApp({ pages, slots })), { initialEntries: [path] });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <PagesProvider client={api} language="en">
        <RouterProvider router={router} />
      </PagesProvider>
    </QueryClientProvider>,
  );
  return Object.assign(router, { queryClient });
}
const pathOf = (router: ReturnType<typeof renderAt>) => router.state.location.pathname + router.state.location.search;
const signedOut = () => ({ 'GET /api/auth/me': () => ({ status: 200, body: { user: null } }) });
const signedIn = (m: ReturnType<typeof mine>, extra: typeof answers = {}) => ({
  'GET /api/auth/me': () => ({ status: 200, body: { user } }),
  'GET /api/members-roles/mine': () => ({ status: 200, body: m }),
  ...extra,
});

describe('the guard', () => {
  it('a signed-out visit to a signed-in page goes to sign-in with the page to return to', async () => {
    answers = signedOut();
    const router = renderAt(`/organizations/${ORG}`);
    await waitFor(() => expect(pathOf(router)).toBe(`/sign-in?next=${encodeURIComponent(`/organizations/${ORG}`)}`));
    expect(await screen.findByRole('heading', { level: 1, name: 'Sign in' })).toBeTruthy();
  });

  it('a session that ended (mine answers 401) also goes to sign-in', async () => {
    answers = { 'GET /api/auth/me': () => ({ status: 200, body: { user } }), 'GET /api/members-roles/mine': () => ({ status: 401, body: { error: { code: 'unauthenticated', message: 'x' } } }) };
    const router = renderAt('/');
    await waitFor(() => expect(pathOf(router)).toBe('/sign-in?next=%2F'));
  });

  it('going to sign-in drops the pages\' cached data, so the next person never sees it (review F2)', async () => {
    answers = signedOut();
    const router = renderAt('/invitations');
    const key = ['/api/invitations/list', { limit: 20, offset: 0 }];
    router.queryClient.setQueryData(key, { ok: true, status: 200, data: { invitations: [{ email: 'someone@example.test' }], total: 1 } });
    await waitFor(() => expect(pathOf(router)).toBe('/sign-in?next=%2Finvitations'));
    expect(router.queryClient.getQueryData(key)).toBeUndefined();
  });

  it('a public page opens signed out', async () => {
    answers = signedOut();
    renderAt('/sign-up');
    expect(await screen.findByRole('heading', { level: 1, name: 'Create your account and organization' })).toBeTruthy();
  });
});

describe('/', () => {
  it('goes to the organization the person acts in', async () => {
    answers = signedIn(mine(ORG), { 'GET /api/organizations/get': () => ({ status: 200, body: { id: ORG, name: 'Blue Desk', slug: 'blue-desk' } }) });
    const router = renderAt('/');
    await waitFor(() => expect(pathOf(router)).toBe(`/organizations/${ORG}`));
    expect(await screen.findByText('blue-desk')).toBeTruthy();
    expect(screen.getByText('Blue Desk', { selector: 'span' })).toBeTruthy();
  });

  it('says "You belong to no organization yet." when the person has none', async () => {
    answers = signedIn(mine(null, []));
    renderAt('/');
    expect(await screen.findByText('You belong to no organization yet. Ask an owner to invite you.')).toBeTruthy();
  });
});

describe('the header', () => {
  it('signed out: the language switch, and sign-in and sign-up links that keep the page to return to', async () => {
    answers = signedOut();
    renderAt('/sign-in?next=%2Fmembers');
    const signIn = await screen.findByRole('link', { name: 'Sign in' });
    expect(signIn.getAttribute('href')).toBe('/sign-in?next=%2Fmembers');
    expect(screen.getByRole('link', { name: 'Sign up' }).getAttribute('href')).toBe('/sign-up');
    expect(screen.getByRole('group', { name: 'Language' })).toBeTruthy();
  });

  it('on an accept page, the sign-up link asks no organization name and returns there', async () => {
    answers = signedOut();
    renderAt('/sign-in?next=%2Finvitations%2Faccept%2Fs1');
    const signUp = await screen.findByRole('link', { name: 'Sign up' });
    expect(signUp.getAttribute('href')).toBe('/sign-up/invited?next=%2Finvitations%2Faccept%2Fs1');
  });

  it('switching to Arabic turns the page right to left', async () => {
    answers = signedOut();
    renderAt('/sign-in');
    fireEvent.click(await screen.findByRole('button', { name: 'العربية' }));
    await waitFor(() => expect(document.documentElement.getAttribute('dir')).toBe('rtl'));
    expect(await screen.findByRole('link', { name: 'تسجيل الدخول' })).toBeTruthy();
  });

  it('signed in: the organization name and sign-out; the page takes the person\'s stored language', async () => {
    answers = signedIn(mine(ORG), {
      'GET /api/auth/me': () => ({ status: 200, body: { user: { ...user, language: 'ar' } } }),
      'GET /api/organizations/get': () => ({ status: 200, body: { id: ORG, name: 'Blue Desk', slug: 'blue-desk' } }),
      'POST /api/auth/sign-out': () => ({ status: 204 }),
    });
    const router = renderAt(`/organizations/${ORG}`);
    expect(await screen.findByRole('button', { name: 'تسجيل الخروج' })).toBeTruthy();
    await waitFor(() => expect(document.documentElement.getAttribute('dir')).toBe('rtl'));
    fireEvent.click(screen.getByRole('button', { name: 'تسجيل الخروج' }));
    await waitFor(() => expect(calls).toContain('POST /api/auth/sign-out'));
    await waitFor(() => expect(router.state.location.pathname).toBe('/sign-in'));
  });

  it('opening one of the person\'s organizations that they do not act in switches to it first', async () => {
    let active = ORG;
    let switched: unknown;
    const both = [
      { id: ORG, name: 'Blue Desk', role: 'owner' },
      { id: OTHER, name: 'Green Desk', role: 'member' },
    ];
    answers = {
      'GET /api/auth/me': () => ({ status: 200, body: { user } }),
      'GET /api/members-roles/mine': () => ({ status: 200, body: mine(active, both) }),
      'POST /api/auth/switch-organization': (body) => {
        switched = body;
        active = OTHER;
        return { status: 204 };
      },
      'GET /api/organizations/get': () => ({ status: 200, body: { id: OTHER, name: 'Green Desk', slug: 'green-desk' } }),
    };
    renderAt(`/organizations/${OTHER}`);
    expect(await screen.findByText('green-desk')).toBeTruthy();
    expect(switched).toEqual({ organizationId: OTHER });
    // The page loaded only after the switch.
    expect(calls.indexOf('POST /api/auth/switch-organization')).toBeLessThan(calls.indexOf('GET /api/organizations/get'));
  });

  it('an organization the person does not belong to is not switched to (the page shows not found)', async () => {
    answers = signedIn(mine(ORG), { 'GET /api/organizations/get': () => ({ status: 404, body: { error: { code: 'not_found', message: 'Organization not found' } } }) });
    renderAt(`/organizations/${OTHER}`);
    expect(await screen.findByText('This organization is not one you act in.')).toBeTruthy();
    expect(calls).not.toContain('POST /api/auth/switch-organization');
  });
});

describe('the guard on every signed-in page (T052, FR-019)', () => {
  const signedInPaths = pages.map((p) => p.path as string).filter((p) => !(publicPaths as readonly string[]).includes(p));

  it('covers every page that needs sign-in, the form page /invitations/new included', () => {
    expect(signedInPaths.sort()).toEqual(['/invitations', '/invitations/:id', '/invitations/new', '/members', '/members/:id', '/organizations/:id']);
  });

  for (const path of ['/invitations', '/invitations/:id', '/invitations/new', '/members', '/members/:id', '/organizations/:id']) {
    it(`a signed-out visit to ${path} goes to sign-in, and sign-in returns there`, async () => {
      const at = path.replace(':id', ORG);
      let signedIn = false;
      answers = {
        'GET /api/auth/me': () => ({ status: 200, body: { user: signedIn ? user : null } }),
        'GET /api/members-roles/mine': () => ({ status: 200, body: mine(ORG) }),
        'POST /api/auth/sign-in': () => ((signedIn = true), { status: 200, body: { id: user.id } }),
      };
      const router = renderAt(at);
      const signInAt = `/sign-in?next=${encodeURIComponent(at)}`;
      await waitFor(() => expect(pathOf(router)).toBe(signInAt));
      // The browser's address is the sign-in page's (createBrowserRouter keeps them equal).
      window.history.replaceState(null, '', signInAt);
      fireEvent.change(await screen.findByLabelText('Email address'), { target: { value: 'rana@example.test' } });
      fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'a-long-password' } });
      fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
      await waitFor(() => expect(pathOf(router)).toBe(at));
    });
  }

  it('the signed-in header runs right to left in Arabic', async () => {
    answers = signedIn(mine(ORG), {
      'GET /api/auth/me': () => ({ status: 200, body: { user: { ...user, language: 'ar' } } }),
      'GET /api/members-roles/list': () => ({ status: 200, body: { members: [], total: 0 } }),
    });
    renderAt('/members');
    expect(await screen.findByRole('button', { name: 'تسجيل الخروج' })).toBeTruthy();
    await waitFor(() => expect(document.documentElement.getAttribute('dir')).toBe('rtl'));
    expect(document.documentElement.getAttribute('lang')).toBe('ar');
  });
});

describe('the links to the organization\'s pages', () => {
  it('an owner gets Members and Invitations; a member gets Members only', async () => {
    const page = { 'GET /api/organizations/get': () => ({ status: 200, body: { id: ORG, name: 'Blue Desk', slug: 'blue-desk' } }) };
    answers = signedIn({ ...mine(ORG), permissions: ['invitations.manage', 'members-roles.manage', 'members-roles.view'] }, page);
    renderAt(`/organizations/${ORG}`);
    const nav = await screen.findByRole('navigation', { name: 'Organization pages' });
    expect((await within(nav).findByRole('link', { name: 'Members' })).getAttribute('href')).toBe('/members');
    expect(within(nav).getByRole('link', { name: 'Invitations' }).getAttribute('href')).toBe('/invitations');
    cleanup();
    answers = signedIn({ ...mine(ORG, [{ id: ORG, name: 'Blue Desk', role: 'member' }]), permissions: ['members-roles.view'] }, page);
    renderAt(`/organizations/${ORG}`);
    const memberNav = await screen.findByRole('navigation', { name: 'Organization pages' });
    expect(await within(memberNav).findByRole('link', { name: 'Members' })).toBeTruthy();
    expect(within(memberNav).queryByRole('link', { name: 'Invitations' })).toBeNull();
  });

  it('they read in Arabic for an Arabic-speaking person', async () => {
    answers = signedIn({ ...mine(ORG), permissions: ['invitations.manage', 'members-roles.view'] }, {
      'GET /api/auth/me': () => ({ status: 200, body: { user: { ...user, language: 'ar' } } }),
      'GET /api/organizations/get': () => ({ status: 200, body: { id: ORG, name: 'Blue Desk', slug: 'blue-desk' } }),
    });
    renderAt(`/organizations/${ORG}`);
    const nav = await screen.findByRole('navigation', { name: 'صفحات المنظمة' });
    expect(await within(nav).findByRole('link', { name: 'الأعضاء' })).toBeTruthy();
    expect(within(nav).getByRole('link', { name: 'الدعوات' })).toBeTruthy();
  });
});

