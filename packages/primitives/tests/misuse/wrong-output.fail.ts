// Case b: the handler returns a value that does not match the output schema.
import { defineOperation } from '../../src/operation.js';
import { getThing } from './shared.ts';

export const op = defineOperation({
  ...getThing,
  // The whole return type is checked, so the error is on the handler and names the field.
  // expect-error TS2322: Types of property 'size' are incompatible. Type 'string' is not assignable to type 'number'
  handler: async ({ input }) => ({ id: input.id, size: 'large' }),
});
