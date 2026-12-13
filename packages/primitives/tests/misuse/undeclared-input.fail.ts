// Case c: the handler reads an input field that the input schema does not declare.
import { defineOperation } from '../../src/operation.js';
import { renameThing } from './shared.ts';

export const op = defineOperation({
  ...renameThing,
  // expect-error TS2339: Property 'title' does not exist
  handler: ({ input }) => ({ name: input.title }),
});
