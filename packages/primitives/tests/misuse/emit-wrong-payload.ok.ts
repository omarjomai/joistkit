// Case e, correct.
import { defineOperation } from '../../src/operation.js';
import { ship, shipped } from './shared.ts';

export const op = defineOperation({ ...ship, handler: ({ input, emit }) => emit(shipped, { orderId: input.orderId, parcels: 2 }) });
