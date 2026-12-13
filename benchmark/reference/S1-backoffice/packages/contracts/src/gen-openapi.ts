// Writes the OpenAPI document used to generate the web client: `pnpm gen:api`.
import { writeFileSync } from 'node:fs';
import { openApiDocument } from './openapi.js';

const out = process.argv[2] ?? 'openapi.json';
writeFileSync(out, `${JSON.stringify(openApiDocument(), null, 2)}\n`);
console.log(`OpenAPI document written to ${out}`);
