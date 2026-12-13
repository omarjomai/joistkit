// `pnpm db:migrate`: apply pending migrations once and exit (FR-013). A second run applies nothing.
import { loadConfig, redact } from './config.js';
import { createDatabase, migrateWithRetry } from './db.js';

const config = loadConfig();
const { db, pool } = createDatabase(config.databaseUrl);
try {
  const applied = await migrateWithRetry(db, 5);
  console.log(`Migrations: ${applied} applied, database up to date.`);
} catch (err) {
  console.error(`Cannot migrate the database at DATABASE_URL=${redact(config.databaseUrl)}: ${(err as Error).message}`);
  process.exitCode = 1;
} finally {
  await pool.end();
}
