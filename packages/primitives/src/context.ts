// The context every handler gets (contracts/primitives-api.md "Handler context"): the current
// transaction, the actor, tenant-scoped queries, and emit/enqueue, which both stay inside the
// transaction (spec FR-016 option A, FR-017).
import { and, eq, type SQL } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import type { AnyPgColumn, PgColumn, PgTable } from 'drizzle-orm/pg-core';
import type { z } from 'zod';
import type { Actor } from './actor.js';

/** The app's database, as `drizzle(pool)` returns it. */
export type Database = NodePgDatabase;
/** The transaction an operation, handler or job attempt runs in. */
export type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

/** What `tenant(...)` needs from an entity: the table and the tenant flag. */
export interface TenantEntity {
  readonly type: 'entity';
  readonly module: string;
  readonly name: string;
  readonly tenant: true;
  readonly table: PgTable;
}

type Row<E extends TenantEntity> = E['table']['$inferSelect'];
type Values<E extends TenantEntity> = Omit<E['table']['$inferInsert'], 'id' | 'organizationId'>;

/** Queries on a tenant entity that always filter on, and stamp, the actor's organization. */
export interface TenantScope<E extends TenantEntity> {
  list(options?: { where?: SQL; orderBy?: SQL | AnyPgColumn; limit?: number; offset?: number }): Promise<Row<E>[]>;
  get(id: string): Promise<Row<E> | undefined>;
  insert(values: Values<E>): Promise<Row<E>>;
  update(id: string, values: Partial<Values<E>>): Promise<Row<E> | undefined>;
  remove(id: string): Promise<boolean>;
}

/** Structural views of the definitions, so this file does not import them. */
export interface EventLike<P extends z.ZodType = z.ZodType> {
  readonly type: 'event';
  readonly name: string;
  readonly payload: P;
}
export interface JobLike<P extends z.ZodType = z.ZodType> {
  readonly type: 'job';
  readonly name: string;
  readonly payload: P;
}

export interface Context {
  readonly actor: Actor;
  /** The current transaction. Tenant tables should be reached through `tenant(...)`. */
  readonly db: Transaction;
  tenant<E extends TenantEntity>(entity: E): TenantScope<E>;
  emit<P extends z.ZodType>(event: EventLike<P>, payload: z.input<P>): Promise<void>;
  enqueue<P extends z.ZodType>(job: JobLike<P>, payload: z.input<P>): Promise<void>;
}

export interface OperationContext<I> extends Context {
  readonly input: I;
}
export interface HandlerContext<P> extends Context {
  readonly payload: P;
}
export type JobContext<P> = HandlerContext<P>;

/** Drops the columns the entity manages itself, whatever the static type let through. */
function withoutManaged(values: object): Record<string, unknown> {
  const { id: _id, organizationId: _org, ...rest } = values as Record<string, unknown>;
  return rest;
}

/** Builds the tenant scope; refuses with `forbidden` when the actor has no organization. */
export function tenantScope<E extends TenantEntity>(tx: Transaction, entity: E, organizationId: string): TenantScope<E> {
  const table = entity.table as PgTable & { id: PgColumn; organizationId: PgColumn };
  const mine = eq(table.organizationId, organizationId);
  const byId = (id: string) => and(mine, eq(table.id, id));
  return {
    async list(options = {}) {
      let q = tx.select().from(table).where(options.where ? and(mine, options.where) : mine).$dynamic();
      if (options.orderBy) q = q.orderBy(options.orderBy);
      if (options.limit !== undefined) q = q.limit(options.limit);
      if (options.offset !== undefined) q = q.offset(options.offset);
      return (await q) as Row<E>[];
    },
    async get(id) {
      const rows = await tx.select().from(table).where(byId(id)).limit(1);
      return rows[0] as Row<E> | undefined;
    },
    async insert(values) {
      const rows = await tx.insert(table).values({ ...withoutManaged(values), organizationId } as never).returning();
      return rows[0] as Row<E>;
    },
    async update(id, values) {
      const rows = await tx.update(table).set(withoutManaged(values) as never).where(byId(id)).returning();
      return rows[0] as Row<E> | undefined;
    },
    async remove(id) {
      const rows = await tx.delete(table).where(byId(id)).returning();
      return rows.length > 0;
    },
  };
}
