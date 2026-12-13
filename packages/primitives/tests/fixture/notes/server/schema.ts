// The "notes" fixture module (spec FR-021): a toolkit test only, never copied into apps.
import { boolean, text } from 'drizzle-orm/pg-core';
import { defineEntity } from '../../../../src/entity.js';

export const note = defineEntity({
  module: 'notes',
  name: 'note',
  tenant: true,
  columns: {
    title: text('title').notNull(),
    slug: text('slug').notNull().unique(),
    body: text('body').notNull().default(''),
    archived: boolean('archived').notNull().default(false),
    /** Never returned and redacted in audit entries. */
    secret: text('secret'),
  },
  sensitive: ['secret'],
});

/** Written by the event handler and the job, so the tests can see that they ran. */
export const activity = defineEntity({
  module: 'notes',
  name: 'activity',
  tenant: true,
  columns: { kind: text('kind').notNull(), noteId: text('note_id').notNull() },
});

export const noteOutput = note.schemas.select;
