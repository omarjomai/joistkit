// Spec 006 T040: the accept page's states in English and Arabic (contracts/screens.md), its texts for
// the state and the invitee check, the accept action (input from the path, then the organization,
// refusals in the page's texts, signed out to sign-in), and secretFromPath.
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { errorBody, itShowsLoadStates, renderPages, type FakeRoutes } from '../../../../test/support/pages.js';
import { acceptPage } from '../pages/accept.js';
import { secretFromPath } from '../secret.js';

afterEach(cleanup);
const SECRET = 'AbC-123_xyz';
const PATH = `/invitations/accept/${SECRET}`;
const preview = { organizationName: 'Blue Desk', inviterName: 'Rana', email: 'sam@example.test', role: 'member', state: 'pending', signedInAsInvitee: true };
const at = (routes: FakeRoutes, language: 'en' | 'ar' = 'en', onUnauthenticated?: (path: string) => void) => {
  window.history.replaceState(null, '', PATH);
  return renderPages([acceptPage], PATH, { routes, language, onUnauthenticated });
};

describe('accept page', () => {
  itShowsLoadStates((reply, language) => at({ 'GET /api/invitations/preview': reply }, language), {
    reply: { status: 404, body: errorBody('not_found', 'Invitation not found') },
    text: { en: 'This invitation link is not valid. Ask for a new invitation.', ar: 'رابط الدعوة هذا غير صالح. اطلب دعوة جديدة.' },
  });

  it('loads the preview by the secret in the path and shows it in Arabic', async () => {
    let asked: unknown;
    at({ 'GET /api/invitations/preview': ({ params }) => ((asked = params?.query), { status: 200, body: { ...preview, state: 'revoked', signedInAsInvitee: false } }) }, 'ar');
    expect(await screen.findByText('Blue Desk')).toBeTruthy();
    expect(asked).toEqual({ id: SECRET });
    expect(screen.getByText('عضو')).toBeTruthy();
    expect(screen.getByText('ملغاة')).toBeTruthy();
    expect(screen.getByText('لا: سجّل الدخول بالعنوان المدعو')).toBeTruthy();
  });

  it('accept sends the secret from the path and lands in the organization (English)', async () => {
    let sent: unknown;
    const { router } = at({
      'GET /api/invitations/preview': () => ({ status: 200, body: preview }),
      'POST /api/invitations/accept': ({ body }) => ((sent = body), { status: 200, body: { id: 'i1', organizationId: 'o1' } }),
    });
    expect(await screen.findByText('Yes')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Accept and join' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/organizations/o1'));
    expect(sent).toEqual({ id: SECRET });
  });

  it('a refused accept shows the page text (Arabic)', async () => {
    at(
      {
        'GET /api/invitations/preview': () => ({ status: 200, body: preview }),
        'POST /api/invitations/accept': () => ({ status: 409, body: errorBody('conflict', 'This invitation has expired.') }),
      },
      'ar',
    );
    fireEvent.click(await screen.findByRole('button', { name: 'قبول والانضمام' }));
    expect((await screen.findByRole('alert')).textContent).toBe('لم يعد بالإمكان قبول هذه الدعوة.');
  });

  it('signed out, accept sends the person to sign-in with this page to return to', async () => {
    const toSignIn = vi.fn();
    at(
      {
        'GET /api/invitations/preview': () => ({ status: 200, body: { ...preview, signedInAsInvitee: null } }),
        'POST /api/invitations/accept': () => ({ status: 401, body: errorBody('unauthenticated', 'Sign in first') }),
      },
      'en',
      toSignIn,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Accept and join' }));
    await waitFor(() => expect(toSignIn).toHaveBeenCalledWith(PATH));
  });

  it('a cross-site accept refused as not permitted shows the no-permission text', async () => {
    at({
      'GET /api/invitations/preview': () => ({ status: 200, body: preview }),
      'POST /api/invitations/accept': () => ({ status: 403, body: errorBody('forbidden', 'Cross-site request refused') }),
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Accept and join' }));
    expect((await screen.findByRole('alert')).textContent).toBe('You do not have permission to do this.');
  });
});

describe('secretFromPath', () => {
  it('reads the secret of an accept path, decoded', () => {
    expect(secretFromPath('/invitations/accept/AbC-123_xyz')).toBe('AbC-123_xyz');
    expect(secretFromPath('/invitations/accept/a%2Bb')).toBe('a+b');
  });

  it('is empty for any other path, or a broken escape', () => {
    expect(secretFromPath('/invitations/abc')).toBe('');
    expect(secretFromPath('/invitations/accept/')).toBe('');
    expect(secretFromPath('/invitations/accept/%E0%A4%A')).toBe('');
  });

  it('reads the current page by default', () => {
    window.history.replaceState(null, '', '/invitations/accept/from-the-page');
    expect(secretFromPath()).toBe('from-the-page');
  });
});
