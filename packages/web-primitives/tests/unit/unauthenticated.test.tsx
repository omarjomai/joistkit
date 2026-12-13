// Spec 006 T016 (contracts/package-changes.md items 6 and 8): pages and a signed-out caller (401),
// and a detail action that goes to another page after success.
import { createWebApp, defineDetailPage, defineFormPage, defineListPage, type Language } from '@joistkit/web-primitives';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { note, stubApi } from '../fixture/render.tsx';
import { pageRenderer, text } from '../fixture/render-pages.tsx';

const list = defineListPage({
  id: 'auth-test.list',
  path: '/notes',
  title: text.notes,
  operation: '/api/notes/list-notes',
  rows: 'items',
  columns: [{ field: 'title', label: text.title }],
  empty: text.noNotes,
  rowAction: '/notes/:id',
});
const detail = defineDetailPage({
  id: 'auth-test.detail',
  path: '/notes/:id',
  title: text.note,
  operation: '/api/notes/get-note',
  fields: [{ field: 'title', label: text.title }],
  notFound: text.notFound,
  actions: [
    { label: text.archive, operation: '/api/notes/archive-note', input: (n) => ({ id: n.id }) },
    { label: { en: 'Archive and leave', ar: 'أرشفة ومغادرة' }, operation: '/api/notes/archive-note', input: (n) => ({ id: n.id }), then: (out) => `/notes?archived=${out.id}` },
  ],
});
const form = defineFormPage({
  id: 'auth-test.new',
  path: '/notes/new',
  title: text.newNote,
  operation: '/api/notes/create-note',
  fields: { title: { label: text.title }, slug: { label: text.slug } },
  submit: text.create,
  then: '/notes',
  notApplicable: { loading: 'a form', empty: 'a form' },
});
const web = createWebApp({ pages: [list, form, detail] });
const ID = note(1).id;

const renderPage = pageRenderer(web);
const renderAt = (path: string, onUnauthenticated?: (path: string) => void, language: Language = 'en') => renderPage(path, { language, onUnauthenticated });
const signedOut = [401, { error: { code: 'unauthenticated', message: 'Sign in first' } }] as [number, unknown];

describe('a signed-out caller (item 6)', () => {
  it('a list page load answered 401 calls onUnauthenticated with the path and renders nothing', async () => {
    stubApi({ 'GET /api/notes/list-notes': signedOut });
    const seen = vi.fn();
    renderAt('/notes?page=2', seen);
    await waitFor(() => expect(seen).toHaveBeenCalledWith('/notes?page=2'));
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByRole('heading')).toBeNull();
  });

  it('a detail page load and a detail action answered 401 call it too', async () => {
    stubApi({ 'GET /api/notes/get-note': signedOut });
    const seen = vi.fn();
    renderAt(`/notes/${ID}`, seen);
    await waitFor(() => expect(seen).toHaveBeenCalledWith(`/notes/${ID}`));
    cleanup();
    stubApi({ 'GET /api/notes/get-note': [200, note(1)], 'POST /api/notes/archive-note': signedOut });
    const seen2 = vi.fn();
    renderAt(`/notes/${ID}`, seen2);
    fireEvent.click(await screen.findByRole('button', { name: 'Archive' }));
    await waitFor(() => expect(seen2).toHaveBeenCalledWith(`/notes/${ID}`));
  });

  it('a form submit answered 401 shows the message at form level and does not call it', async () => {
    stubApi({ 'POST /api/notes/create-note': [401, { error: { code: 'unauthenticated', message: 'The sign-in was not accepted.' } }] });
    const seen = vi.fn();
    renderAt('/notes/new', seen);
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'A' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
    expect((await screen.findByRole('alert')).textContent).toBe('The sign-in was not accepted.');
    expect(seen).not.toHaveBeenCalled();
  });

  it('without the prop, a 401 load shows the error state; 403 stays no-permission', async () => {
    stubApi({ 'GET /api/notes/list-notes': signedOut });
    renderAt('/notes');
    await waitFor(() => expect(screen.getByRole('status').getAttribute('data-state')).toBe('error'));
    cleanup();
    stubApi({ 'GET /api/notes/list-notes': [403, { error: { code: 'forbidden', message: 'no' } }] });
    const seen = vi.fn();
    renderAt('/notes', seen);
    await waitFor(() => expect(screen.getByRole('status').getAttribute('data-state')).toBe('no-permission'));
    expect(seen).not.toHaveBeenCalled();
  });
});

describe('then on a detail action (item 8)', () => {
  it('goes to the path made from the output after success, without reloading the record', async () => {
    const sent = stubApi({ 'GET /api/notes/get-note': [200, note(1)], 'POST /api/notes/archive-note': [200, note(1, { archived: true })], 'GET /api/notes/list-notes': [200, { items: [], total: 0 }] });
    const router = renderAt(`/notes/${ID}`);
    fireEvent.click(await screen.findByRole('button', { name: 'Archive and leave' }));
    await waitFor(() => expect(router.state.location.pathname + router.state.location.search).toBe(`/notes?archived=${ID}`));
    expect(sent.filter((s) => s.path === '/api/notes/get-note')).toHaveLength(1);
  });

  it('without then, reloads the record as before', async () => {
    const sent = stubApi({ 'GET /api/notes/get-note': [200, note(1)], 'POST /api/notes/archive-note': [200, note(1, { archived: true })] });
    const router = renderAt(`/notes/${ID}`);
    fireEvent.click(await screen.findByRole('button', { name: 'Archive' }));
    await waitFor(() => expect(sent.filter((s) => s.path === '/api/notes/get-note')).toHaveLength(2));
    expect(router.state.location.pathname).toBe(`/notes/${ID}`);
  });
});
