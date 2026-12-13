import { defineConfig } from 'vitest/config';

// End-to-end tests: Linux/WSL with Docker, Semgrep and pnpm; each file gets a fresh module graph
// because harness paths are read from the environment at load time.
export default defineConfig({
  test: {
    include: ['harness/e2e/**/*.e2e.ts'],
    testTimeout: 15 * 60_000,
    hookTimeout: 5 * 60_000,
    fileParallelism: false,
    isolate: true,
  },
});
