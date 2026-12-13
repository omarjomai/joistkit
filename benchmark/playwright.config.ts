import { defineConfig } from '@playwright/test';

// Acceptance checks run black-box against a live app (research R8). APP_BASE_URL and MAILPIT_URL are
// set per run by harness/src/checks.ts.
export default defineConfig({
  testMatch: '**/*.spec.ts',
  testIgnore: ['**/node_modules/**', '**/harness/**'],
  workers: 1,
  retries: 0,
  timeout: 60_000,
  reporter: [['list']],
  outputDir: process.env.PW_OUTPUT_DIR ?? 'test-results',
  use: {
    baseURL: process.env.APP_BASE_URL,
    trace: 'retain-on-failure',
  },
});
