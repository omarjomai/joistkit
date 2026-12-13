// Case a: an operation without a policy. There is no default that makes it public.
import { z } from 'zod';
import { defineOperation } from '../../src/operation.js';

// expect-error TS2345: Property 'policy' is missing
export const listThings = defineOperation({
  name: 'list-things',
  kind: 'query',
  input: z.object({}),
  output: z.object({ count: z.number() }),
  handler: () => ({ count: 0 }),
});
