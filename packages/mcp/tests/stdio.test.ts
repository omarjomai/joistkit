// T035: the server as a client starts it: `node packages/mcp/src/main.ts` over real standard input
// and output (specs/015-mcp-server/spec.md User Story 5; contracts/mcp-protocol.md "Start").
import { spawnSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { entry, findingsReport, stub, stubAppWithList } from '../../cli/tests/verify-stub.ts';
import { MAIN, TestClient } from './client.ts';

const scratch = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'joist-mcp-stdio-')));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

describe('main.ts over standard input and output', () => {
  it('serves initialize, tools/list, list_profiles and verify, with forward slashes in findings, and exits 0 at end of input', async () => {
    const app = stubAppWithList(path.join(scratch, 'app'), [entry('boundaries', stub('--copy', 'failing.json', '--exit', '1'), { rules: ['7'], report: findingsReport })]);
    const client = TestClient.child({ cwd: app, args: ['--allow-writes'] });
    expect((await client.initialize()).serverInfo.name).toBe('joist');
    const { tools } = (await client.request('tools/list')).result;
    expect(tools.map((t: { name: string }) => t.name)).toEqual(['list_profiles', 'read_report', 'verify', 'new']);
    expect((await client.call('list_profiles')).structuredContent.profiles).toEqual(['web-business']);
    const result = await client.call('verify');
    expect(result.isError).toBe(true);
    expect(result.structuredContent.checks[0].findings[0].file).toBe('apps/api/src/a.ts');
    for (const line of client.lines) expect(JSON.parse(line).jsonrpc).toBe('2.0');
    expect(await client.close()).toBe(0);
  }, 60_000);

  it('prints the usage for --help and exits 0, and exits 2 on an unknown option', () => {
    const help = spawnSync(process.execPath, [MAIN, '--help'], { encoding: 'utf8' });
    expect(help.status).toBe(0);
    expect(help.stdout).toContain('--allow-writes');
    const bad = spawnSync(process.execPath, [MAIN, '--bogus'], { encoding: 'utf8', input: '' });
    expect(bad.status).toBe(2);
    expect(bad.stdout).toBe('');
    expect(bad.stderr).toContain('--allow-writes');
  });
});
