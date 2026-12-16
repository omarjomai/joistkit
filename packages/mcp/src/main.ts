#!/usr/bin/env node
// The joist MCP server (specs/015-mcp-server): started by an MCP client as a local process; speaks
// MCP over standard input and output and wraps the joist CLI. Read-only unless started with
// --allow-writes. Run it as `node <toolkit>/packages/mcp/src/main.ts [--allow-writes]`.
import { parseArgs } from 'node:util';
import { startServer } from './server.ts';

const USAGE = `Usage: node <toolkit>/packages/mcp/src/main.ts [--allow-writes]

  The joist MCP server, for MCP clients (standard input and output only).
  --allow-writes   also offer the tools that write: verify (runs the app's checks, writes the
                   report) and new (creates an app folder). Default: read-only.
  --help           print this help
`;

let values;
try {
  ({ values } = parseArgs({ args: process.argv.slice(2), strict: true, allowPositionals: false, options: { 'allow-writes': { type: 'boolean' }, help: { type: 'boolean' } } }));
} catch (err) {
  process.stderr.write(`${(err as Error).message}\n\n${USAGE}`);
  process.exit(2);
}
if (values.help) {
  process.stdout.write(USAGE);
} else {
  const server = startServer({ input: process.stdin, output: process.stdout, cwd: process.cwd(), allowWrites: values['allow-writes'] === true });
  await server.closed;
}
