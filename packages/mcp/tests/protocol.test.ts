// T007: the protocol subset (specs/015-mcp-server/contracts/mcp-protocol.md) and the tool list
// (contracts/tools.md), through the in-repository test client.
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { TestClient } from './client.ts';

const scratch = mkdtempSync(path.join(tmpdir(), 'joist-mcp-protocol-'));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));
const TOOLKIT_VERSION = (JSON.parse(readFileSync(new URL('../../cli/package.json', import.meta.url), 'utf8')) as { version: string }).version;

async function ready(allowWrites = false) {
  const client = TestClient.inProcess({ cwd: scratch, allowWrites });
  await client.initialize();
  return client;
}

describe('the handshake', () => {
  it('answers initialize with the pinned revision, the capabilities, the server info and instructions', async () => {
    const client = TestClient.inProcess({ cwd: scratch });
    const result = await client.initialize();
    expect(result).toMatchObject({
      protocolVersion: '2025-11-25',
      capabilities: { tools: { listChanged: false }, resources: { listChanged: false } },
      serverInfo: { name: 'joist', title: 'Joistkit', version: TOOLKIT_VERSION },
    });
    expect(typeof result.instructions).toBe('string');
    await client.close();
  });

  it.each([
    ['2025-11-25', '2025-11-25'],
    ['2025-06-18', '2025-06-18'],
    ['2024-11-05', '2025-11-25'],
    ['2026-07-28', '2025-11-25'],
  ])('answers a client asking for %s with %s', async (asked, answered) => {
    const client = TestClient.inProcess({ cwd: scratch });
    expect((await client.initialize(asked)).protocolVersion).toBe(answered);
    await client.close();
  });

  it('refuses a request before initialize, but answers ping', async () => {
    const client = TestClient.inProcess({ cwd: scratch });
    expect((await client.request('tools/list')).error?.code).toBe(-32600);
    expect((await client.request('ping')).result).toEqual({});
    await client.close();
  });
});

describe('JSON-RPC errors', () => {
  it('answers a line that is not JSON with a parse error, a batch or a message without jsonrpc with invalid request', async () => {
    const client = await ready();
    client.sendRaw('{not json');
    client.sendRaw('[{"jsonrpc":"2.0","id":99,"method":"ping"}]');
    client.write({ id: 98, method: 'ping' });
    expect((await client.request('ping')).result).toEqual({});
    const errors = client.lines.map((line) => JSON.parse(line)).filter((m) => m.error).map((m) => [m.id, m.error.code]);
    expect(errors).toEqual([
      [null, -32700],
      [null, -32600],
      [98, -32600],
    ]);
    await client.close();
  });

  it('answers an unknown method with -32601, including server/discover (so newer clients fall back to initialize)', async () => {
    const client = await ready();
    expect((await client.request('frobnicate')).error?.code).toBe(-32601);
    expect((await client.request('server/discover')).error?.code).toBe(-32601);
    expect((await client.request('resources/templates/list')).result).toEqual({ resourceTemplates: [] });
    await client.close();
  });

  it('answers tools/call of an unknown tool, or without an object as params, with -32602', async () => {
    const client = await ready();
    expect((await client.request('tools/call', { name: 'nope', arguments: {} })).error?.code).toBe(-32602);
    expect((await client.request('tools/call', 'x')).error?.code).toBe(-32602);
    await client.close();
  });

  it('ignores an unknown notification and writes nothing but JSON-RPC lines', async () => {
    const client = await ready();
    client.notify('notifications/unknown');
    await client.request('ping');
    for (const line of client.lines) expect(JSON.parse(line).jsonrpc).toBe('2.0');
    await client.close();
  });
});

describe('the tool list (FR-007, FR-012, FR-013)', () => {
  const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

  it('lists only the read-only tools by default, and refuses the others as unknown', async () => {
    const client = await ready();
    const { tools } = (await client.request('tools/list')).result;
    expect(tools.map((t: { name: string }) => t.name)).toEqual(['list_profiles', 'read_report']);
    for (const tool of tools) {
      expect(tool.annotations).toEqual(READ_ONLY);
      expect(tool.inputSchema.type).toBe('object');
      expect(tool.outputSchema.type).toBe('object');
      expect(typeof tool.description).toBe('string');
    }
    for (const name of ['verify', 'new']) expect((await client.request('tools/call', { name, arguments: {} })).error?.code).toBe(-32602);
    await client.close();
  });

  it('lists verify and new as writing tools with --allow-writes', async () => {
    const client = await ready(true);
    const { tools } = (await client.request('tools/list')).result;
    const byName = Object.fromEntries(tools.map((t: { name: string }) => [t.name, t]));
    expect(Object.keys(byName)).toEqual(['list_profiles', 'read_report', 'verify', 'new']);
    expect(byName.verify.annotations).toEqual({ readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true });
    expect(byName.new.annotations).toEqual({ readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false });
    expect(byName.new.inputSchema.required).toEqual(['name', 'profile']);
    await client.close();
  });
});
