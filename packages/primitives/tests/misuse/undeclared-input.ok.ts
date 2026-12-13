// Case c, correct.
import { defineOperation } from '../../src/operation.js';
import { renameThing } from './shared.ts';

export const op = defineOperation({ ...renameThing, handler: ({ input }) => ({ name: input.name }) });
