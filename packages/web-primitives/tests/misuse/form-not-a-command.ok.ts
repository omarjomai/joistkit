// Case d, correct: a command (archive-note takes `{ id }`).
import { defineFormPage } from '@joistkit/web-primitives';
import { formBase, label } from './shared.ts';

export const page = defineFormPage({ ...formBase, operation: '/api/notes/archive-note', fields: { id: { label } } });
