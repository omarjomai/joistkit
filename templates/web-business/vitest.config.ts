import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Tests import the shared contracts from source, so `pnpm test` works without a build. Tests live
// in apps/*/test/, in a module's tests/ folder or beside source; every one of them is run.
// vitest.db.config.ts imports `resolve` from here.
export const resolve = { alias: { '@app/contracts': fileURLToPath(new URL('./packages/contracts/src/index.ts', import.meta.url)) } };

export default defineConfig({
  resolve,
  test: {
    projects: [
      {
        extends: true,
        // Tests on a real PostgreSQL (*.db.test.ts) need Docker and run through vitest.db.config.ts.
        test: { name: 'api', include: ['apps/api/test/**/*.test.ts', 'apps/api/src/**/*.test.ts'], exclude: ['**/*.db.test.ts', '**/node_modules/**'], environment: 'node' },
      },
      {
        extends: true,
        test: { name: 'web', include: ['apps/web/test/**/*.test.{ts,tsx}', 'apps/web/src/**/*.test.{ts,tsx}'], environment: 'jsdom' },
      },
    ],
  },
});
