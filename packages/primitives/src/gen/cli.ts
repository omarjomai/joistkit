#!/usr/bin/env node
// joist-gen (contracts/http-api.md "Generator"): run from the API package (apps/api) after
// building it; `pnpm gen:api` at the app root does both.
//   joist-gen          writes openapi.json, api.ts and the table barrel
//   joist-gen --check  regenerates in memory; exits 1 naming each stale file
// Options (defaults are the web-business layout, relative to apps/api): --app <built app root>,
// --openapi, --client,
// --schema, --app-import and --primitives-import (how the barrel imports the app root and this
// package).
import path from 'node:path';
import { realpathSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { AppDefinition } from '../app.js';
import { staleFiles, writeGenerated, type GenPaths } from './generate.js';

export interface GenIo {
  cwd: string;
  stdout: (s: string) => void;
  stderr: (s: string) => void;
  load?: (file: string) => Promise<AppDefinition>;
}

const DEFAULTS = {
  app: 'dist/app.js',
  openapi: '../web/src/generated/openapi.json',
  client: '../web/src/generated/api.ts',
  schema: 'src/generated/schema.ts',
  'app-import': '../app.js',
  'primitives-import': '@joistkit/primitives',
};
type Option = keyof typeof DEFAULTS;

async function defaultLoad(file: string): Promise<AppDefinition> {
  const mod = (await import(pathToFileURL(file).href)) as { default?: AppDefinition };
  if (mod.default?.type !== 'app') throw new Error(`${file} has no default export from defineApp(...)`);
  return mod.default;
}

export async function runGen(argv: readonly string[], io: GenIo): Promise<number> {
  const opts: Record<Option, string> = { ...DEFAULTS };
  let check = false;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i] as string;
    if (arg === '--check') check = true;
    else if (arg.startsWith('--') && arg.slice(2) in DEFAULTS && argv[i + 1] !== undefined) opts[arg.slice(2) as Option] = argv[++i] as string;
    else {
      io.stderr(`joist-gen: unknown argument "${arg}". Usage: joist-gen [--check] [--app <file>] [--openapi <file>] [--client <file>] [--schema <file>] [--app-import <specifier>]\n`);
      return 1;
    }
  }
  const abs = (p: string) => path.resolve(io.cwd, p);
  const paths: GenPaths = { openapi: abs(opts.openapi), client: abs(opts.client), schema: abs(opts.schema), appImport: opts['app-import'], primitivesImport: opts['primitives-import'] };
  let app: AppDefinition;
  try {
    app = await (io.load ?? defaultLoad)(abs(opts.app));
  } catch (err) {
    io.stderr(`joist-gen: cannot load the app root ${opts.app} (build the API first): ${(err as Error).message}\n`);
    return 1;
  }
  const rel = (p: string) => path.relative(io.cwd, p).split(path.sep).join('/');
  try {
    if (check) {
      const stale = await staleFiles(app, paths);
      if (stale.length > 0) {
        io.stderr(`joist-gen --check: generated files are stale; run \`pnpm gen:api\`:\n${stale.map((f) => `  ${rel(f)}\n`).join('')}`);
        return 1;
      }
      io.stdout('joist-gen --check: generated files are up to date.\n');
      return 0;
    }
    const written = await writeGenerated(app, paths);
    io.stdout(`joist-gen: wrote ${written.map(rel).join(', ')}\n`);
    return 0;
  } catch (err) {
    io.stderr(`joist-gen: ${(err as Error).message}\n`);
    return 1;
  }
}

if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await runGen(process.argv.slice(2), { cwd: process.cwd(), stdout: (s) => process.stdout.write(s), stderr: (s) => process.stderr.write(s) });
}
