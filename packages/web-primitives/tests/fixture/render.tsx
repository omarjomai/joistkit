// Test setup for the fixture pages (spec 004b T013): a memory router over the web app's routes, a
// query client without retries, the PagesProvider with 004's generated "notes" client, and a fetch
// stub that answers per operation path. Arabic sets dir="rtl" on <html>, as the shell does.
import { createWebApp, PagesProvider, type Language, type SlotFill } from '@joistkit/web-primitives';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { vi } from 'vitest';
import { createApiClient } from '../../../primitives/tests/fixture/web/generated/api.ts';
import { pages } from './notes/web/pages.ts';
import { fills } from './notes/web/slots.tsx';

export interface Sent {
  method: string;
  path: string;
  query: Record<string, string>;
  body: unknown;
}

/**
 * Answers for `"<METHOD> <path>"`: a status and JSON body, a function of the request (it may return a
 * promise, which keeps the request pending until it settles), or 'network' (no answer).
 */
export type Reply = [status: number, body?: unknown] | ((sent: Sent) => [number, unknown?] | Promise<[number, unknown?]>) | 'network';

export const json = (status: number, body?: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), { status, headers: body === undefined ? {} : { 'content-type': 'application/json' } });

/** Stubs fetch; requests are recorded in order. Unanswered requests stay pending (loading). */
export function stubApi(replies: Record<string, Reply>): Sent[] {
  const sent: Sent[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      const url = new URL(request.url);
      const text = request.method === 'GET' ? '' : await request.text();
      const s: Sent = { method: request.method, path: url.pathname, query: Object.fromEntries(url.searchParams), body: text ? JSON.parse(text) : undefined };
      sent.push(s);
      const reply = replies[`${s.method} ${s.path}`];
      if (reply === undefined) return new Promise<Response>(() => {});
      if (reply === 'network') throw new TypeError('Failed to fetch');
      const [status, body] = typeof reply === 'function' ? await reply(s) : reply;
      return json(status, body);
    }),
  );
  return sent;
}

export function renderApp(path: string, options: { language?: Language; slots?: readonly SlotFill[] } = {}) {
  let language: Language = options.language ?? 'en';
  const web = options.slots === undefined ? createWebApp({ pages, slots: fills }) : createWebApp({ pages, slots: options.slots });
  const router = createMemoryRouter(web.routes, { initialEntries: [path] });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const client = createApiClient('http://localhost');
  const tree = () => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    return (
      <QueryClientProvider client={queryClient}>
        <PagesProvider client={client} language={language}>
          <RouterProvider router={router} />
        </PagesProvider>
      </QueryClientProvider>
    );
  };
  const view = render(tree());
  return {
    router,
    view,
    setLanguage: (next: Language) =>
      act(() => {
        language = next;
        view.rerender(tree());
      }),
  };
}

export const note = (n: number, extra: Record<string, unknown> = {}) => ({
  id: `00000000-0000-4000-8000-00000000000${n}`,
  organizationId: 'org-a',
  title: `Note ${n}`,
  slug: `note-${n}`,
  body: '',
  archived: false,
  ...extra,
});
