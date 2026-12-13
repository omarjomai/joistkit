// Case f: a detail action naming an operation the generated client does not have.
import { defineDetailPage } from '@joistkit/web-primitives';
import { detailBase, label } from './shared.ts';

export const page = defineDetailPage({
  ...detailBase,
  actions: [
    {
      label,
      // expect-error TS2820: Type '"/api/notes/delete-note"' is not assignable to type
      operation: '/api/notes/delete-note',
      input: (note) => ({ id: note.id }),
    },
  ],
});
