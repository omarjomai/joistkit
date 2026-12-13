import { z } from 'zod';

/** The input of a list operation: a page of rows, as 004b's list pages send it (`limit`, `offset`). */
export const PageInput = z.object({
  limit: z.number().int().min(1).max(100).default(20),
  offset: z.number().int().min(0).default(0),
});
