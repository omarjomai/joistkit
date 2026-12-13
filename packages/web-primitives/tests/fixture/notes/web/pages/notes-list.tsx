// The "notes" fixture's list page (spec 004b US1; a toolkit test fixture only, Q1 = A).
import { defineListPage } from '@joistkit/web-primitives';

export const notesList = defineListPage({
  id: 'notes.list',
  path: '/notes',
  title: { en: 'Notes', ar: 'الملاحظات' },
  operation: '/api/notes/list-notes',
  rows: 'items',
  columns: [
    { field: 'title', label: { en: 'Title', ar: 'العنوان' } },
    { field: 'slug', label: { en: 'Slug', ar: 'المعرّف' } },
    { field: 'archived', label: { en: 'Archived', ar: 'مؤرشفة' } },
  ],
  empty: { en: 'No notes yet.', ar: 'لا توجد ملاحظات بعد.' },
  pageSize: 2,
  rowAction: '/notes/:id',
  actions: [{ label: { en: 'New note', ar: 'ملاحظة جديدة' }, to: '/notes/new' }],
});
