// Spec 004b US3 (quickstart V3): the fixture "new note" form against 004's "notes" client.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createWebApp, defineFormPage, PagesProvider } from '@joistkit/web-primitives';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { toInput } from '../../src/form-page.tsx';
import { createApiClient } from '../../../primitives/tests/fixture/web/generated/api.ts';
import { newNote } from '../fixture/notes/web/pages/new-note.tsx';
import { note, renderApp, stubApi } from '../fixture/render.tsx';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const CREATE = 'POST /api/notes/create-note';
const texts = {
  en: { labels: ['Title', 'Slug', 'Text'], submit: 'Create note', denied: 'You do not have permission', error: 'Something went wrong', retry: 'Try again' },
  ar: { labels: ['العنوان', 'المعرّف', 'النص'], submit: 'إنشاء الملاحظة', denied: 'ليست لديك صلاحية', error: 'حدث خطأ', retry: 'إعادة المحاولة' },
};

const fill = (labels: string[], values: string[]) => labels.forEach((l, i) => fireEvent.change(screen.getByLabelText(l), { target: { value: values[i] } }));

describe.each(['en', 'ar'] as const)('form page in %s', (lang) => {
  const t = texts[lang];

  it('shows exactly the listed fields, with fitting controls and labels', () => {
    stubApi({});
    renderApp('/notes/new', { language: lang });
    const form = document.querySelector('form') as HTMLFormElement;
    expect(within(form).getAllByRole('textbox').map((c) => c.getAttribute('name'))).toEqual(['title', 'slug', 'body']);
    expect(screen.getByLabelText(t.labels[2] as string).tagName).toBe('TEXTAREA');
    expect(screen.getByRole('button', { name: t.submit })).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('sends one request with the input, then goes to the declared place', async () => {
    const sent = stubApi({ [CREATE]: [200, note(7, { title: 'Hello', slug: 'hello' })] });
    const { router } = renderApp('/notes/new', { language: lang });
    fill(t.labels, ['Hello', 'hello', 'Body text']);
    fireEvent.click(screen.getByRole('button', { name: t.submit }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/notes/00000000-0000-4000-8000-000000000007'));
    expect(sent.filter((s) => s.method === 'POST')).toEqual([{ method: 'POST', path: '/api/notes/create-note', query: {}, body: { title: 'Hello', slug: 'hello', body: 'Body text' } }]);
  });

  it('puts server validation messages under their fields, keeps the values, and shows the rest at form level', async () => {
    stubApi({
      [CREATE]: [
        400,
        {
          error: {
            code: 'validation',
            message: 'Invalid input',
            issues: [
              { path: 'slug', message: 'Invalid string: must match pattern' },
              { path: 'secret', message: 'Too long' },
            ],
          },
        },
      ],
    });
    renderApp('/notes/new', { language: lang });
    fill(t.labels, ['Hello', 'Bad Slug', '']);
    fireEvent.click(screen.getByRole('button', { name: t.submit }));
    const slug = screen.getByLabelText(t.labels[1] as string);
    await waitFor(() => expect(slug.getAttribute('aria-invalid')).toBe('true'));
    expect(document.getElementById(slug.getAttribute('aria-describedby') as string)?.textContent).toBe('Invalid string: must match pattern');
    expect(screen.getByRole('alert').textContent).toBe('secret: Too long');
    expect((slug as HTMLInputElement).value).toBe('Bad Slug');
    expect((screen.getByLabelText(t.labels[0] as string) as HTMLInputElement).value).toBe('Hello');
  });

  it('shows the no-permission state and keeps the values', async () => {
    stubApi({ [CREATE]: [403, { error: { code: 'forbidden', message: 'operation notes.create-note needs notes.create' } }] });
    renderApp('/notes/new', { language: lang });
    fill(t.labels, ['Hello', 'hello', '']);
    fireEvent.click(screen.getByRole('button', { name: t.submit }));
    const status = await screen.findByRole('status');
    expect([status.getAttribute('data-state'), status.textContent?.includes(t.denied)]).toEqual(['no-permission', true]);
    expect((screen.getByLabelText(t.labels[0] as string) as HTMLInputElement).value).toBe('Hello');
  });

  it('shows the error state after no answer; its retry sends the kept values again', async () => {
    let calls = 0;
    const sent = stubApi({
      [CREATE]: () => {
        calls += 1;
        if (calls === 1) throw new TypeError('Failed to fetch');
        return [200, note(8)];
      },
    });
    const { router } = renderApp('/notes/new', { language: lang });
    fill(t.labels, ['Kept', 'kept', '']);
    fireEvent.click(screen.getByRole('button', { name: t.submit }));
    const status = await screen.findByRole('status');
    expect([status.getAttribute('data-state'), status.textContent?.includes(t.error)]).toEqual(['error', true]);
    expect((screen.getByLabelText(t.labels[0] as string) as HTMLInputElement).value).toBe('Kept');
    fireEvent.click(within(status).getByRole('button', { name: t.retry }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/notes/00000000-0000-4000-8000-000000000008'));
    // The blank optional text field is left out, not sent as ''.
    expect(sent.map((s) => s.body)).toEqual([
      { title: 'Kept', slug: 'kept' },
      { title: 'Kept', slug: 'kept' },
    ]);
  });
});

describe('form page, other cases', () => {
  it('sends nothing more while a submit is pending', async () => {
    const sent = stubApi({ [CREATE]: () => new Promise<[number, unknown?]>(() => {}) });
    renderApp('/notes/new');
    fill(texts.en.labels, ['A', 'a', '']);
    const button = screen.getByRole('button', { name: texts.en.submit });
    fireEvent.click(button);
    fireEvent.click(button);
    fireEvent.submit(document.querySelector('form') as HTMLFormElement);
    await waitFor(() => expect((button as HTMLButtonElement).disabled).toBe(true));
    await new Promise((r) => setTimeout(r, 20));
    expect(sent).toHaveLength(1);
    expect(screen.queryByRole('status')).toBeNull();
    expect((button as HTMLButtonElement).disabled).toBe(true);
  });

  it('can be submitted again after a failed submit', async () => {
    let calls = 0;
    const sent = stubApi({ [CREATE]: () => (++calls === 1 ? [409, { error: { code: 'conflict', message: 'taken' } }] : [200, note(9)]) });
    const { router } = renderApp('/notes/new');
    fill(texts.en.labels, ['A', 'a', '']);
    fireEvent.click(screen.getByRole('button', { name: texts.en.submit }));
    await screen.findByRole('alert');
    fireEvent.click(screen.getByRole('button', { name: texts.en.submit }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/notes/${note(9).id}`));
    expect(sent).toHaveLength(2);
  });

  it('puts every validation issue of a field under that field', async () => {
    stubApi({ [CREATE]: [400, { error: { code: 'validation', message: 'Invalid input', issues: [{ path: 'slug', message: 'Too short.' }, { path: 'slug', message: 'Bad pattern.' }] } }] });
    renderApp('/notes/new');
    fireEvent.click(screen.getByRole('button', { name: texts.en.submit }));
    const slug = screen.getByLabelText('Slug');
    await waitFor(() => expect(slug.getAttribute('aria-invalid')).toBe('true'));
    expect(document.getElementById(slug.getAttribute('aria-describedby') as string)?.textContent).toBe('Too short. Bad pattern.');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('survives an error body that is not the standard one (a proxy page)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<html>Bad gateway</html>', { status: 502, headers: { 'content-type': 'text/html' } })));
    renderApp('/notes/new');
    fireEvent.click(screen.getByRole('button', { name: texts.en.submit }));
    const status = await screen.findByRole('status');
    expect(status.getAttribute('data-state')).toBe('error');
    cleanup();
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ message: 'odd' }), { status: 400, headers: { 'content-type': 'application/json' } })));
    renderApp('/notes/new');
    fireEvent.click(screen.getByRole('button', { name: texts.en.submit }));
    expect((await screen.findByRole('alert')).textContent).toContain('Something went wrong');
  });

  it('sends fixed values with the listed fields', async () => {
    const sent = stubApi({ [CREATE]: [200, note(5)] });
    const quick = defineFormPage({
      id: 'notes.quick',
      path: '/notes/quick',
      title: { en: 'Quick note', ar: 'ملاحظة سريعة' },
      operation: '/api/notes/create-note',
      values: { slug: 'quick', body: 'from values' },
      fields: { title: { label: { en: 'Title', ar: 'العنوان' } } },
      submit: { en: 'Save', ar: 'حفظ' },
      then: '/notes',
      notApplicable: { loading: 'no data', empty: 'no records' },
    });
    const web = createWebApp({ pages: [quick] });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <PagesProvider client={createApiClient('http://localhost')} language="en">
          <RouterProvider router={createMemoryRouter([...web.routes, { path: '/notes', element: <p>list</p> }], { initialEntries: ['/notes/quick'] })} />
        </PagesProvider>
      </QueryClientProvider>,
    );
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Q' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByText('list');
    expect(sent[0]?.body).toEqual({ slug: 'quick', body: 'from values', title: 'Q' });
  });

  it('converts each control to its input type, and leaves blank fields out', () => {
    expect([toInput('number', '0'), toInput('number', '12.5'), toInput('number', '')]).toEqual([0, 12.5, undefined]);
    expect([toInput('yes-no', true), toInput('yes-no', false)]).toEqual([true, false]);
    expect([toInput('choice', 'b'), toInput('choice', ''), toInput('text', ''), toInput('long-text', 'x')]).toEqual(['b', undefined, undefined, 'x']);
  });

  it('does not navigate when the user left the form before the answer', async () => {
    let answer: (r: [number, unknown?]) => void = () => {};
    stubApi({ [CREATE]: () => new Promise<[number, unknown?]>((r) => (answer = r)), 'GET /api/notes/list-notes': [200, { items: [] }] });
    const { router } = renderApp('/notes/new');
    fill(texts.en.labels, ['A', 'a', '']);
    fireEvent.click(screen.getByRole('button', { name: texts.en.submit }));
    await router.navigate('/notes');
    // The user is on the list page (the form is gone) when the answer arrives.
    await waitFor(() => expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Notes'));
    expect(document.querySelector('form')).toBeNull();
    answer([200, note(4)]);
    await new Promise((r) => setTimeout(r, 30));
    expect(router.state.location.pathname).toBe('/notes');
  });

  it('shows a conflict at form level, without a retry', async () => {
    stubApi({ [CREATE]: [409, { error: { code: 'conflict', message: 'The record conflicts with an existing one' } }] });
    renderApp('/notes/new');
    fill(texts.en.labels, ['A', 'taken', '']);
    fireEvent.click(screen.getByRole('button', { name: texts.en.submit }));
    expect((await screen.findByRole('alert')).textContent).toBe('The record conflicts with an existing one');
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('records loading and empty as not applicable (FR-008)', () => {
    expect(Object.keys(newNote.notApplicable).sort()).toEqual(['empty', 'loading']);
    expect(newNote.notApplicable.loading.length).toBeGreaterThan(10);
  });
});
