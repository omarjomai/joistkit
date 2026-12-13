// Spec 006 T018 (contracts/package-changes.md items 7 and 9): page texts for refusals and fixed
// values in both languages, and the password control of form pages.
import { createWebApp, defineDetailPage, defineFormPage, defineListPage, type Language } from '@joistkit/web-primitives';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { note, stubApi } from '../fixture/render.tsx';
import { pageRenderer, text } from '../fixture/render-pages.tsx';

const slugValues = { 'note-1': { en: 'First', ar: 'الأولى' } } as const;
const list = defineListPage({
  id: 'texts.list',
  path: '/notes',
  title: text.notes,
  operation: '/api/notes/list-notes',
  rows: 'items',
  columns: [
    { field: 'title', label: text.title },
    { field: 'slug', label: text.slug, values: slugValues },
  ],
  empty: text.noNotes,
});
const detail = defineDetailPage({
  id: 'texts.detail',
  path: '/notes/:id',
  title: text.note,
  operation: '/api/notes/get-note',
  fields: [
    { field: 'title', label: text.title },
    { field: 'slug', label: text.slug, values: slugValues },
  ],
  notFound: text.notFound,
  actions: [
    {
      label: text.archive,
      operation: '/api/notes/archive-note',
      input: (n) => ({ id: n.id }),
      refusals: { conflict: { en: 'This note is already archived.', ar: 'هذه الملاحظة مؤرشفة بالفعل.' } },
    },
  ],
});
const form = defineFormPage({
  id: 'texts.new',
  path: '/notes/new',
  title: text.newNote,
  operation: '/api/notes/create-note',
  fields: {
    title: { label: text.title },
    slug: { label: text.slug, control: 'password', newPassword: true },
  },
  submit: text.create,
  then: '/notes',
  refusals: {
    conflict: { en: 'This slug is taken.', ar: 'هذا المعرّف مستخدم.' },
    unauthenticated: { en: 'The email or password is wrong.', ar: 'البريد أو كلمة المرور غير صحيحة.' },
  },
  notApplicable: { loading: 'a form', empty: 'a form' },
});
const web = createWebApp({ pages: [list, form, detail] });
const renderPage = pageRenderer(web);
const renderAt = (path: string, language: Language) => renderPage(path, { language });

describe.each(['en', 'ar'] as const)('page texts in %s (item 9)', (lang) => {
  const ar = lang === 'ar';

  it('a form shows its own refusal text instead of the server message, per code', async () => {
    stubApi({ 'POST /api/notes/create-note': [409, { error: { code: 'conflict', message: 'The record conflicts with an existing one' } }] });
    renderAt('/notes/new', lang);
    fireEvent.change(screen.getByLabelText(ar ? 'العنوان' : 'Title'), { target: { value: 'A' } });
    fireEvent.click(screen.getByRole('button', { name: ar ? 'إنشاء' : 'Create' }));
    expect((await screen.findByRole('alert')).textContent).toBe(ar ? 'هذا المعرّف مستخدم.' : 'This slug is taken.');
    cleanup();
    stubApi({ 'POST /api/notes/create-note': [401, { error: { code: 'unauthenticated', message: 'The sign-in was not accepted.' } }] });
    renderAt('/notes/new', lang);
    fireEvent.click(screen.getByRole('button', { name: ar ? 'إنشاء' : 'Create' }));
    expect((await screen.findByRole('alert')).textContent).toBe(ar ? 'البريد أو كلمة المرور غير صحيحة.' : 'The email or password is wrong.');
  });

  it('a code without a page text still shows the server message', async () => {
    stubApi({ 'POST /api/notes/create-note': [404, { error: { code: 'not_found', message: 'gone' } }] });
    renderAt('/notes/new', lang);
    fireEvent.click(screen.getByRole('button', { name: ar ? 'إنشاء' : 'Create' }));
    expect((await screen.findByRole('alert')).textContent).toBe('gone');
  });

  it('a detail action shows its own refusal text', async () => {
    stubApi({ 'GET /api/notes/get-note': [200, note(1)], 'POST /api/notes/archive-note': [409, { error: { code: 'conflict', message: 'already' } }] });
    renderAt(`/notes/${note(1).id}`, lang);
    fireEvent.click(await screen.findByRole('button', { name: ar ? 'أرشفة' : 'Archive' }));
    expect(await screen.findByText(ar ? 'هذه الملاحظة مؤرشفة بالفعل.' : 'This note is already archived.')).toBeTruthy();
  });

  it('list columns and detail fields show the text of a known value, and the raw value otherwise', async () => {
    stubApi({ 'GET /api/notes/list-notes': [200, { items: [note(1), note(2)], total: 2 }], 'GET /api/notes/get-note': [200, note(1)] });
    renderAt('/notes', lang);
    await screen.findByText('Note 2');
    const cells = screen.getAllByRole('cell').map((c) => c.textContent);
    expect(cells).toEqual(['Note 1', ar ? 'الأولى' : 'First', 'Note 2', 'note-2']);
    cleanup();
    renderAt(`/notes/${note(1).id}`, lang);
    await screen.findAllByRole('definition');
    expect(screen.getAllByRole('definition').map((d) => d.textContent)).toEqual(['Note 1', ar ? 'الأولى' : 'First']);
  });
});

describe('the password control of form pages (item 7)', () => {
  it('is masked, and its value is cleared after a submit', async () => {
    stubApi({ 'POST /api/notes/create-note': [409, { error: { code: 'conflict', message: 'taken' } }] });
    renderAt('/notes/new', 'en');
    const slug = screen.getByLabelText('Slug') as HTMLInputElement;
    expect([slug.type, slug.getAttribute('autocomplete')]).toEqual(['password', 'new-password']);
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'A' } });
    fireEvent.change(slug, { target: { value: 'secret-1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
    await screen.findByRole('alert');
    await waitFor(() => expect((screen.getByLabelText('Slug') as HTMLInputElement).value).toBe(''));
    expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe('A');
  });
});
