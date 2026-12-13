// The job worker (research R8): polls joist_jobs, takes one due job with FOR UPDATE SKIP LOCKED
// (so several processes never take the same job), runs each attempt in its own transaction, and
// retries after a fixed delay until max_attempts, then records the job as failed with its error.
// An invalid payload or an unknown job fails at once. Schedules (C1) and back-off (C3) are cut.
import { eq, sql } from 'drizzle-orm';
import { loadActor, type StoredActor } from './actor.js';
import type { Registry } from './app.js';
import type { Database } from './context.js';
import { createContext } from './executor.js';
import { jobs } from './runtime-tables.js';
import { databaseStore, type Store } from './store.js';

export interface WorkerOptions {
  /** Wait between polls when the queue is empty. Default 1000 ms. */
  pollMs?: number;
  /** Wait before a failed attempt is retried. Default 5000 ms. */
  retryDelayMs?: number;
  /** A running job whose lock is older than this is taken again. Default 5 minutes. */
  staleLockMs?: number;
  log?: (message: string, err?: unknown) => void;
}

type ClaimedJob = {
  id: string;
  job: string;
  payload: unknown;
  actor: StoredActor | null;
  attempts: number;
  max_attempts: number;
};

export class JobWorker {
  readonly #registry: Registry;
  readonly #db: Database;
  readonly #store: Store;
  readonly #pollMs: number;
  readonly #retryDelayMs: number;
  readonly #staleLockMs: number;
  readonly #log: (message: string, err?: unknown) => void;
  #running = false;
  #loop: Promise<void> | undefined;
  #wake: (() => void) | undefined;

  constructor(registry: Registry, db: Database, options: WorkerOptions = {}) {
    this.#registry = registry;
    this.#db = db;
    this.#store = databaseStore(db);
    this.#pollMs = options.pollMs ?? 1000;
    this.#retryDelayMs = options.retryDelayMs ?? 5000;
    this.#staleLockMs = options.staleLockMs ?? 5 * 60_000;
    this.#log = options.log ?? ((message, err) => console.error(message, err ?? ''));
  }

  start(): void {
    if (this.#running) return;
    this.#running = true;
    this.#loop = (async () => {
      while (this.#running) {
        let worked = false;
        try {
          worked = await this.runOnce();
        } catch (err) {
          this.#log('Job worker: polling failed', err);
        }
        if (!worked && this.#running) await new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, this.#pollMs);
          this.#wake = () => {
            clearTimeout(timer);
            resolve();
          };
        });
      }
    })();
  }

  /** Stops polling and waits for the attempt in progress to finish. */
  async stop(): Promise<void> {
    this.#running = false;
    this.#wake?.();
    await this.#loop;
  }

  /** Takes and runs at most one due job. Returns whether a job was taken. */
  async runOnce(): Promise<boolean> {
    const claimed = await this.#db.execute<ClaimedJob>(sql`
      update joist_jobs set status = 'running', locked_at = now(), attempts = attempts + 1
      where id = (
        select id from joist_jobs
        where (status = 'queued' and run_at <= now())
           or (status = 'running' and locked_at < now() - make_interval(secs => ${this.#staleLockMs / 1000}))
        order by run_at, created_at
        for update skip locked
        limit 1
      )
      returning id, job, payload, actor, attempts, max_attempts`);
    const row = claimed.rows[0];
    if (!row) return false;
    await this.#run(row);
    return true;
  }

  async #run(row: ClaimedJob): Promise<void> {
    const def = this.#registry.jobsByName.get(row.job);
    if (!def) return this.#finishFailed(row, `unknown job ${row.job}: no module of app ${this.#registry.app.name} lists it`);
    const payload = def.payload.safeParse(row.payload);
    if (!payload.success) {
      return this.#finishFailed(row, `invalid payload: ${payload.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`).join('; ')}`);
    }
    try {
      await this.#store.transaction(async (tx) => {
        const ctx = createContext(this.#registry, this.#store, tx, loadActor(row.actor));
        await def.handler({ ...ctx, payload: payload.data });
        await tx.update(jobs).set({ status: 'done', finishedAt: sql`now()`, lockedAt: null, lastError: null }).where(eq(jobs.id, row.id));
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (row.attempts >= row.max_attempts) return this.#finishFailed(row, message);
      await this.#db
        .update(jobs)
        .set({ status: 'queued', lockedAt: null, lastError: message, runAt: sql`now() + make_interval(secs => ${this.#retryDelayMs / 1000})` })
        .where(eq(jobs.id, row.id));
    }
  }

  async #finishFailed(row: ClaimedJob, message: string): Promise<void> {
    this.#log(`Job ${row.job} (${row.id}) failed after ${row.attempts} attempt(s): ${message}`);
    await this.#db.update(jobs).set({ status: 'failed', lockedAt: null, lastError: message, finishedAt: sql`now()` }).where(eq(jobs.id, row.id));
  }
}
