// Case b, correct.
import { defineListPage } from '@joistkit/web-primitives';
import { label, listBase } from './shared.ts';

export const page = defineListPage({ ...listBase, operation: '/api/notes/list-notes', columns: [{ field: 'title', label }] });
