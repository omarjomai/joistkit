import { z } from 'zod';
import { defineOperation } from '../../../../../src/operation.js';
import { createNotes } from '../policies.ts';
import { note } from '../schema.ts';

/** Inserts the notes one by one, so a duplicate slug fails after the first write (rollback test). */
export const importNotes = defineOperation({
  name: 'import-notes',
  kind: 'command',
  input: z.object({ notes: z.array(z.object({ title: z.string().min(1), slug: z.string() })).min(1).max(100) }),
  output: z.object({ imported: z.number() }),
  policy: createNotes,
  audit: true,
  handler: async ({ input, tenant }) => {
    for (const n of input.notes) await tenant(note).insert(n);
    return { imported: input.notes.length };
  },
});
