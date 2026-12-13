import { defineConfig } from 'vitest/config';

// Shell end-to-end tests (generate a shell, install it, run its checks and containers) and the
// primitives' real-database tests (Testcontainers). They need Docker, and run one file at a time.
export default defineConfig({
  test: {
    include: ['packages/cli/tests/**/*.e2e.test.ts', 'packages/primitives/tests/db/**/*.e2e.test.ts'],
    fileParallelism: false,
    testTimeout: 20 * 60_000,
    hookTimeout: 10 * 60_000,
  },
});
