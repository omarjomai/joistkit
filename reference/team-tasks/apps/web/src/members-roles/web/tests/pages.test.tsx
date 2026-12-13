// Spec 006 T050: the members list and the member page in English and Arabic (contracts/screens.md),
// with the role texts, remove after confirmation and its refusal texts.
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { alertText, errorBody, type FakeRoutes, itShowsLoadStates, renderPages, type Reply, runConfirmed } from '../../../../test/support/pages.js';
import { memberPage } from '../pages/member.js';
import { membersPage } from '../pages/members.js';

afterEach(cleanup);
const pages = [membersPage, memberPage];
const ID = '7f0c1d2e-0000-4000-8000-0000000000d1';
const member = { id: ID, name: 'Sam', email: 'sam@example.test', role: 'owner', joinedAt: '2026-12-10T10:00:00.000Z' };

describe('members list', () => {
  const at = (reply: () => Reply | Promise<Reply>, language: 'en' | 'ar' = 'en') => renderPages(pages, '/members', { language, routes: { 'GET /api/members-roles/list': reply } });
  itShowsLoadStates(at, { reply: { status: 200, body: { members: [], total: 0 } }, text: { en: 'No members.', ar: 'لا يوجد أعضاء.' } });

  it('shows the role in the page language, and a row opens the member (Arabic)', async () => {
    const { router } = at(() => ({ status: 200, body: { members: [member], total: 1 } }), 'ar');
    expect(await screen.findByText('Sam')).toBeTruthy();
    expect(screen.getByText('مالك')).toBeTruthy();
    fireEvent.click(screen.getByText('Sam'));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/members/${ID}`));
  });
});

describe('member page', () => {
  const at = (routes: FakeRoutes, language: 'en' | 'ar' = 'en') => renderPages(pages, `/members/${ID}`, { language, routes });
  itShowsLoadStates((reply, language) => at({ 'GET /api/members-roles/get': reply }, language), {
    reply: { status: 404, body: errorBody('not_found', 'Member not found') },
    text: { en: 'Not found in this organization.', ar: 'غير موجود في هذه المنظمة.' },
  });

  it('remove asks first, then removes and goes back to the list (English)', async () => {
    let removed: unknown;
    const { router } = at({
      'GET /api/members-roles/get': () => ({ status: 200, body: { ...member, role: 'member' } }),
      'POST /api/members-roles/remove': ({ body }) => ((removed = body), { status: 200, body: { id: ID } }),
      'GET /api/members-roles/list': () => ({ status: 200, body: { members: [], total: 0 } }),
    });
    expect(await screen.findByText('Member')).toBeTruthy();
    await runConfirmed('Remove from the organization');
    await waitFor(() => expect(router.state.location.pathname).toBe('/members'));
    expect(removed).toEqual({ userId: ID });
  });

  it('removing the last owner shows the page text (Arabic)', async () => {
    at(
      {
        'GET /api/members-roles/get': () => ({ status: 200, body: member }),
        'POST /api/members-roles/remove': () => ({ status: 409, body: errorBody('conflict', 'An organization must keep at least one owner.') }),
      },
      'ar',
    );
    await runConfirmed('إزالة من المنظمة', 'تأكيد');
    expect(await alertText()).toBe('يجب أن يبقى للمنظمة مالك واحد على الأقل.');
  });

  it('a member is refused remove: the no-permission text (English)', async () => {
    at({
      'GET /api/members-roles/get': () => ({ status: 200, body: member }),
      'POST /api/members-roles/remove': () => ({ status: 403, body: errorBody('forbidden', 'Forbidden') }),
    });
    await runConfirmed('Remove from the organization');
    expect(await alertText()).toBe('You do not have permission to do this.');
  });
});
