// Case b, correct.
import { defineOperation } from '../../src/operation.js';
import { getThing } from './shared.ts';

export const op = defineOperation({ ...getThing, handler: async ({ input }) => ({ id: input.id, size: 3 }) });
