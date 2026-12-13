import { defineConfig } from '@playwright/test';

// `pnpm test:e2e` runs against an app that is already running (the container run, or `pnpm dev`
// with E2E_BASE_URL set to the web dev server).
export default defineConfig({
  testDir: 'e2e',
  timeout: 30_000,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: process.env.E2E_BASE_URL ?? `http://localhost:${process.env.APP_PORT ?? '3000'}`,
    browserName: 'chromium',
  },
});
