// The type helpers against the "notes" fixture client of spec 004, which registers its paths.
import { describe, expectTypeOf, it } from 'vitest';
import type { CommandInput, CommandOutput, CommandPath, ListPath, ListRowsField, RecordOf, RecordPath, RequiredKeys, RowOf } from '../../src/operations.js';
import '../../../primitives/tests/fixture/web/generated/api.ts';

describe('operation types read from the registered client (research R3)', () => {
  it('classifies the fixture operations', () => {
    expectTypeOf<ListPath>().toEqualTypeOf<'/api/notes/list-notes'>();
    expectTypeOf<CommandPath>().toEqualTypeOf<'/api/notes/archive-note' | '/api/notes/create-note' | '/api/notes/import-notes'>();
    expectTypeOf<RecordPath>().toEqualTypeOf<'/api/notes/get-note'>();
  });

  it('gives rows, inputs and outputs', () => {
    expectTypeOf<ListRowsField<'/api/notes/list-notes'>>().toEqualTypeOf<'items'>();
    expectTypeOf<keyof RowOf<'/api/notes/list-notes', 'items'>>().toEqualTypeOf<'archived' | 'body' | 'id' | 'organizationId' | 'slug' | 'title'>();
    expectTypeOf<RequiredKeys<CommandInput<'/api/notes/create-note'>>>().toEqualTypeOf<'slug' | 'title'>();
    expectTypeOf<keyof CommandInput<'/api/notes/create-note'>>().toEqualTypeOf<'body' | 'secret' | 'slug' | 'title'>();
    expectTypeOf<CommandOutput<'/api/notes/create-note'>['id']>().toEqualTypeOf<string>();
    expectTypeOf<RecordOf<'/api/notes/get-note'>['title']>().toEqualTypeOf<string>();
  });
});
