import { z } from 'zod';
import { defineModule } from '../../../../src/module.js';
import { noteArchived, recordArchive } from './events.ts';
import { alwaysFails, reindex } from './jobs/reindex.ts';
import { archiveNote } from './operations/archive-note.ts';
import { createNote } from './operations/create-note.ts';
import { getNote } from './operations/get-note.ts';
import { importNotes } from './operations/import-notes.ts';
import { listNotes } from './operations/list-notes.ts';
import { archiveNotes, createNotes, readNotes } from './policies.ts';
import { activity, note } from './schema.ts';

export const notes = defineModule({
  id: 'notes',
  config: z.object({ maxPageSize: z.number().int().positive().default(100) }),
  policies: [createNotes, readNotes, archiveNotes],
  entities: [note, activity],
  operations: [createNote, listNotes, archiveNote, importNotes, getNote],
  events: [noteArchived],
  handlers: [recordArchive],
  jobs: [reindex, alwaysFails],
});
