// Case e: a form that leaves out a required input field (`slug`) without supplying its value. A
// value that may be undefined does not count as supplied.
import { defineFormPage } from '@joistkit/web-primitives';
import { formBase, label } from './shared.ts';

export const page = defineFormPage({
  ...formBase,
  operation: '/api/notes/create-note',
  // expect-error TS2322: Property 'slug' is missing
  fields: { title: { label } },
});

export const undefinedValue = defineFormPage({
  ...formBase,
  operation: '/api/notes/create-note',
  values: { slug: undefined },
  // expect-error TS2322: Property 'slug' is missing
  fields: { title: { label } },
});

const maybe: { slug?: string } = {};
export const optionalValue = defineFormPage({
  ...formBase,
  operation: '/api/notes/create-note',
  values: maybe,
  // expect-error TS2322: Property 'slug' is missing
  fields: { title: { label } },
});
