// Spec 004b US6 (FR-014): createWebApp's routes and start-time checks.
import { createWebApp, defineFormPage, defineListPage } from '@joistkit/web-primitives';
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { pages } from '../fixture/notes/web/pages.ts';
import { notesList } from '../fixture/notes/web/pages/notes-list.tsx';
import { fills } from '../fixture/notes/web/slots.tsx';
import { note, renderApp, stubApi } from '../fixture/render.tsx';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('createWebApp', () => {
  it('gives one route per page, at its path', () => {
    const web = createWebApp({ pages, slots: fills });
    expect(web.routes.map((r) => r.path)).toEqual(['/notes', '/notes/new', '/notes/:id']);
  });

  it('serves each fixture page through its route', async () => {
    stubApi({ 'GET /api/notes/list-notes': [200, { items: [note(1)] }], 'GET /api/notes/get-note': [200, note(1)] });
    const app = renderApp('/notes');
    await screen.findByRole('table');
    await app.router.navigate('/notes/new');
    expect(await screen.findByRole('button', { name: 'Create note' })).toBeTruthy();
    await app.router.navigate(`/notes/${note(1).id}`);
    expect((await screen.findByRole('complementary')).textContent).toBe('/note-1');
  });

  it('refuses a duplicate path that is not a literal, naming both pages', () => {
    const path: string = '/notes';
    const form = defineFormPage({
      id: 'notes.quick',
      path,
      title: { en: 'Quick', ar: 'سريع' },
      operation: '/api/notes/create-note',
      fields: { title: { label: { en: 'T', ar: 'ع' } }, slug: { label: { en: 'S', ar: 'م' } } },
      submit: { en: 'Go', ar: 'تم' },
      then: '/notes',
      notApplicable: { loading: 'no data', empty: 'no records' },
    });
    expect(() => createWebApp({ pages: [notesList, form] })).toThrow('duplicate page path /notes: page notes.list and page notes.quick');
  });

  it('refuses two pages with the same id (their extension points would collide)', () => {
    const copy = { ...notesList, path: '/notes/copy' };
    expect(() => createWebApp({ pages: [notesList, copy] })).toThrow('duplicate page id notes.list: two listed pages use it (paths /notes and /notes/copy)');
  });

  it('refuses a fill whose page is not listed even when another listed page reuses its id', () => {
    const other = defineListPage({
      id: 'notes.detail',
      path: '/other',
      title: { en: 'Other', ar: 'أخرى' },
      operation: '/api/notes/list-notes',
      rows: 'items',
      columns: [{ field: 'title', label: { en: 'T', ar: 'ع' } }],
      empty: { en: 'None', ar: 'لا شيء' },
      slots: ['sidebar'],
    });
    expect(() => createWebApp({ pages: [notesList, other], slots: fills })).toThrow('slot notes.detail.sidebar: page notes.detail is not listed in the web app');
  });

  it('refuses a fill whose page is not listed', () => {
    expect(() => createWebApp({ pages: [notesList], slots: fills })).toThrow('slot notes.detail.sidebar: page notes.detail is not listed in the web app');
  });

  it('refuses a page id that is not <module>.<page>', () => {
    expect(() =>
      defineFormPage({
        id: 'Notes.Quick' as 'notes.quick',
        path: '/q',
        title: { en: 'Q', ar: 'س' },
        operation: '/api/notes/archive-note',
        fields: { id: { label: { en: 'Id', ar: 'م' } } },
        submit: { en: 'Go', ar: 'تم' },
        then: '/',
        notApplicable: { loading: 'x', empty: 'y' },
      }),
    ).toThrow(/<module>\.<page>/);
  });
});
