import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AppModule } from './app.module.js';
import { loadConfig } from './config.js';
import { createDatabase, migrateWithRetry } from './db/database.js';

async function bootstrap(): Promise<void> {
  const config = loadConfig();
  const { db, pool } = createDatabase(config.databaseUrl);
  await migrateWithRetry(db);

  const app = await NestFactory.create<NestExpressApplication>(AppModule.forRoot(config, db));
  app.disable('x-powered-by');

  // The API and the web app are served from one port: built web files, and index.html for any other
  // GET so client-side routes (for example /volunteers/123) work on reload.
  const webDist = process.env.WEB_DIST ?? fileURLToPath(new URL('../../web/dist', import.meta.url));
  if (existsSync(webDist)) {
    const indexHtml = path.join(webDist, 'index.html');
    app.useStaticAssets(webDist, { index: false });
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.method === 'GET' && !req.path.startsWith('/api/') && req.path !== '/health') return res.sendFile(indexHtml);
      next();
    });
  }

  app.enableShutdownHooks();
  process.once('beforeExit', () => void pool.end());
  await app.listen(config.port, '0.0.0.0');
  console.log(`Listening on port ${config.port}`);
}

bootstrap().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
