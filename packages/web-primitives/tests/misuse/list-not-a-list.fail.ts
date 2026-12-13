// Case b: a list page bound to an operation that is not a list query (get-note returns one record).
import { defineListPage } from '@joistkit/web-primitives';
import { label, listBase } from './shared.ts';

export const page = defineListPage({
  ...listBase,
  // expect-error TS2322: Type '"/api/notes/get-note"' is not assignable to type '"/api/notes/list-notes"'
  operation: '/api/notes/get-note',
  columns: [{ field: 'title', label }],
});
