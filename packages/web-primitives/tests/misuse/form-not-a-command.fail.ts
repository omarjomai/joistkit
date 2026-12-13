// Case d: a form page bound to an operation that is not a command (list-notes only reads).
import { defineFormPage } from '@joistkit/web-primitives';
import { formBase, label } from './shared.ts';

export const page = defineFormPage({
  ...formBase,
  // expect-error TS2820: Type '"/api/notes/list-notes"' is not assignable to type 'CommandPath'
  operation: '/api/notes/list-notes',
  fields: { title: { label } },
});
