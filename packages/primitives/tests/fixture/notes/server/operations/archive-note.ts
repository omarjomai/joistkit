import { z } from 'zod';
import { NotFound } from '../../../../../src/errors.js';
import { defineOperation } from '../../../../../src/operation.js';
import { noteArchived } from '../events.ts';
import { reindex } from '../jobs/reindex.ts';
import { archiveNotes } from '../policies.ts';
import { note, noteOutput } from '../schema.ts';

export const archiveNote = defineOperation({
  name: 'archive-note',
  kind: 'command',
  input: z.object({ id: z.uuid() }),
  output: noteOutput,
  policy: archiveNotes,
  audit: true,
  handler: async ({ input, tenant, emit, enqueue }) => {
    const archived = await tenant(note).update(input.id, { archived: true });
    if (!archived) throw new NotFound(`note ${input.id} not found`);
    await emit(noteArchived, { noteId: archived.id, title: archived.title });
    await enqueue(reindex, { noteId: archived.id });
    return archived;
  },
});
