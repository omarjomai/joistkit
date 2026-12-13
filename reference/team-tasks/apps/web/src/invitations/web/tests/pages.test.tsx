// Spec 006 T037: the invitation pages' states in English and Arabic (contracts/screens.md): the list
// with its value texts, the invitation with revoke and send again, the invite form.
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { alertText, errorBody, type FakeRoutes, itShowsLoadStates, renderPages, type Reply, runConfirmed } from '../../../../test/support/pages.js';
import { invitationPage } from '../pages/invitation.js';
import { invitationsPage } from '../pages/list.js';
import { newInvitationPage } from '../pages/new.js';

afterEach(cleanup);
const pages = [invitationsPage, newInvitationPage, invitationPage];
const ID = '7f0c1d2e-0000-4000-8000-0000000000c1';
const invitation = { id: ID, email: 'sam@example.test', role: 'owner', status: 'expired', expiresAt: '2026-12-17T10:00:00.000Z', invitedBy: 'Rana' };
/** Waits until the router is at the path. */
const isAt = (router: { state: { location: { pathname: string } } }, path: string) => waitFor(() => expect(router.state.location.pathname).toBe(path));

describe('invitations list', () => {
  const at = (reply: () => Reply | Promise<Reply>, language: 'en' | 'ar' = 'en') => renderPages(pages, '/invitations', { language, routes: { 'GET /api/invitations/list': reply } });
  itShowsLoadStates(at, { reply: { status: 200, body: { invitations: [], total: 0 } }, text: { en: 'No pending invitations.', ar: 'لا توجد دعوات قيد الانتظار.' } });

  it('shows the role and status in the page language, and a row opens the invitation (Arabic)', async () => {
    const { router } = at(() => ({ status: 200, body: { invitations: [invitation], total: 1 } }), 'ar');
    expect(await screen.findByText('sam@example.test')).toBeTruthy();
    expect(screen.getByText('مالك')).toBeTruthy();
    expect(screen.getByText('منتهية الصلاحية')).toBeTruthy();
    fireEvent.click(screen.getByText('sam@example.test'));
    await isAt(router, `/invitations/${ID}`);
  });

  it('offers "Invite someone" (English)', async () => {
    const { router } = at(() => ({ status: 200, body: { invitations: [{ ...invitation, status: 'pending', role: 'member' }], total: 1 } }));
    expect(await screen.findByText('Pending')).toBeTruthy();
    expect(screen.getByText('Member')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Invite someone' }));
    await isAt(router, '/invitations/new');
  });
});

describe('invitation page', () => {
  const at = (routes: FakeRoutes, language: 'en' | 'ar' = 'en') => renderPages(pages, `/invitations/${ID}`, { language, routes });
  itShowsLoadStates((reply, language) => at({ 'GET /api/invitations/get': reply }, language), {
    reply: { status: 404, body: errorBody('not_found', 'Invitation not found') },
    text: { en: 'Not found in this organization.', ar: 'غير موجود في هذه المنظمة.' },
  });

  it('revoke asks first, then runs; a refusal shows the page text (Arabic)', async () => {
    let revoked: unknown;
    at(
      {
        'GET /api/invitations/get': () => ({ status: 200, body: { ...invitation, status: 'pending' } }),
        'POST /api/invitations/revoke': ({ body }) => {
          revoked = body;
          return { status: 409, body: errorBody('conflict', 'This invitation is no longer pending.') };
        },
      },
      'ar',
    );
    await runConfirmed('إلغاء الدعوة', 'تأكيد');
    expect(await alertText()).toBe('لم تعد هذه الدعوة قيد الانتظار.');
    expect(revoked).toEqual({ id: ID });
  });

  it('send again invites the same address with the same role and reloads (English)', async () => {
    let sent: unknown;
    let loads = 0;
    at({
      'GET /api/invitations/get': () => {
        loads++;
        return { status: 200, body: invitation };
      },
      'POST /api/invitations/create': ({ body }) => {
        sent = body;
        return { status: 200, body: { id: ID } };
      },
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Send again' }));
    await waitFor(() => expect(loads).toBe(2));
    expect(sent).toEqual({ email: 'sam@example.test', role: 'owner' });
  });

  it('a member is refused the actions: no-permission text at the action (English)', async () => {
    at({
      'GET /api/invitations/get': () => ({ status: 200, body: invitation }),
      'POST /api/invitations/create': () => ({ status: 403, body: errorBody('forbidden', 'Forbidden') }),
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Send again' }));
    expect(await alertText()).toBe('You do not have permission to do this.');
  });
});

describe('invite form', () => {
  const fill = (lang: 'en' | 'ar') => {
    fireEvent.change(screen.getByLabelText(lang === 'en' ? 'Email address' : 'البريد الإلكتروني'), { target: { value: 'sam@example.test' } });
    fireEvent.change(screen.getByLabelText(lang === 'en' ? 'Role' : 'الدور'), { target: { value: 'member' } });
  };

  it('sends the invitation and opens it (English)', async () => {
    const { router } = renderPages(pages, '/invitations/new', { routes: { 'POST /api/invitations/create': () => ({ status: 200, body: { id: ID } }), 'GET /api/invitations/get': () => ({ status: 200, body: invitation }) } });
    fill('en');
    fireEvent.click(screen.getByRole('button', { name: 'Send the invitation' }));
    await isAt(router, `/invitations/${ID}`);
  });

  it('an existing member shows the page text (Arabic)', async () => {
    renderPages(pages, '/invitations/new', { language: 'ar', routes: { 'POST /api/invitations/create': () => ({ status: 409, body: errorBody('conflict', 'This person is already a member.') }) } });
    fill('ar');
    fireEvent.click(screen.getByRole('button', { name: 'إرسال الدعوة' }));
    expect(await alertText()).toBe('هذا الشخص عضو بالفعل، أو دُعي للتو.');
  });

  for (const language of ['en', 'ar'] as const) {
    it(`a member gets the no-permission state (${language})`, async () => {
      renderPages(pages, '/invitations/new', { language, routes: { 'POST /api/invitations/create': () => ({ status: 403, body: errorBody('forbidden', 'Forbidden') }) } });
      fill(language);
      fireEvent.click(screen.getByRole('button', { name: language === 'en' ? 'Send the invitation' : 'إرسال الدعوة' }));
      await waitFor(() => expect(screen.getByRole('status').getAttribute('data-state')).toBe('no-permission'));
    });
  }
});
