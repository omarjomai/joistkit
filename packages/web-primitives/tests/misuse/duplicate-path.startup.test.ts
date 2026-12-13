// Case j (start-up): paths the type checker cannot see (not literals) are checked when the web app
// is created, naming both pages.
import { createWebApp, defineListPage } from '@joistkit/web-primitives';
import { describe, expect, it } from 'vitest';
import { notesList } from '../fixture/notes/web/pages/notes-list.tsx';
import { label, listBase } from './shared.ts';

describe('misuse case j: two pages with the same path', () => {
  it('fails with "duplicate page path <path>", naming both pages', () => {
    const path: string = ['/no', 'tes'].join('');
    const archived = defineListPage({ ...listBase, id: 'notes.archived', path, columns: [{ field: 'title', label }] });
    expect(() => createWebApp({ pages: [notesList, archived] })).toThrow('duplicate page path /notes: page notes.list and page notes.archived');
  });
});
