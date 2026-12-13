// Runs the app's queued jobs to the end (spec 006 module tests): a second server on the same test
// database whose job worker polls often and retries at once, stopped when no job is queued or
// running. The server that serves the calls has no worker, so a test sees a job before it runs.
import { createServer, type Database } from '@joistkit/primitives';
import { sql } from 'drizzle-orm';
import app from '../../src/app.js';
import { PUBLIC_URL } from './server.js';

export async function drainJobs(db: Database, timeoutMs = 30_000): Promise<void> {
  const worker = await createServer(app, { db, worker: { pollMs: 20, retryDelayMs: 20, log: () => {} }, logger: [], publicUrl: PUBLIC_URL });
  try {
    const until = Date.now() + timeoutMs;
    for (;;) {
      const { rows } = await db.execute<{ n: number }>(sql`select count(*)::int as n from joist_jobs where status in ('queued', 'running')`);
      if (rows[0]?.n === 0) return;
      if (Date.now() > until) throw new Error('jobs still queued or running after the timeout');
      await new Promise((r) => setTimeout(r, 25));
    }
  } finally {
    await worker.close();
  }
}
