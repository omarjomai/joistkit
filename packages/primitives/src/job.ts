// defineJob (spec FR-017, FR-018; research R8): typed background work. Jobs are enqueued inside the
// current transaction (ctx.enqueue) and run by the worker in queue.ts with a fixed retry delay.
// Schedules (cut C1) and back-off (cut C3) are not part of 004.
import type { z } from 'zod';
import type { JobContext } from './context.js';

export interface JobDefinition<N extends string = string, P extends z.ZodType = z.ZodType> {
  readonly type: 'job';
  /** Kebab-case; the job is `<module>.<name>`. */
  readonly name: N;
  readonly payload: P;
  readonly maxAttempts: number;
  handler(ctx: JobContext<z.output<P>>): Promise<void> | void;
}

export function defineJob<const N extends string, P extends z.ZodType>(options: {
  name: N;
  payload: P;
  /** Attempts before the job is recorded as failed. Default 3. */
  maxAttempts?: number;
  handler: (ctx: JobContext<z.output<P>>) => Promise<void> | void;
}): JobDefinition<N, P> {
  if (!/^[a-z][a-z0-9-]*$/.test(options.name)) throw new Error(`defineJob: name "${options.name}" must be lower-case kebab-case`);
  const maxAttempts = options.maxAttempts ?? 3;
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1) throw new Error(`defineJob ${options.name}: maxAttempts must be a positive integer`);
  return Object.freeze({ type: 'job', name: options.name, payload: options.payload, maxAttempts, handler: options.handler });
}
