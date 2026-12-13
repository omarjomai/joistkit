// Renders pages of the web modules for their state tests (spec 006), with a fake client in place of
// the generated one (a web module's tests may not import the client's values, rule 6). Each fake
// route answers `{ status, body }`, or never answers (the loading state).
import { createWebApp, PagesProvider, type Language, type PageDefinition, type Text } from '@joistkit/web-primitives';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router';
import { expect, it, vi } from 'vitest';

export interface Reply {
  status: number;
  body?: unknown;
}
/** `'GET /api/…'` or `'POST /api/…'` → the answer, from the request's `{ params, body }`. */
export type FakeRoutes = Record<string, (init: { params?: { query?: Record<string, unknown> }; body?: unknown }) => Reply | Promise<Reply>>;

export const never = (): Promise<Reply> => new Promise(() => {});
export const errorBody = (code: string, message: string) => ({ error: { code, message } });

export function fakeClient(routes: FakeRoutes) {
  const send = (method: 'GET' | 'POST') =>
    vi.fn(async (path: string, init: Parameters<FakeRoutes[string]>[0]) => {
      const handler = routes[`${method} ${path}`];
      if (handler === undefined) throw new Error(`no fake answer for ${method} ${path}`);
      const { status, body } = await handler(init);
      const response = new Response(body === undefined || status === 204 ? null : JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
      return status < 300 ? { data: body, response } : { error: body, response };
    });
  return { GET: send('GET'), POST: send('POST') };
}

/** Shows where the router went, for pages that navigate after success. */
function Where() {
  const location = useLocation();
  return <p data-testid="where">{location.pathname + location.search}</p>;
}

export function renderPages(pages: readonly PageDefinition[], at: string, options: { routes: FakeRoutes; language?: Language; onUnauthenticated?: (path: string) => void }) {
  const client = fakeClient(options.routes);
  const web = createWebApp({ pages });
  const router = createMemoryRouter([...web.routes, { path: '*', element: <Where /> }], { initialEntries: [at] });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <PagesProvider client={client} language={options.language ?? 'en'} onUnauthenticated={options.onUnauthenticated}>
        <RouterProvider router={router} />
      </PagesProvider>
    </QueryClientProvider>,
  );
  return { client, router };
}

export type LoadState = 'loading' | 'empty' | 'error' | 'no-permission';

/** Waits until the page shows the state (it is loading first). */
export const shows = (state: LoadState) => waitFor(() => expect(screen.getByRole('status').getAttribute('data-state')).toBe(state));

/**
 * One test per state and language for a page that loads (contracts/screens.md): loading (no
 * answer), empty (`empty`: the answer, and the text shown), error (503), no-permission (403).
 */
export function itShowsLoadStates(show: (reply: () => Reply | Promise<Reply>, language: Language) => void, empty: { reply: Reply; text: Text }) {
  const replies: Record<LoadState, () => Reply | Promise<Reply>> = {
    loading: never,
    empty: () => empty.reply,
    error: () => ({ status: 503, body: errorBody('unavailable', 'The database is unavailable') }),
    'no-permission': () => ({ status: 403, body: errorBody('forbidden', 'Forbidden') }),
  };
  for (const language of ['en', 'ar'] as const) {
    for (const state of Object.keys(replies) as LoadState[]) {
      it(`${state} state (${language})`, async () => {
        show(replies[state], language);
        await shows(state);
        if (state === 'empty') expect(screen.getByText(empty.text[language])).toBeTruthy();
      });
    }
  }
}

/** Clicks a detail page's action and confirms it in the dialog (`confirm`: the button's label). */
export async function runConfirmed(action: string, confirm = 'Confirm'): Promise<void> {
  fireEvent.click(await screen.findByRole('button', { name: action }));
  fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: confirm }));
}

/** The text of the page's alert: an action's or a form's refusal. */
export const alertText = async (): Promise<string | null> => (await screen.findByRole('alert')).textContent;
