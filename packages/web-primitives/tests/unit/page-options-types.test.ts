// Spec 006 T019: type checks of the new page options (contracts/package-changes.md items 7–9). The
// root `pnpm typecheck` compiles this file, so each `@ts-expect-error` must meet a real error. They
// live here, not in tests/misuse, because that folder holds exactly 004b's catalog (a–j).
import { defineDetailPage, defineFormPage, defineListPage } from '@joistkit/web-primitives';
import { describe, expect, it } from 'vitest';

const label = { en: 'Label', ar: 'تسمية' };
const formBase = { id: 'types.form', path: '/types/new', title: label, submit: label, then: '/types', notApplicable: { loading: 'a form', empty: 'a form' } } as const;

export const passwordOnText = defineFormPage({
  ...formBase,
  operation: '/api/notes/create-note',
  fields: { title: { label }, slug: { label, control: 'password', newPassword: true } },
});

export const unknownRefusal = defineFormPage({
  ...formBase,
  operation: '/api/notes/create-note',
  fields: { title: { label }, slug: { label } },
  // @ts-expect-error a refusal text is only for unauthenticated, not_found or conflict
  refusals: { forbidden: label },
});

export const refusalWithoutArabic = defineFormPage({
  ...formBase,
  operation: '/api/notes/create-note',
  fields: { title: { label }, slug: { label } },
  // @ts-expect-error every text needs Arabic and English
  refusals: { conflict: { en: 'Taken' } },
});

export const thenNotAString = defineDetailPage({
  id: 'types.detail',
  path: '/types/:id',
  title: label,
  operation: '/api/notes/get-note',
  fields: [{ field: 'title', label }],
  notFound: label,
  // @ts-expect-error then must give a path
  actions: [{ label, operation: '/api/notes/archive-note', input: (n) => ({ id: n.id }), then: (out) => out.archived }],
});

export const valuesWithoutArabic = defineListPage({
  id: 'types.list',
  path: '/types',
  title: label,
  operation: '/api/notes/list-notes',
  rows: 'items',
  // @ts-expect-error a value text needs Arabic and English
  columns: [{ field: 'slug', label, values: { a: { en: 'A' } } }],
  empty: label,
});

describe('page option types (spec 006 T019)', () => {
  it('the well-typed definitions build', () => {
    expect([passwordOnText.kind, thenNotAString.kind, valuesWithoutArabic.kind]).toEqual(['form', 'detail', 'list']);
  });
});
