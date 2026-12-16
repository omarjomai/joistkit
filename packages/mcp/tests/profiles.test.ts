// T026: the `list_profiles` tool (specs/015-mcp-server/spec.md User Story 3; contracts/tools.md).
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { CLI_MAIN } from '../src/cli.ts';
import { TestClient } from './client.ts';
import { check } from './schema-check.ts';

const scratch = mkdtempSync(path.join(tmpdir(), 'joist-mcp-profiles-'));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

describe('list_profiles (default read-only mode)', () => {
  it("returns the CLI's document unchanged, fitting the output schema", async () => {
    const client = TestClient.inProcess({ cwd: scratch });
    await client.initialize();
    const result = await client.call('list_profiles');
    const cli = JSON.parse(execFileSync(process.execPath, [CLI_MAIN, 'profiles', '--json'], { encoding: 'utf8' }));
    expect(result.isError).toBe(false);
    expect(result.structuredContent).toEqual(cli);
    expect(result.structuredContent).toEqual({ ok: true, command: 'profiles', profiles: ['web-business'] });
    expect(result.content[0].text).toBe('web-business');
    const { tools } = (await client.request('tools/list')).result;
    expect(check(tools.find((t: { name: string }) => t.name === 'list_profiles').outputSchema, result.structuredContent)).toEqual([]);
    await client.close();
  });

  it('refuses an unknown argument with INVALID_ARGUMENTS without starting the CLI', async () => {
    const client = TestClient.inProcess({ cwd: scratch });
    await client.initialize();
    const result = await client.call('list_profiles', { profile: 'x' });
    expect(result.isError).toBe(true);
    expect(result.structuredContent).toMatchObject({ ok: false, command: 'list_profiles', error: { code: 'INVALID_ARGUMENTS' } });
    await client.close();
  });
});
