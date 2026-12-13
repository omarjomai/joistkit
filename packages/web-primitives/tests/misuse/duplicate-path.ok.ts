// Case j, correct.
import { createWebApp, defineListPage } from '@joistkit/web-primitives';
import { notesList } from '../fixture/notes/web/pages/notes-list.tsx';
import { label, listBase } from './shared.ts';

const archived = defineListPage({ ...listBase, id: 'notes.archived', path: '/notes/archived', columns: [{ field: 'title', label }] });

export const web = createWebApp({ pages: [notesList, archived] });
