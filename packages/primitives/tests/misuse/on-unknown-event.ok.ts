// Case f, correct: the handler names the event definition itself.
import { z } from 'zod';
import { defineEvent, on } from '../../src/event.js';

const archived = defineEvent({ name: 'archived', payload: z.object({ noteId: z.string() }) });
export const onArchived = on(archived, ({ payload }) => {
  void payload.noteId;
});
