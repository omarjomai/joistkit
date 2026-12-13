// The "notes" fixture's form page (spec 004b US3, Q2 = A: fields listed explicitly).
import { defineFormPage } from '@joistkit/web-primitives';

export const newNote = defineFormPage({
  id: 'notes.new',
  path: '/notes/new',
  title: { en: 'New note', ar: 'ملاحظة جديدة' },
  operation: '/api/notes/create-note',
  fields: {
    title: { label: { en: 'Title', ar: 'العنوان' } },
    slug: { label: { en: 'Slug', ar: 'المعرّف' } },
    body: { label: { en: 'Text', ar: 'النص' }, control: 'long-text' },
  },
  submit: { en: 'Create note', ar: 'إنشاء الملاحظة' },
  then: (note) => `/notes/${note.id}`,
  notApplicable: {
    loading: 'The form loads no data before it is submitted.',
    empty: 'The form shows no records, so it cannot be empty.',
  },
});
