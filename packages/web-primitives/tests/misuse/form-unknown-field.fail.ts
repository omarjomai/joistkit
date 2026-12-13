// Case c: a form field, or a fixed value, naming a field the command's input does not have, also
// when the fields are declared apart from the page; and a field spec with an unknown key (a
// misspelled `control` would otherwise fall back to a text box).
import { defineFormPage } from '@joistkit/web-primitives';
import { formBase, label } from './shared.ts';

export const page = defineFormPage({
  ...formBase,
  operation: '/api/notes/create-note',
  fields: {
    title: { label },
    slug: { label },
    // expect-error TS2322: is not assignable to type 'never'
    colour: { label },
  },
});

const fields = { title: { label }, slug: { label }, colour: { label } };
export const declared = defineFormPage({
  ...formBase,
  operation: '/api/notes/create-note',
  // expect-error TS2322: is not assignable to type 'never'
  fields,
});

export const misspelled = defineFormPage({
  ...formBase,
  operation: '/api/notes/create-note',
  fields: {
    title: { label },
    slug: { label },
    // expect-error TS2322: is not assignable to type 'never'
    body: { label, contorl: 'long-text' },
  },
});

export const withValues = defineFormPage({
  ...formBase,
  operation: '/api/notes/create-note',
  fields: { title: { label }, slug: { label } },
  // expect-error TS2322: is not assignable to type 'never'
  values: { body: '', colour: 'red' },
});
