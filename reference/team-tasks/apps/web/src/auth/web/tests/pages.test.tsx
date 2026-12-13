// Spec 006 T032: the states of the sign-up, invited sign-up and sign-in pages, in English and
// Arabic (contracts/screens.md). Forms load nothing, so they have only the error state, and their
// refusals in the page's own texts.
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { errorBody, renderPages, type FakeRoutes } from '../../../../test/support/pages.js';
import { signInPage } from '../pages/sign-in.js';
import { signUpInvitedPage } from '../pages/sign-up-invited.js';
import { signUpPage } from '../pages/sign-up.js';

afterEach(cleanup);
const pages = [signUpPage, signUpInvitedPage, signInPage];
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const where = async () => (await screen.findByTestId('where')).textContent;

function fillSignUp(lang: 'en' | 'ar') {
  const en = lang === 'en';
  type(en ? 'Your name' : 'اسمك', 'Rana');
  type(en ? 'Email address' : 'البريد الإلكتروني', 'rana@example.test');
  type(en ? 'Password (12 to 128 characters)' : 'كلمة المرور (من 12 إلى 128 حرفًا)', 'a-long-password');
  fireEvent.change(screen.getByLabelText(en ? 'Language' : 'اللغة'), { target: { value: 'ar' } });
}

describe('sign-up page', () => {
  it('shows its fields, the password masked as a new password (English)', () => {
    renderPages(pages, '/sign-up', { routes: {} });
    expect(screen.getByRole('heading', { level: 1, name: 'Create your account and organization' })).toBeTruthy();
    const password = screen.getByLabelText('Password (12 to 128 characters)');
    expect(password.getAttribute('type')).toBe('password');
    expect(password.getAttribute('autocomplete')).toBe('new-password');
    expect(screen.getByLabelText('Organization name')).toBeTruthy();
  });

  it('after sign-up goes to the new organization', async () => {
    let sent: unknown;
    const routes: FakeRoutes = {
      'POST /api/auth/sign-up': ({ body }) => {
        sent = body;
        return { status: 200, body: { id: 'u1', organizationId: 'o1' } };
      },
    };
    renderPages(pages, '/sign-up', { routes });
    fillSignUp('en');
    type('Organization name', 'Blue Desk');
    fireEvent.click(screen.getByRole('button', { name: 'Sign up' }));
    expect(await where()).toBe('/organizations/o1');
    expect(sent).toEqual({ name: 'Rana', email: 'rana@example.test', password: 'a-long-password', language: 'ar', organizationName: 'Blue Desk' });
  });

  it('a taken email shows the page text in Arabic, and the password is cleared', async () => {
    renderPages(pages, '/sign-up', { language: 'ar', routes: { 'POST /api/auth/sign-up': () => ({ status: 409, body: errorBody('conflict', 'An account with this email already exists.') }) } });
    expect(screen.getByRole('heading', { level: 1, name: 'أنشئ حسابك ومنظمتك' })).toBeTruthy();
    fillSignUp('ar');
    fireEvent.click(screen.getByRole('button', { name: 'إنشاء الحساب' }));
    expect((await screen.findByRole('alert')).textContent).toBe('يوجد حساب بهذا البريد الإلكتروني بالفعل.');
    expect((screen.getByLabelText('كلمة المرور (من 12 إلى 128 حرفًا)') as HTMLInputElement).value).toBe('');
  });

  it('error state when the server fails, in English and Arabic', async () => {
    const routes: FakeRoutes = { 'POST /api/auth/sign-up': () => ({ status: 503, body: errorBody('unavailable', 'The database is unavailable') }) };
    renderPages(pages, '/sign-up', { routes });
    fillSignUp('en');
    fireEvent.click(screen.getByRole('button', { name: 'Sign up' }));
    expect((await screen.findByRole('status')).getAttribute('data-state')).toBe('error');
    cleanup();
    renderPages(pages, '/sign-up', { routes, language: 'ar' });
    fillSignUp('ar');
    fireEvent.click(screen.getByRole('button', { name: 'إنشاء الحساب' }));
    expect((await screen.findByRole('status')).getAttribute('data-state')).toBe('error');
  });
});

describe('invited sign-up page', () => {
  it('asks no organization name and returns to the accept page (Arabic)', async () => {
    renderPages(pages, '/sign-up/invited?next=%2Finvitations%2Faccept%2Fs1', { language: 'ar', routes: { 'POST /api/auth/sign-up': () => ({ status: 200, body: { id: 'u1', organizationId: null } }) } });
    window.history.replaceState(null, '', '/sign-up/invited?next=%2Finvitations%2Faccept%2Fs1');
    expect(screen.getByRole('heading', { level: 1, name: 'أنشئ حسابك للانضمام' })).toBeTruthy();
    expect(screen.queryByLabelText('اسم المنظمة')).toBeNull();
    fillSignUp('ar');
    fireEvent.click(screen.getByRole('button', { name: 'إنشاء الحساب' }));
    expect(await where()).toBe('/invitations/accept/s1');
  });

  it('a taken email shows the page text (English)', async () => {
    renderPages(pages, '/sign-up/invited', { routes: { 'POST /api/auth/sign-up': () => ({ status: 409, body: errorBody('conflict', 'x') }) } });
    fillSignUp('en');
    fireEvent.click(screen.getByRole('button', { name: 'Sign up' }));
    expect((await screen.findByRole('alert')).textContent).toBe('An account with this email already exists.');
  });
});

describe('sign-in page', () => {
  const fill = (lang: 'en' | 'ar') => {
    type(lang === 'en' ? 'Email address' : 'البريد الإلكتروني', 'rana@example.test');
    type(lang === 'en' ? 'Password' : 'كلمة المرور', 'a-long-password');
  };

  it('the password is masked as the current password; after sign-in it returns to next', async () => {
    window.history.replaceState(null, '', '/sign-in?next=%2Fmembers');
    renderPages(pages, '/sign-in?next=%2Fmembers', { routes: { 'POST /api/auth/sign-in': () => ({ status: 200, body: { id: 'u1' } }) } });
    expect(screen.getByLabelText('Password').getAttribute('autocomplete')).toBe('current-password');
    fill('en');
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await where()).toBe('/members');
  });

  it('a refused sign-in shows one text for every cause, in English and Arabic', async () => {
    const routes: FakeRoutes = { 'POST /api/auth/sign-in': () => ({ status: 401, body: errorBody('unauthenticated', 'The sign-in was not accepted.') }) };
    renderPages(pages, '/sign-in', { routes });
    fill('en');
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect((await screen.findByRole('alert')).textContent).toBe('The email or password is wrong.');
    expect((screen.getByLabelText('Password') as HTMLInputElement).value).toBe('');
    cleanup();
    renderPages(pages, '/sign-in', { routes, language: 'ar' });
    fill('ar');
    fireEvent.click(screen.getByRole('button', { name: 'تسجيل الدخول' }));
    expect((await screen.findByRole('alert')).textContent).toBe('البريد الإلكتروني أو كلمة المرور غير صحيحة.');
  });

  it('error state when the server does not answer (Arabic)', async () => {
    renderPages(pages, '/sign-in', { language: 'ar', routes: { 'POST /api/auth/sign-in': () => Promise.reject(new TypeError('Failed to fetch')) } });
    fill('ar');
    fireEvent.click(screen.getByRole('button', { name: 'تسجيل الدخول' }));
    expect((await screen.findByRole('status')).getAttribute('data-state')).toBe('error');
  });
});
