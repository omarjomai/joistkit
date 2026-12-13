// Spec 004b US1 (quickstart V2): the fixture list page against 004's "notes" client.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createWebApp, defineListPage, PagesProvider, slot, type PageDefinition, type SlotFill } from '@joistkit/web-primitives';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { createApiClient } from '../../../primitives/tests/fixture/web/generated/api.ts';
import { note, renderApp, stubApi } from '../fixture/render.tsx';

const listOptions = {
  id: 'notes.list2',
  path: '/notes/2',
  title: { en: 'Notes', ar: 'الملاحظات' },
  operation: '/api/notes/list-notes',
  rows: 'items',
  columns: [{ field: 'title', label: { en: 'Title', ar: 'العنوان' } }],
  empty: { en: 'No notes yet.', ar: 'لا توجد ملاحظات بعد.' },
} as const;

function renderPages(pages: readonly PageDefinition[], path: string, slots: readonly SlotFill[] = []) {
  const web = createWebApp({ pages, slots });
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <PagesProvider client={createApiClient('http://localhost')} language="en">
        <RouterProvider router={createMemoryRouter(web.routes, { initialEntries: [path] })} />
      </PagesProvider>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const LIST = 'GET /api/notes/list-notes';
const texts = {
  en: { title: 'Notes', headers: ['Title', 'Slug', 'Archived'], empty: 'No notes yet.', loading: 'Loading…', error: 'Something went wrong', retry: 'Try again', denied: 'You do not have permission', next: 'Next', newNote: 'New note' },
  ar: { title: 'الملاحظات', headers: ['العنوان', 'المعرّف', 'مؤرشفة'], empty: 'لا توجد ملاحظات بعد.', loading: 'جارٍ التحميل…', error: 'حدث خطأ', retry: 'إعادة المحاولة', denied: 'ليست لديك صلاحية', next: 'التالي', newNote: 'ملاحظة جديدة' },
};

describe.each(['en', 'ar'] as const)('list page in %s', (lang) => {
  const t = texts[lang];

  it('shows the declared columns in order and the rows; the page follows the language direction', async () => {
    stubApi({ [LIST]: [200, { items: [note(1), note(2, { archived: true })] }] });
    renderApp('/notes', { language: lang });
    const table = await screen.findByRole('table');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(t.title);
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(t.headers);
    expect(within(table).getAllByRole('row')).toHaveLength(3);
    expect(within(table).getByRole('button', { name: 'Note 1' })).toBeTruthy();
    expect(document.documentElement.dir).toBe(lang === 'ar' ? 'rtl' : 'ltr');
    expect(document.querySelector('main [dir]')).toBeNull();
  });

  it('shows the empty state with the page message', async () => {
    stubApi({ [LIST]: [200, { items: [] }] });
    renderApp('/notes', { language: lang });
    const status = await screen.findByRole('status');
    await waitFor(() => expect(status.getAttribute('data-state')).toBe('empty'));
    expect(status.textContent).toBe(t.empty);
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('shows the loading state while the request is pending', () => {
    stubApi({});
    renderApp('/notes', { language: lang });
    const status = screen.getByRole('status');
    expect([status.getAttribute('data-state'), status.textContent]).toEqual(['loading', t.loading]);
  });

  it('shows the error state with a retry on a server error and when there is no answer', async () => {
    for (const reply of [[500, { error: { code: 'internal', message: 'Internal error' } }] as [number, unknown], 'network' as const]) {
      const sent = stubApi({ [LIST]: reply });
      renderApp('/notes', { language: lang });
      const status = await screen.findByRole('status');
      await waitFor(() => expect(status.getAttribute('data-state')).toBe('error'));
      expect(status.textContent).toContain(t.error);
      fireEvent.click(within(status).getByRole('button', { name: t.retry }));
      await waitFor(() => expect(sent).toHaveLength(2));
      cleanup();
      vi.unstubAllGlobals();
    }
  });

  it('shows the no-permission state on 403', async () => {
    stubApi({ [LIST]: [403, { error: { code: 'forbidden', message: 'operation notes.list-notes needs notes.read' } }] });
    renderApp('/notes', { language: lang });
    const status = await screen.findByRole('status');
    await waitFor(() => expect(status.getAttribute('data-state')).toBe('no-permission'));
    expect(status.textContent).toContain(t.denied);
  });

  it('pages with limit and offset, and opens a row and the page action', async () => {
    const sent = stubApi({ [LIST]: (s) => [200, { items: s.query.offset === '0' ? [note(1), note(2)] : [note(3)] }], 'GET /api/notes/get-note': [200, note(1)] });
    const { router } = renderApp('/notes', { language: lang });
    fireEvent.click(await screen.findByRole('button', { name: t.next }));
    await screen.findByRole('button', { name: 'Note 3' });
    expect(sent.map((s) => s.query)).toEqual([{ limit: '2', offset: '0' }, { limit: '2', offset: '2' }]);
    expect((screen.getByRole('button', { name: t.next }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Note 3' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/notes/00000000-0000-4000-8000-000000000003'));
    await router.navigate('/notes');
    fireEvent.click(await screen.findByRole('button', { name: t.newNote }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/notes/new'));
  });
});

describe('list page, other cases', () => {
  it('shows the error state when the page size is above the operation maximum (server 400)', async () => {
    const big = defineListPage({ ...listOptions, id: 'notes.big', path: '/notes/big', pageSize: 101 });
    const sent = stubApi({
      [LIST]: (s) => (Number(s.query.limit) > 100 ? [400, { error: { code: 'validation', message: 'Invalid input', issues: [{ path: 'limit', message: 'Too big: expected number to be <=100' }] } }] : [200, { items: [] }]),
    });
    renderPages([big], '/notes/big');
    const status = await screen.findByRole('status');
    await waitFor(() => expect(status.getAttribute('data-state')).toBe('error'));
    expect(sent[0]?.query.limit).toBe('101');
  });

  it('keeps the pager on a page past the end (the total is an exact multiple of the page size), so the user can go back', async () => {
    stubApi({ [LIST]: (s) => [200, { items: s.query.offset === '0' ? [note(1), note(2)] : [] }] });
    renderApp('/notes');
    fireEvent.click(await screen.findByRole('button', { name: 'Next' }));
    const status = await screen.findByRole('status');
    await waitFor(() => expect(status.getAttribute('data-state')).toBe('empty'));
    expect(status.textContent).toBe('There are no more rows.');
    expect((screen.getByRole('button', { name: 'Next' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect(await screen.findByRole('button', { name: 'Note 2' })).toBeTruthy();
  });

  it('keeps the rows, the pager and keyboard focus while the next page loads, and ignores extra presses', async () => {
    let release: (r: [number, unknown?]) => void = () => {};
    const sent = stubApi({ [LIST]: (s) => (s.query.offset === '0' ? [200, { items: [note(1), note(2)] }] : new Promise<[number, unknown?]>((r) => (release = r))) });
    renderApp('/notes');
    const next = await screen.findByRole('button', { name: 'Next' });
    next.focus();
    fireEvent.click(next);
    await waitFor(() => expect(sent).toHaveLength(2));
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByRole('table')).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Next' }));
    expect((screen.getByRole('button', { name: 'Next' }) as HTMLButtonElement).disabled).toBe(false);
    release([200, { items: [note(3)] }]);
    expect(await screen.findByRole('button', { name: 'Note 3' })).toBeTruthy();
    expect(sent.map((s) => s.query.offset)).toEqual(['0', '2']);
  });

  it('pages on while an already shown page refreshes in the background', async () => {
    let first = true;
    const sent = stubApi({
      [LIST]: (s) => {
        if (s.query.offset === '2') return [200, { items: [note(3)] }];
        if (first) {
          first = false;
          return [200, { items: [note(1), note(2)] }];
        }
        return new Promise<[number, unknown?]>(() => {}); // page 1's background refresh never answers
      },
    });
    renderApp('/notes');
    fireEvent.click(await screen.findByRole('button', { name: 'Next' }));
    await screen.findByRole('button', { name: 'Note 3' });
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
    await screen.findByRole('button', { name: 'Note 1' });
    await waitFor(() => expect(sent.filter((s) => s.query.offset === '0')).toHaveLength(2));
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByRole('button', { name: 'Note 3' })).toBeTruthy();
  });

  it('opens the row that was chosen, not the first one', async () => {
    stubApi({ [LIST]: [200, { items: [note(1), note(2)] }], 'GET /api/notes/get-note': [200, note(2)] });
    const { router } = renderApp('/notes');
    fireEvent.click(await screen.findByRole('button', { name: 'Note 2' }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/notes/${note(2).id}`));
  });

  it('gives list fills the rows, and only once the rows are shown', async () => {
    let release: (r: [number, unknown?]) => void = () => {};
    stubApi({ [LIST]: () => new Promise<[number, unknown?]>((r) => (release = r)) });
    const withSlot = defineListPage({ ...listOptions, id: 'notes.slotted', path: '/notes/slotted', slots: ['footer'] });
    const count = slot(withSlot.slots.footer, ({ rows }) => <p>{rows.length} notes</p>);
    renderPages([withSlot], '/notes/slotted', [count]);
    expect(screen.queryByRole('complementary')).toBeNull();
    release([200, { items: [note(1), note(2)] }]);
    expect((await screen.findByRole('complementary')).textContent).toBe('2 notes');
  });

  it('switches language without a new request', async () => {
    const sent = stubApi({ [LIST]: [200, { items: [note(1)] }] });
    const app = renderApp('/notes');
    await screen.findByRole('table');
    app.setLanguage('ar');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('الملاحظات');
    expect(screen.getAllByRole('columnheader')[0]?.textContent).toBe('العنوان');
    expect(document.documentElement.dir).toBe('rtl');
    expect(sent).toHaveLength(1);
  });

  it('shows booleans and empty values per language, never "null"', async () => {
    stubApi({ [LIST]: [200, { items: [note(1, { archived: true, slug: null })] }] });
    renderApp('/notes', { language: 'ar' });
    const cells = (await screen.findAllByRole('cell')).map((c) => c.textContent);
    expect(cells).toEqual(['Note 1', '', 'نعم']);
  });
});
