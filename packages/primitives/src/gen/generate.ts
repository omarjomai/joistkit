// Generates, writes and checks the three generated files (contracts/http-api.md "Generator").
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { assemble, type AppDefinition } from '../app.js';
import { renderClient } from './client.js';
import { buildOpenApi, stableJson } from './openapi.js';
import { renderSchema } from './schema.js';

export interface GenPaths {
  /** apps/web/src/generated/openapi.json */
  openapi: string;
  /** apps/web/src/generated/api.ts */
  client: string;
  /** apps/api/src/generated/schema.ts */
  schema: string;
  /** How schema.ts imports the app root, e.g. '../app.js'. */
  appImport: string;
  primitivesImport?: string;
}

export async function render(app: AppDefinition, paths: GenPaths): Promise<Map<string, string>> {
  const registry = assemble(app);
  const description = buildOpenApi(registry);
  return new Map([
    [paths.openapi, stableJson(description)],
    [paths.client, await renderClient(description)],
    [paths.schema, renderSchema(registry, paths.appImport, paths.primitivesImport)],
  ]);
}

export async function writeGenerated(app: AppDefinition, paths: GenPaths): Promise<string[]> {
  const files = await render(app, paths);
  for (const [file, content] of files) {
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, content);
  }
  return [...files.keys()];
}

/** The generated files that are missing or differ from a fresh generation. */
export async function staleFiles(app: AppDefinition, paths: GenPaths): Promise<string[]> {
  const files = await render(app, paths);
  return [...files].filter(([file, content]) => !existsSync(file) || readFileSync(file, 'utf8') !== content).map(([file]) => file);
}
