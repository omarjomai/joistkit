import { z } from 'zod';
import { defineEvent, on } from '../../../../src/event.js';
import { activity } from './schema.ts';

export const noteArchived = defineEvent({ name: 'archived', payload: z.object({ noteId: z.string(), title: z.string() }) });

/** Records the archive; a note titled "handler-fails" makes the handler fail (rollback test). */
export const recordArchive = on(noteArchived, async ({ payload, tenant }) => {
  await tenant(activity).insert({ kind: 'archived', noteId: payload.noteId });
  if (payload.title === 'handler-fails') throw new Error('the archive handler failed');
});
