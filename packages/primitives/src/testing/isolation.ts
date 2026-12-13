// The isolation suite (spec 006 FR-014, FR-015; contracts/isolation-suite.md): every operation of
// an app is called by organization B's people with organization A's identifiers. A call must be
// refused or return none of A's data, and A's rows must not change. An operation with no case
// fails the suite, so a new endpoint cannot skip it. Each call runs on the seeded state inside a
// transaction that is rolled back afterwards.
import { eq } from 'drizzle-orm';
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core';
import type { Actor } from '../actor.js';
import { assemble, type AppDefinition, type Registry } from '../app.js';
import type { Database, Transaction } from '../context.js';
import { JoistError } from '../errors.js';
import { executeOperation } from '../executor.js';
import { databaseStore, type Store } from '../store.js';

/** What the app's seed returns: A's organization and the values that identify A's data, B's callers. */
export interface IsolationSeed<D = unknown> {
  a: { organizationId: string; ids: readonly string[] };
  /** B's people, by role (for example owner and member). Each case is called as each of them. */
  b: Readonly<Record<string, Actor>>;
  /** A's rows in tables that are not tenant tables (A's organization, A's people), kept unchanged too. */
  protect?: (tx: Transaction) => Promise<unknown>;
  /** Anything else the cases need (record ids). */
  data: D;
}

export type IsolationCase<D> = ((seed: IsolationSeed<D>) => unknown) | { exempt: string };

export interface IsolationOptions<D> {
  db: Database;
  seed: (db: Database) => Promise<IsolationSeed<D>>;
  /** One entry per operation name (`<module>.<operation>`). */
  cases: Readonly<Record<string, IsolationCase<D>>>;
}

export interface IsolationReport {
  failures: string[];
  exemptions: { operation: string; reason: string }[];
  /** Calls made (operations with a case × callers). */
  calls: number;
  durationMs: number;
}

const ROLLBACK = Symbol('joist-testing-rollback');

/** Runs `fn` in a transaction that is always rolled back; the store nests the operation's own transaction in it. */
export async function inRolledBackTransaction<T>(db: Database, fn: (store: Store, tx: Transaction) => Promise<T>): Promise<T> {
  let out: T | undefined;
  await db
    .transaction(async (outer) => {
      const base = databaseStore(db);
      const store: Store = { ...base, transaction: (inner) => outer.transaction(inner) };
      out = await fn(store, outer);
      throw ROLLBACK;
    })
    .catch((err: unknown) => {
      if (err !== ROLLBACK) throw err;
    });
  return out as T;
}

/** A stable text of the rows a query returns (dates as ISO strings). */
export const snapshotText = (rows: unknown): string => JSON.stringify(rows, (_k, v: unknown) => (v instanceof Date ? v.toISOString() : v));

async function snapshotA(registry: Registry, tx: Transaction, seed: IsolationSeed<unknown>): Promise<string> {
  const parts: unknown[] = [];
  for (const entity of registry.entities) {
    const table = entity.table as PgTable & { id: PgColumn; organizationId?: PgColumn };
    if (!entity.tenant || table.organizationId === undefined) continue;
    parts.push(await tx.select().from(table).where(eq(table.organizationId, seed.a.organizationId)).orderBy(table.id));
  }
  if (seed.protect) parts.push(await seed.protect(tx));
  return snapshotText(parts);
}

/** Calls one operation; returns its output or the error it ended with. */
export async function callOperation(registry: Registry, store: Store, name: string, input: unknown, actor: Actor): Promise<{ ok: true; output: unknown } | { ok: false; error: unknown }> {
  const op = registry.operations.find((o) => o.fullName === name);
  if (!op) throw new Error(`no operation ${name}`);
  try {
    return { ok: true, output: await executeOperation(registry, store, op, input, actor) };
  } catch (error) {
    return { ok: false, error };
  }
}

export async function isolationSuite<D>(app: AppDefinition, options: IsolationOptions<D>): Promise<IsolationReport> {
  const started = performance.now();
  const registry = assemble(app);
  const failures: string[] = [];
  const exemptions: IsolationReport['exemptions'] = [];
  const names = new Set(registry.operations.map((o) => o.fullName));
  for (const name of Object.keys(options.cases)) if (!names.has(name)) failures.push(`isolation case for unknown operation ${name}`);

  const seed = await options.seed(options.db);
  let calls = 0;
  for (const op of registry.operations) {
    const entry = options.cases[op.fullName];
    if (entry === undefined) {
      failures.push(`operation ${op.fullName} has no isolation case`);
      continue;
    }
    if (typeof entry !== 'function') {
      exemptions.push({ operation: op.fullName, reason: entry.exempt });
      continue;
    }
    for (const [role, actor] of Object.entries(seed.b)) {
      calls++;
      const problem = await inRolledBackTransaction(options.db, async (store, tx) => {
        const before = await snapshotA(registry, tx, seed as IsolationSeed<unknown>);
        const result = await callOperation(registry, store, op.fullName, entry(seed), actor);
        const after = await snapshotA(registry, tx, seed as IsolationSeed<unknown>);
        if (after !== before) return "A's rows changed";
        if (!result.ok) {
          // Any refusal passes; a crash does not, because it proves nothing.
          const code = result.error instanceof JoistError ? result.error.code : 'internal';
          return code === 'internal' ? `crashed: ${(result.error as Error)?.message ?? String(result.error)}` : undefined;
        }
        const text = snapshotText(result.output ?? null);
        return seed.a.ids.some((id) => id !== '' && text.includes(id)) ? 'the output holds A data' : undefined;
      });
      if (problem !== undefined) failures.push(`${op.fullName} as ${role}: ${problem}`);
    }
  }
  return { failures, exemptions, calls, durationMs: Math.round(performance.now() - started) };
}
