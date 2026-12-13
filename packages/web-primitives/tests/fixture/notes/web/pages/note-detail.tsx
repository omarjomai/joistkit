// The "notes" fixture's detail page (spec 004b US4), with an archive action and a sidebar
// extension point (US5).
import { defineDetailPage } from '@joistkit/web-primitives';

export const noteDetail = defineDetailPage({
  id: 'notes.detail',
  path: '/notes/:id',
  title: { en: 'Note', ar: 'ملاحظة' },
  operation: '/api/notes/get-note',
  fields: [
    { field: 'title', label: { en: 'Title', ar: 'العنوان' } },
    { field: 'slug', label: { en: 'Slug', ar: 'المعرّف' } },
    { field: 'body', label: { en: 'Text', ar: 'النص' } },
    { field: 'archived', label: { en: 'Archived', ar: 'مؤرشفة' } },
  ],
  notFound: { en: 'This note does not exist.', ar: 'هذه الملاحظة غير موجودة.' },
  actions: [
    {
      label: { en: 'Archive', ar: 'أرشفة' },
      operation: '/api/notes/archive-note',
      input: (note) => ({ id: note.id }),
      confirm: { en: 'Archive this note?', ar: 'هل تريد أرشفة هذه الملاحظة؟' },
      tone: 'danger',
    },
  ],
  slots: ['sidebar'],
});
