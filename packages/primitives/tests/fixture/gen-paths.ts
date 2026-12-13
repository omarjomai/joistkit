// Where the fixture's generated files live (the same layout roles as in an app: web client and
// description on the web side, table barrel on the API side).
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { GenPaths } from '../../src/gen/generate.js';

const here = path.dirname(fileURLToPath(import.meta.url));
export const fixtureGenPaths: GenPaths = {
  openapi: path.join(here, 'web/generated/openapi.json'),
  client: path.join(here, 'web/generated/api.ts'),
  schema: path.join(here, 'generated/schema.ts'),
  appImport: '../app.ts',
  primitivesImport: '../../../src/index.js',
};
