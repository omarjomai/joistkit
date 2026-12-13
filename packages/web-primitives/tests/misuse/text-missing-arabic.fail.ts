// Case g: a text without its Arabic version.
import { defineListPage } from '@joistkit/web-primitives';
import { label, listBase } from './shared.ts';

export const page = defineListPage({
  ...listBase,
  // expect-error TS2741: Property 'ar' is missing
  title: { en: 'Notes' },
  columns: [{ field: 'title', label }],
});
