// A fake transaction runner for unit tests: records audit rows and job rows per transaction, and
// keeps them only when the transaction commits.
import type { Transaction } from '../../src/context.js';
import type { AuditRow, JobRow, Store } from '../../src/store.js';

export interface FakeStore extends Store {
  audits: AuditRow[];
  jobs: JobRow[];
  commits: number;
  rollbacks: number;
}

export function fakeStore(): FakeStore {
  const store: FakeStore = {
    audits: [],
    jobs: [],
    commits: 0,
    rollbacks: 0,
    async transaction(fn) {
      const pending = { audits: [] as AuditRow[], jobs: [] as JobRow[] };
      try {
        const result = await fn(pending as unknown as Transaction);
        store.audits.push(...pending.audits);
        store.jobs.push(...pending.jobs);
        store.commits++;
        return result;
      } catch (err) {
        store.rollbacks++;
        throw err;
      }
    },
    async writeAudit(tx, row) {
      (tx as unknown as { audits: AuditRow[] }).audits.push(row);
    },
    async writeJob(tx, row) {
      (tx as unknown as { jobs: JobRow[] }).jobs.push(row);
    },
  };
  return store;
}
