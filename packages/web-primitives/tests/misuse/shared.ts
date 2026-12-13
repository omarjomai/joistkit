// Definitions shared by the page catalog's paired files, so each *.fail.ts and its *.ok.ts differ
// only in the misuse itself. The operations are those of spec 004's "notes" fixture client.
export const title = { en: 'Notes', ar: 'الملاحظات' } as const;
export const label = { en: 'Label', ar: 'تسمية' } as const;

/** A list page of the notes, without its columns. */
export const listBase = {
  id: 'notes.list',
  path: '/notes',
  title,
  operation: '/api/notes/list-notes',
  rows: 'items',
  empty: { en: 'No notes yet.', ar: 'لا توجد ملاحظات بعد.' },
} as const;

/** A form page for creating a note, without its fields. */
export const formBase = {
  id: 'notes.new',
  path: '/notes/new',
  title,
  submit: { en: 'Create', ar: 'إنشاء' },
  then: '/notes',
  notApplicable: { loading: 'A form loads no data.', empty: 'A form shows no records.' },
} as const;

/** A note detail page, without its actions. */
export const detailBase = {
  id: 'notes.detail',
  path: '/notes/:id',
  title,
  operation: '/api/notes/get-note',
  fields: [{ field: 'title', label }],
  notFound: { en: 'Not found.', ar: 'غير موجودة.' },
} as const;
