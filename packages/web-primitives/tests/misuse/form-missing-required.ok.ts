// Case e, correct: the required `slug` is either shown or given as a fixed value.
import { defineFormPage } from '@joistkit/web-primitives';
import { formBase, label } from './shared.ts';

export const shown = defineFormPage({ ...formBase, operation: '/api/notes/create-note', fields: { title: { label }, slug: { label } } });
export const fixed = defineFormPage({ ...formBase, operation: '/api/notes/create-note', values: { slug: 'fixed' }, fields: { title: { label } } });
