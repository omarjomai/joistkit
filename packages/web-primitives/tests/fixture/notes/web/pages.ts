// The fixture web app's page list (spec 004b FR-014): every page and slot fill.
import { createWebApp } from '@joistkit/web-primitives';
import { newNote } from './pages/new-note.tsx';
import { noteDetail } from './pages/note-detail.tsx';
import { notesList } from './pages/notes-list.tsx';
import { fills } from './slots.tsx';

export const pages = [notesList, newNote, noteDetail] as const;
export const notesWeb = createWebApp({ pages, slots: fills });
