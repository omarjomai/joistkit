// Case f, correct.
import { defineDetailPage } from '@joistkit/web-primitives';
import { detailBase, label } from './shared.ts';

export const page = defineDetailPage({ ...detailBase, actions: [{ label, operation: '/api/notes/archive-note', input: (note) => ({ id: note.id }) }] });
