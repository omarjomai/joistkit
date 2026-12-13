import { z } from 'zod';
import { defineJob } from '../../../../../src/job.js';
import { activity } from '../schema.ts';

export const reindex = defineJob({
  name: 'reindex',
  payload: z.object({ noteId: z.string() }),
  handler: async ({ payload, tenant }) => {
    await tenant(activity).insert({ kind: 'reindexed', noteId: payload.noteId });
  },
});

/** Always fails: for the retry and failure tests. */
export const alwaysFails = defineJob({
  name: 'always-fails',
  payload: z.object({ reason: z.string() }),
  maxAttempts: 2,
  handler: ({ payload }) => {
    throw new Error(`always fails: ${payload.reason}`);
  },
});
