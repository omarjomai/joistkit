import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Inside the toolkit, the design-system and web-primitives packages resolve to their sources (apps
// get the built, vendored releases). The same mapping is in tsconfig.json "paths".
const src = (rel: string) => fileURLToPath(new URL(rel, import.meta.url));
const alias = {
  '@joistkit/ds-components': src('./packages/design-system/components/src/index.ts'),
  '@joistkit/ds-patterns': src('./packages/design-system/patterns/src/index.ts'),
  '@joistkit/web-primitives': src('./packages/web-primitives/src/index.ts'),
};

// Unit tests only. Shell end-to-end tests (*.e2e.test.ts) need Docker and run in WSL through
// vitest.e2e.config.ts.
export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'cli',
          include: ['packages/cli/tests/**/*.test.ts', 'scripts/**/*.test.ts'],
          exclude: ['**/*.e2e.test.ts', '**/fixtures/**', '**/node_modules/**'],
          environment: 'node',
        },
      },
      {
        test: {
          name: 'mcp',
          include: ['packages/mcp/tests/**/*.test.ts'],
          environment: 'node',
          // Each test starts the CLI as a child process (spec 015); a stub verify takes a few seconds.
          testTimeout: 60_000,
        },
      },
      {
        test: {
          name: 'checks',
          include: ['packages/checks/tests/**/*.test.ts'],
          exclude: ['**/fixtures/**', '**/node_modules/**'],
          environment: 'node',
        },
      },
      {
        test: {
          name: 'primitives',
          include: ['packages/primitives/tests/unit/**/*.test.ts', 'packages/primitives/tests/misuse/**/*.test.ts'],
          environment: 'node',
          testTimeout: 120_000,
          // The misuse suites run the TypeScript CLI once in beforeAll; under a full parallel run it
          // can take longer than the default 10 s hook timeout.
          hookTimeout: 120_000,
        },
      },
      {
        resolve: { alias },
        test: {
          name: 'web-primitives',
          include: ['packages/web-primitives/tests/unit/**/*.test.{ts,tsx}', 'packages/web-primitives/tests/misuse/**/*.test.{ts,tsx}'],
          environment: 'jsdom',
          testTimeout: 120_000,
          // The misuse suites run the TypeScript CLI once in beforeAll; under a full parallel run it
          // can take longer than the default 10 s hook timeout.
          hookTimeout: 120_000,
        },
      },
      {
        resolve: { alias },
        test: {
          name: 'design-system',
          include: ['packages/design-system/*/tests/**/*.test.{ts,tsx}'],
          environment: 'jsdom',
        },
      },
    ],
  },
});
