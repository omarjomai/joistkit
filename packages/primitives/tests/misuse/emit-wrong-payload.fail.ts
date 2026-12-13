// Case e: emitting an event with the wrong payload.
import { defineOperation } from '../../src/operation.js';
import { ship, shipped } from './shared.ts';

export const op = defineOperation({
  ...ship,
  handler: async ({ input, emit }) => {
    // expect-error TS2322: Type 'string' is not assignable to type 'number'
    await emit(shipped, { orderId: input.orderId, parcels: 'two' });
  },
});
