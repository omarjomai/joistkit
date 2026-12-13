import { AssemblyError, createServer } from '@joistkit/primitives';
import type { NextFunction, Request, Response } from 'express';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import app from './app.js';
import { loadAppSettings, loadConfig, redact } from './config.js';
import { createDatabase, migrateWithRetry } from './db.js';
import { createActorResolver } from './members-roles/server/public.js';
import { configureEmail } from './notifications-email/server/public.js';
import { referrerPolicy } from './referrer-policy.js';
import { roles } from './roles.js';

async function bootstrap(): Promise<void> {
  const config = loadConfig();
  // Mail and the public URL are required (spec 006); a missing one stops the app with its name.
  let settings: ReturnType<typeof loadAppSettings>;
  try {
    settings = loadAppSettings();
  } catch (err) {
    console.error(`Cannot start: ${(err as Error).message}`);
    process.exit(1);
  }
  configureEmail({ from: settings.mailFrom, appUrl: settings.appUrl, smtpUrl: settings.smtpUrl });
  const { db, pool } = createDatabase(config.databaseUrl);

  // Migrations run before the app serves requests (FR-013).
  try {
    const applied = await migrateWithRetry(db);
    console.log(`Migrations: ${applied} applied, database up to date.`);
  } catch (err) {
    console.error(`Cannot migrate the database at DATABASE_URL=${redact(config.databaseUrl)}: ${(err as Error).message}`);
    await pool.end().catch(() => {});
    process.exit(1);
  }

  // Every operation of every module in app.ts is served under /api; the job worker starts too. The
  // session cookie decides who the caller is (members-roles' resolver, with the app's role map);
  // the public URL gives the cookie's Secure flag and the origin state-changing requests must have.
  const nest = await createServer(app, { db, actorResolver: createActorResolver({ roles, db }), publicUrl: settings.appUrl });

  // One port for the API and the built web app: static files, then index.html for any other GET
  // that is not under /api, so client-side routes work on reload. The pages say
  // Referrer-Policy: same-origin (an invitation link's secret never leaves as a referrer).
  const webDist = config.webDist ?? fileURLToPath(new URL('../../web/dist', import.meta.url));
  nest.use(referrerPolicy);
  if (existsSync(webDist)) {
    const indexHtml = path.join(webDist, 'index.html');
    nest.useStaticAssets(webDist, { index: false });
    nest.use((req: Request, res: Response, next: NextFunction) => {
      if (req.method === 'GET' && !req.path.startsWith('/api/')) return res.sendFile(indexHtml);
      next();
    });
  }

  nest.enableShutdownHooks();
  process.once('beforeExit', () => void pool.end());
  try {
    await nest.listen(config.port, '0.0.0.0');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'EADDRINUSE') {
      console.error(`APP_PORT ${config.port} is already in use. Set APP_PORT to a free port.`);
      await nest.close().catch(() => {});
      process.exit(1);
    }
    throw err;
  }
  console.log(`Listening on port ${config.port} (APP_PORT)`);
}

bootstrap().catch((err: unknown) => {
  // A module whose configuration or definitions are wrong stops the app before it serves.
  console.error(err instanceof AssemblyError ? `Cannot start: ${err.message}` : err);
  process.exit(1);
});
