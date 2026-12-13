import { defineConfig } from 'drizzle-kit';

// `pnpm --filter @app/api db:generate` writes a new migration from the entity tables. Run
// `pnpm gen:api` first: it writes src/generated/schema.ts, which lists every entity's table.
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/generated/schema.ts',
  out: './drizzle',
});
