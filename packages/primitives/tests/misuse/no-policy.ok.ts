// Case a, correct: the policy is stated, here explicitly public.
import { z } from 'zod';
import { defineOperation } from '../../src/operation.js';
import { publicAccess } from '../../src/policy.js';

export const listThings = defineOperation({
  name: 'list-things',
  kind: 'query',
  input: z.object({}),
  output: z.object({ count: z.number() }),
  policy: publicAccess,
  handler: () => ({ count: 0 }),
});
