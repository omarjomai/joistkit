// Spec 006 T032: the organization start page's states in English and Arabic (contracts/screens.md:
// loading, error, empty, no-permission), and a signed-out load going to sign-in.
import { cleanup, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { alertText, errorBody, itShowsLoadStates, renderPages, type Reply, runConfirmed } from '../../../../test/support/pages.js';
import { organizationPage } from '../pages/organization.js';

afterEach(cleanup);
const ID = '7f0c1d2e-0000-4000-8000-000000000001';
const at = (reply: () => Reply | Promise<Reply>, language: 'en' | 'ar' = 'en', onUnauthenticated?: (path: string) => void) =>
  renderPages([organizationPage], `/organizations/${ID}`, { language, onUnauthenticated, routes: { 'GET /api/organizations/get': reply } });

describe('organization page', () => {
  itShowsLoadStates((reply, language) => at(reply, language), {
    reply: { status: 404, body: errorBody('not_found', 'Organization not found') },
    text: { en: 'This organization is not one you act in.', ar: 'هذه المنظمة ليست المنظمة التي تعمل فيها.' },
  });

  for (const language of ['en', 'ar'] as const) {
    it(`shows the organization (${language})`, async () => {
      at(() => ({ status: 200, body: { id: ID, name: 'Blue Desk', slug: 'blue-desk' } }), language);
      expect(await screen.findByText('Blue Desk')).toBeTruthy();
      expect(screen.getByText(language === 'en' ? 'Short name' : 'الاسم المختصر')).toBeTruthy();
      expect(screen.getByRole('heading', { level: 1, name: language === 'en' ? 'Organization' : 'المنظمة' })).toBeTruthy();
    });
  }

  it('a signed-out load goes to sign-in with this page to return to, and shows nothing', async () => {
    const toSignIn = vi.fn();
    at(() => ({ status: 401, body: errorBody('unauthenticated', 'Sign in first') }), 'en', toSignIn);
    await waitFor(() => expect(toSignIn).toHaveBeenCalledWith(`/organizations/${ID}`));
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('leave asks first, then leaves and goes to / (English)', async () => {
    const { router } = renderPages([organizationPage], `/organizations/${ID}`, {
      routes: { 'GET /api/organizations/get': () => ({ status: 200, body: { id: ID, name: 'Blue Desk', slug: 'blue-desk' } }), 'POST /api/members-roles/leave': () => ({ status: 200, body: { id: 'u1' } }) },
    });
    await runConfirmed('Leave the organization');
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });

  it('the last owner leaving shows the page text (Arabic)', async () => {
    renderPages([organizationPage], `/organizations/${ID}`, {
      language: 'ar',
      routes: {
        'GET /api/organizations/get': () => ({ status: 200, body: { id: ID, name: 'Blue Desk', slug: 'blue-desk' } }),
        'POST /api/members-roles/leave': () => ({ status: 409, body: errorBody('conflict', 'An organization must keep at least one owner.') }),
      },
    });
    await runConfirmed('مغادرة المنظمة', 'تأكيد');
    expect(await alertText()).toBe('يجب أن يبقى للمنظمة مالك واحد على الأقل.');
  });
});
