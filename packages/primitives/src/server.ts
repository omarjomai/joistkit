// createServer (contracts/primitives-api.md): checks the app (start-time assembly), mounts the
// operation router and starts the job worker. The caller migrates first, then calls listen(), as
// the shell's main.ts does. Closing the Nest app stops the worker.
import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { anonymousActor } from './actor.js';
import { AssemblyError, assemble, type AppDefinition } from './app.js';
import type { Database } from './context.js';
import { JobWorker, type WorkerOptions } from './queue.js';
import { buildRouter, type ActorResolver } from './router.js';
import { databaseStore } from './store.js';

export interface ServerOptions {
  /** The app's database (`drizzle(pool)`), already migrated. */
  db: Database;
  /** Who the caller is. Default: anonymousActor, under which only public operations pass. */
  actorResolver?: ActorResolver;
  /** `false` starts no job worker in this process. */
  worker?: false | WorkerOptions;
  logger?: ('error' | 'warn' | 'log')[];
  /**
   * The app's public URL (spec 006): the origin the Origin check expects and whether the session
   * cookie is Secure. Required when the app has a session operation.
   */
  publicUrl?: string;
}

export async function createServer(app: AppDefinition, options: ServerOptions): Promise<NestExpressApplication> {
  const registry = assemble(app);
  const sessionOp = registry.operations.find((op) => op.def.session !== undefined);
  if (sessionOp !== undefined && options.publicUrl === undefined) {
    throw new AssemblyError(`session operation ${sessionOp.fullName} needs the server option publicUrl (the app's public URL)`);
  }
  const worker = options.worker === false ? undefined : new JobWorker(registry, options.db, options.worker);
  class JoistRootModule {}
  Module({ providers: [{ provide: 'JOIST_JOB_WORKER', useValue: { onModuleDestroy: () => worker?.stop() } }] })(JoistRootModule);
  const nest = await NestFactory.create<NestExpressApplication>(JoistRootModule, { logger: options.logger ?? ['error', 'warn'] });
  nest.disable('x-powered-by');
  nest.use(buildRouter(registry, databaseStore(options.db), options.actorResolver ?? (() => anonymousActor), undefined, { publicUrl: options.publicUrl }));
  worker?.start();
  return nest;
}
