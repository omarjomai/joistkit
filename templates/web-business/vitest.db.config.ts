import { defineConfig } from 'vitest/config';
import { resolve } from './vitest.config.ts';

// Tests on a real PostgreSQL (`*.db.test.ts`): each file starts its own disposable database with
// Testcontainers (Docker), so they run one file at a time. `pnpm test` (unit-tests) leaves them out;
// the `isolation` check runs apps/api/test/isolation.db.test.ts with this file (rule 4).
export default defineConfig({
  resolve,
  test: {
    include: ['apps/api/src/**/*.db.test.ts', 'apps/api/test/**/*.db.test.ts'],
    environment: 'node',
    fileParallelism: false,
    testTimeout: 120_000,
    hookTimeout: 300_000,
  },
});
