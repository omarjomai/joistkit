// Where the executor writes: the transaction runner and the two runtime tables. The database store
// is the real one; unit tests pass a fake store to observe transactions, audit writes and enqueues.
import type { StoredActor } from './actor.js';
import type { Database, Transaction } from './context.js';
import { auditEntries, jobs } from './runtime-tables.js';

export interface AuditRow {
  operation: string;
  userId: string | null;
  organizationId: string | null;
  subjectId: string | null;
  input: unknown;
}

export interface JobRow {
  job: string;
  payload: unknown;
  actor: StoredActor;
  maxAttempts: number;
}

export interface Store {
  transaction<T>(fn: (tx: Transaction) => Promise<T>): Promise<T>;
  writeAudit(tx: Transaction, row: AuditRow): Promise<void>;
  writeJob(tx: Transaction, row: JobRow): Promise<void>;
}

export function databaseStore(db: Database): Store {
  return {
    transaction: (fn) => db.transaction(fn),
    async writeAudit(tx, row) {
      await tx.insert(auditEntries).values({ ...row, input: row.input ?? null });
    },
    async writeJob(tx, row) {
      await tx.insert(jobs).values({ job: row.job, payload: row.payload, actor: row.actor, maxAttempts: row.maxAttempts });
    },
  };
}
