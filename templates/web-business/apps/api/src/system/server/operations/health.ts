import { HealthResponse } from '@app/contracts';
import { defineOperation, publicAccess } from '@joistkit/primitives';
import { sql } from 'drizzle-orm';
import { z } from 'zod';

// FR-012 (003) and FR-015 (004): healthy only when the database answers. Migrations run before
// the server starts (main.ts), so a served request means they are done. When the database cannot
// be reached, the call fails with the standard 503 "unavailable" error body.
export const health = defineOperation({
  name: 'health',
  kind: 'query',
  http: { method: 'GET', path: '/api/health' },
  input: z.object({}),
  output: HealthResponse,
  policy: publicAccess,
  handler: async ({ db }) => {
    await db.execute(sql`select 1`);
    return { status: 'ok' as const, database: 'ok' as const };
  },
});
