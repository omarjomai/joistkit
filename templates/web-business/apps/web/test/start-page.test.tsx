import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { APP_TITLE } from '../src/app-title.js';
import { StartPage } from '../src/start-page.js';

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <StartPage />
    </QueryClientProvider>,
  );
}

/** The standard error body of an operation that cannot reach the database (spec 004 FR-011). */
const unavailable = { error: { code: 'unavailable', message: 'The database is unavailable', retryable: true } };

const respond = (status: number, body: unknown) =>
  vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }));

beforeEach(() => {
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('start page (FR-014), English', () => {
  it('shows the app title as the page heading', async () => {
    vi.stubGlobal('fetch', respond(200, { status: 'ok', database: 'ok' }));
    renderPage();
    expect(screen.getByRole('heading', { level: 1, name: APP_TITLE })).toBeTruthy();
  });

  it('loading state while the health request is pending', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => {})));
    renderPage();
    const status = screen.getByRole('status');
    expect(status.getAttribute('data-state')).toBe('loading');
    expect(status.textContent).toBe('Checking the API…');
  });

  it('ok state when the API reports healthy', async () => {
    vi.stubGlobal('fetch', respond(200, { status: 'ok', database: 'ok' }));
    renderPage();
    expect(await screen.findByText('API healthy')).toBeTruthy();
    expect(screen.getByRole('status').getAttribute('data-state')).toBe('ok');
  });

  it('error state when the API reports unavailable (503)', async () => {
    vi.stubGlobal('fetch', respond(503, unavailable));
    renderPage();
    expect(await screen.findByText('API unavailable')).toBeTruthy();
    expect(screen.getByRole('status').getAttribute('data-state')).toBe('error');
  });

  it('error state, not a blank page, when the API does not answer', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))));
    renderPage();
    expect(await screen.findByText('API unavailable')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1 })).toBeTruthy();
  });
});

describe('start page (FR-014), Arabic and the language switch', () => {
  const html = () => document.documentElement;

  it('switching to Arabic sets lang="ar" and dir="rtl" and shows Arabic text', async () => {
    vi.stubGlobal('fetch', respond(200, { status: 'ok', database: 'ok' }));
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'العربية' }));
    expect(await screen.findByText('الواجهة البرمجية تعمل')).toBeTruthy();
    expect(html().getAttribute('lang')).toBe('ar');
    expect(html().getAttribute('dir')).toBe('rtl');
    expect(screen.getByRole('group', { name: 'اللغة' })).toBeTruthy();
  });

  it('switching back to English sets lang="en" and dir="ltr"', async () => {
    vi.stubGlobal('fetch', respond(200, { status: 'ok', database: 'ok' }));
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'العربية' }));
    fireEvent.click(screen.getByRole('button', { name: 'English' }));
    expect(await screen.findByText('API healthy')).toBeTruthy();
    expect(html().getAttribute('lang')).toBe('en');
    expect(html().getAttribute('dir')).toBe('ltr');
  });

  it('keeps the choice: a new page load starts in Arabic', () => {
    localStorage.setItem('lang', 'ar');
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => {})));
    renderPage();
    expect(html().getAttribute('dir')).toBe('rtl');
  });

  it('loading state in Arabic', () => {
    localStorage.setItem('lang', 'ar');
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => {})));
    renderPage();
    expect(screen.getByRole('status').textContent).toBe('جارٍ التحقق من الواجهة البرمجية…');
  });

  it('ok state in Arabic', async () => {
    localStorage.setItem('lang', 'ar');
    vi.stubGlobal('fetch', respond(200, { status: 'ok', database: 'ok' }));
    renderPage();
    expect(await screen.findByText('الواجهة البرمجية تعمل')).toBeTruthy();
  });

  it('error state in Arabic', async () => {
    localStorage.setItem('lang', 'ar');
    vi.stubGlobal('fetch', respond(503, unavailable));
    renderPage();
    expect(await screen.findByText('الواجهة البرمجية غير متاحة')).toBeTruthy();
    expect(screen.getByRole('status').getAttribute('data-state')).toBe('error');
  });
});
