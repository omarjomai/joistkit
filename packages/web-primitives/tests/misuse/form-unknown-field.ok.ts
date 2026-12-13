// Case c, correct.
import { defineFormPage } from '@joistkit/web-primitives';
import { formBase, label } from './shared.ts';

export const page = defineFormPage({ ...formBase, operation: '/api/notes/create-note', fields: { title: { label }, slug: { label }, body: { label } } });
