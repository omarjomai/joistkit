import { z } from 'zod';

/** Output of the system.health operation (GET /api/health) when the API and database are up. */
export const HealthResponse = z.object({
  status: z.literal('ok'),
  database: z.literal('ok'),
});
export type HealthResponse = z.infer<typeof HealthResponse>;
