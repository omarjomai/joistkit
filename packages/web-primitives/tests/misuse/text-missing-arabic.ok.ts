// Case g, correct.
import { defineListPage } from '@joistkit/web-primitives';
import { label, listBase } from './shared.ts';

export const page = defineListPage({ ...listBase, title: { en: 'Notes', ar: 'الملاحظات' }, columns: [{ field: 'title', label }] });
