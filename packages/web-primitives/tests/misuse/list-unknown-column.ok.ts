// Case a, correct.
import { defineListPage } from '@joistkit/web-primitives';
import { label, listBase } from './shared.ts';

export const page = defineListPage({ ...listBase, columns: [{ field: 'title', label }] });
