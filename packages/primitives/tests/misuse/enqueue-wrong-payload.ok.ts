// Case g, correct.
import { defineOperation } from '../../src/operation.js';
import { invite, sendInvite } from './shared.ts';

export const op = defineOperation({ ...invite, handler: ({ input, enqueue }) => enqueue(sendInvite, { email: input.email, days: 7 }) });
