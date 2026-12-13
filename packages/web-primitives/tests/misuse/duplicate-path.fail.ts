// Case j (type level): two pages with the same literal path.
import { createWebApp, defineListPage } from '@joistkit/web-primitives';
import { notesList } from '../fixture/notes/web/pages/notes-list.tsx';
import { label, listBase } from './shared.ts';

const archived = defineListPage({ ...listBase, id: 'notes.archived', path: '/notes', columns: [{ field: 'title', label }] });

export const web = createWebApp({
  // expect-error TS2322: 'duplicate page path': "/notes"
  pages: [notesList, archived],
});
