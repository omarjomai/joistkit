// defineEntity (spec FR-005, FR-006, research R4): one definition gives the Drizzle table and the
// Zod schemas. Every entity gets a random uuid `id`; a tenant entity also gets a non-null, indexed
// `organization_id`, which only `ctx.tenant(entity)` fills and filters (see context.ts).
//
// The return type is spelled out (Entity, EntityTable) rather than inferred: inferred, the emitted
// declarations leak Drizzle's internal type parameters and break apps that use the built package.
import type { BuildColumns, ColumnBuilderBase } from 'drizzle-orm';
import { index, pgTable, text, unique, uuid, type PgColumn, type PgColumnBuilderBase, type PgTableWithColumns } from 'drizzle-orm/pg-core';
import { createInsertSchema, createSelectSchema, createUpdateSchema, type BuildSchema } from 'drizzle-zod';
import type { z } from 'zod';

const idColumn = () => ({ id: uuid('id').primaryKey().defaultRandom() });
const tenantColumn = () => ({ organizationId: text('organization_id').notNull() });

type IdColumns = ReturnType<typeof idColumn>;
type TenantColumns = ReturnType<typeof tenantColumn>;
/** The entity's column builders: `id`, `organizationId` for tenant entities, then its own. */
export type EntityColumns<C extends Record<string, ColumnBuilderBase>, T extends boolean> = IdColumns & (T extends true ? TenantColumns : Record<never, never>) & C;
/** The Drizzle table of an entity. */
export type EntityTable<C extends Record<string, ColumnBuilderBase>, T extends boolean> = PgTableWithColumns<{
  name: string;
  schema: undefined;
  columns: BuildColumns<string, EntityColumns<C, T>, 'pg'>;
  dialect: 'pg';
}>;
type Columns<C extends Record<string, ColumnBuilderBase>, T extends boolean> = EntityTable<C, T>['_']['columns'];
type OmitShape<Z, K extends PropertyKey> = Z extends z.ZodObject<infer Shape, infer Config> ? z.ZodObject<Omit<Shape, K>, Config> : never;
/** Columns the entity sets itself, so they never come from input. */
type Managed = 'id' | 'organizationId';

export interface Entity<M extends string, N extends string, C extends Record<string, PgColumnBuilderBase>, T extends boolean, S extends string> {
  readonly type: 'entity';
  readonly module: M;
  readonly name: N;
  /** `<module>_<name>` in snake case. */
  readonly tableName: string;
  readonly tenant: T;
  readonly sensitive: readonly string[];
  readonly table: EntityTable<C, T>;
  readonly schemas: {
    /** Create input: without `id` and `organizationId`. */
    readonly insert: OmitShape<BuildSchema<'insert', Columns<C, T>, undefined, undefined>, Managed>;
    /** Update input: every field optional, without `id` and `organizationId`. */
    readonly update: OmitShape<BuildSchema<'update', Columns<C, T>, undefined, undefined>, Managed>;
    /** Output: every column except the sensitive ones. */
    readonly select: OmitShape<BuildSchema<'select', Columns<C, T>, undefined, undefined>, S>;
  };
}

export interface EntityOptions<M extends string, N extends string, C extends Record<string, PgColumnBuilderBase>, T extends boolean, S extends keyof C & string> {
  /** The owning module's id; the table is named `<module>_<name>` in snake case. */
  module: M;
  name: N;
  columns: C;
  tenant?: T;
  /** Fields that never appear in the `select` schema and are redacted in audit entries. */
  sensitive?: readonly S[];
  /**
   * Unique constraints over several columns (spec 006), each named
   * `<table>_<column>_<column>_unique`. Use field names; `organizationId` is the tenant column.
   */
  unique?: readonly (readonly (keyof C | 'id' | 'organizationId')[])[];
}

const snake = (s: string): string => s.replace(/-/g, '_');

export function defineEntity<
  const M extends string,
  const N extends string,
  C extends Record<string, PgColumnBuilderBase>,
  const T extends boolean = false,
  const S extends keyof C & string = never,
>(options: EntityOptions<M, N, C, T, S>): Entity<M, N, C, T, S> {
  if (!/^[a-z][a-z0-9-]*$/.test(options.module) || !/^[a-z][a-z0-9-]*$/.test(options.name)) {
    throw new Error(`defineEntity: module and name must be lower-case kebab-case (got "${options.module}", "${options.name}")`);
  }
  for (const reserved of ['id', 'organizationId']) {
    if (reserved in options.columns) throw new Error(`defineEntity ${options.module}.${options.name}: "${reserved}" is added by the entity; remove it from columns`);
  }
  const tenant = (options.tenant ?? false) as T;
  const tableName = `${snake(options.module)}_${snake(options.name)}`;
  const columns: Record<string, PgColumnBuilderBase> = { ...idColumn(), ...(tenant ? tenantColumn() : {}), ...options.columns };
  const uniques = (options.unique ?? []).map((fields) => fields.map(String));
  for (const fields of uniques) {
    if (fields.length === 0) throw new Error(`defineEntity ${options.module}.${options.name}: a unique list needs at least one column`);
    const unknown = fields.find((f) => !(f in columns));
    if (unknown !== undefined) throw new Error(`defineEntity ${options.module}.${options.name}: unique [${fields.join(', ')}]: "${unknown}" is not a column of this entity`);
  }
  const table = pgTable(tableName, columns, (t) => {
    const cols = t as unknown as Record<string, PgColumn>;
    return [
      ...(t.organizationId ? [index(`${tableName}_organization_id_idx`).on(t.organizationId)] : []),
      ...uniques.map((fields) => {
        const [first, ...rest] = fields.map((f) => cols[f] as PgColumn);
        return unique(`${tableName}_${fields.map((f) => (cols[f] as PgColumn).name).join('_')}_unique`).on(first as PgColumn, ...rest);
      }),
    ];
  });
  const sensitive: readonly string[] = [...(options.sensitive ?? [])];
  // Zod's omit() refuses keys the object does not have, so the masks only name existing columns.
  const managed = tenant ? { id: true, organizationId: true } : { id: true };
  const hidden = Object.fromEntries(sensitive.map((k) => [k, true]));
  const schemas = {
    insert: createInsertSchema(table).omit(managed as never),
    update: createUpdateSchema(table).omit(managed as never),
    select: createSelectSchema(table).omit(hidden as never),
  };
  return Object.freeze({ type: 'entity', module: options.module, name: options.name, tableName, tenant, sensitive, table, schemas }) as unknown as Entity<M, N, C, T, S>;
}
