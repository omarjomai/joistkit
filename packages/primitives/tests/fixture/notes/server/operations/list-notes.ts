import { desc } from 'drizzle-orm';
import { z } from 'zod';
import { defineOperation } from '../../../../../src/operation.js';
import { readNotes } from '../policies.ts';
import { note, noteOutput } from '../schema.ts';

/** Paged list: `limit` has a documented maximum of 100; above it the request is rejected. */
export const listNotes = defineOperation({
  name: 'list-notes',
  kind: 'query',
  input: z.object({ limit: z.number().int().min(1).max(100).default(20), offset: z.number().int().min(0).default(0) }),
  output: z.object({ items: z.array(noteOutput) }),
  policy: readNotes,
  handler: async ({ input, tenant }) => ({
    items: await tenant(note).list({ orderBy: desc(note.table.title), limit: input.limit, offset: input.offset }),
  }),
});
