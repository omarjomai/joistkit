import { z } from 'zod';
import { defineOperation } from '../../../../../src/operation.js';
import { createNotes } from '../policies.ts';
import { note, noteOutput } from '../schema.ts';

export const createNote = defineOperation({
  name: 'create-note',
  kind: 'command',
  input: z.object({ title: z.string().min(1).max(200), slug: z.string().regex(/^[a-z0-9-]+$/), body: z.string().max(10_000).optional(), secret: z.string().optional() }),
  output: noteOutput,
  policy: createNotes,
  audit: true,
  handler: ({ input, tenant }) => tenant(note).insert(input),
});
