import { getTableConfig } from 'drizzle-orm/pg-core';
import { integer, text } from 'drizzle-orm/pg-core';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { defineEntity } from '../../src/entity.js';

const note = defineEntity({
  module: 'notes',
  name: 'note',
  tenant: true,
  columns: { title: text('title').notNull(), body: text('body'), secret: text('secret'), views: integer('views').notNull().default(0) },
  sensitive: ['secret'],
});
const tag = defineEntity({ module: 'notes', name: 'tag-label', columns: { label: text('label').notNull() } });

describe('defineEntity', () => {
  it('builds a table named <module>_<name> with an id', () => {
    const cfg = getTableConfig(note.table);
    expect(cfg.name).toBe('notes_note');
    expect(getTableConfig(tag.table).name).toBe('notes_tag_label');
    const id = cfg.columns.find((c) => c.name === 'id');
    expect(id?.primary).toBe(true);
    expect(id?.getSQLType()).toBe('uuid');
  });

  it('tenant: true adds a non-null organization_id and an index', () => {
    const cfg = getTableConfig(note.table);
    const org = cfg.columns.find((c) => c.name === 'organization_id');
    expect(org?.notNull).toBe(true);
    expect(cfg.indexes.map((i) => i.config.name)).toEqual(['notes_note_organization_id_idx']);
    expect(getTableConfig(tag.table).columns.map((c) => c.name)).toEqual(['id', 'label']);
  });

  it('derives insert, update and select schemas', () => {
    expect(note.schemas.insert.safeParse({ title: 'A' }).success).toBe(true);
    expect(note.schemas.insert.safeParse({}).success).toBe(false);
    // id and organizationId never come from input: they are stripped.
    expect(note.schemas.insert.parse({ title: 'A', id: 'x', organizationId: 'evil' })).toEqual({ title: 'A' });
    expect(note.schemas.update.safeParse({}).success).toBe(true);
    expect(note.schemas.update.safeParse({ views: 'many' }).success).toBe(false);
    const row = { id: '6b1f8a3e-1d2c-4f5e-8a9b-0c1d2e3f4a5b', organizationId: 'o', title: 'A', body: null, secret: 's', views: 1 };
    expect(note.schemas.select.parse(row)).toEqual({ id: row.id, organizationId: 'o', title: 'A', body: null, views: 1 });
  });

  it('marks sensitive fields and types the schemas exactly', () => {
    expect(note.sensitive).toEqual(['secret']);
    expect(note.tenant).toBe(true);
    expectTypeOf<keyof ReturnType<typeof note.schemas.select.parse>>().toEqualTypeOf<'id' | 'organizationId' | 'title' | 'body' | 'views'>();
    expectTypeOf<keyof ReturnType<typeof note.schemas.insert.parse>>().toEqualTypeOf<'title' | 'body' | 'secret' | 'views'>();
  });

  it('rejects reserved columns and bad names', () => {
    expect(() => defineEntity({ module: 'notes', name: 'x', columns: { id: text('id') } })).toThrow(/"id" is added by the entity/);
    expect(() => defineEntity({ module: 'Notes', name: 'x', columns: {} })).toThrow(/kebab-case/);
  });
});
