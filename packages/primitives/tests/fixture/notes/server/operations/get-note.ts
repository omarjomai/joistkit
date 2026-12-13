import { z } from 'zod';
import { NotFound } from '../../../../../src/errors.js';
import { defineOperation } from '../../../../../src/operation.js';
import { readNotes } from '../policies.ts';
import { note, noteOutput } from '../schema.ts';

export const getNote = defineOperation({
  name: 'get-note',
  kind: 'query',
  input: z.object({ id: z.uuid() }),
  output: noteOutput,
  policy: readNotes,
  handler: async ({ input, tenant }) => {
    const found = await tenant(note).get(input.id);
    if (!found) throw new NotFound(`note ${input.id} not found`);
    return found;
  },
});
