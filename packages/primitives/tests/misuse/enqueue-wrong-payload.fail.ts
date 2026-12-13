// Case g: enqueuing a job with the wrong payload.
import { defineOperation } from '../../src/operation.js';
import { invite, sendInvite } from './shared.ts';

export const op = defineOperation({
  ...invite,
  handler: async ({ input, enqueue }) => {
    // expect-error TS2353: Object literal may only specify known properties, and 'address' does not exist
    await enqueue(sendInvite, { address: input.email, days: 7 });
  },
});
