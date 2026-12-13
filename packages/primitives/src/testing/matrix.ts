// The permission matrix (spec 006 FR-008; contracts/isolation-suite.md): every operation is called
// as every role; an allowed call must not be refused by its policy, and a refused call must fail
// with exactly `unauthenticated` (signed out) or `forbidden` (signed in) and change no row.
import type { PgTable } from 'drizzle-orm/pg-core';
import type { Actor } from '../actor.js';
import { assemble, type AppDefinition, type Registry } from '../app.js';
import type { Database, Transaction } from '../context.js';
import { JoistError } from '../errors.js';
import { callOperation, inRolledBackTransaction, snapshotText, type IsolationSeed } from './isolation.js';

export interface MatrixOptions<D> {
  db: Database;
  seed: (db: Database) => Promise<IsolationSeed<D>>;
  /** The callers, by role name, from the seed (for example owner, member and signedOut). */
  roles: (seed: IsolationSeed<D>) => Readonly<Record<string, Actor>>;
  /** Operation name → the roles allowed to call it. */
  expected: Readonly<Record<string, readonly string[]>>;
  /** Operation name → a valid input, with the caller's own organization's ids. */
  inputs: Readonly<Record<string, (seed: IsolationSeed<D>) => unknown>>;
}

async function snapshotAll(registry: Registry, tx: Transaction): Promise<string> {
  const parts: unknown[] = [];
  for (const entity of registry.entities) parts.push(await tx.select().from(entity.table as PgTable));
  return snapshotText(parts);
}

export async function permissionMatrix<D>(app: AppDefinition, options: MatrixOptions<D>): Promise<{ failures: string[] }> {
  const registry = assemble(app);
  const failures: string[] = [];
  const names = new Set(registry.operations.map((o) => o.fullName));
  for (const name of Object.keys(options.expected)) if (!names.has(name)) failures.push(`permission matrix row for unknown operation ${name}`);

  const seed = await options.seed(options.db);
  const roles = options.roles(seed);
  for (const op of registry.operations) {
    const allowed = options.expected[op.fullName];
    if (allowed === undefined) {
      failures.push(`operation ${op.fullName} has no row in the permission matrix`);
      continue;
    }
    const input = options.inputs[op.fullName];
    if (input === undefined) {
      failures.push(`operation ${op.fullName} has no input in the permission matrix`);
      continue;
    }
    for (const [role, actor] of Object.entries(roles)) {
      const problem = await inRolledBackTransaction(options.db, async (store, tx) => {
        const before = await snapshotAll(registry, tx);
        const result = await callOperation(registry, store, op.fullName, input(seed), actor);
        const code = result.ok ? undefined : result.error instanceof JoistError ? result.error.code : 'internal';
        const refusedByPolicy = code === 'unauthenticated' || code === 'forbidden';
        if (allowed.includes(role)) return refusedByPolicy ? `refused (${code}) but the matrix allows it` : undefined;
        if (!refusedByPolicy) return 'allowed but the matrix refuses it';
        const want = actor.userId === null ? 'unauthenticated' : 'forbidden';
        if (code !== want) return `refused with ${code}, expected ${want}`;
        return (await snapshotAll(registry, tx)) === before ? undefined : 'refused but changed rows';
      });
      if (problem !== undefined) failures.push(`${op.fullName} as ${role}: ${problem}`);
    }
  }
  return { failures };
}
