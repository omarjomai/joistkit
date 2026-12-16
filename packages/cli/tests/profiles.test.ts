// Spec 015 T025: `joist profiles [--json]` (specs/015-mcp-server/contracts/cli-profiles.md).
import { describe, expect, it } from 'vitest';
import { run } from '../src/main.ts';

async function cli(argv: string[]) {
  let stdout = '';
  let stderr = '';
  const code = await run(argv, { cwd: process.cwd(), stdout: (s) => (stdout += s), stderr: (s) => (stderr += s) });
  return { code, stdout, stderr };
}

describe('joist profiles', () => {
  it('with --json prints exactly one line with the profile ids and exits 0', async () => {
    const r = await cli(['profiles', '--json']);
    expect(r.code).toBe(0);
    expect(r.stdout).toBe('{"ok":true,"command":"profiles","profiles":["web-business"]}\n');
    expect(r.stderr).toBe('');
  });

  it('without --json prints one id per line', async () => {
    const r = await cli(['profiles']);
    expect([r.code, r.stdout]).toEqual([0, 'web-business\n']);
  });

  it.each([[['profiles', 'extra', '--json']], [['profiles', '--bogus', '--json']]])('refuses %j with USAGE, exit 2, and the error document', async (argv) => {
    const r = await cli(argv);
    expect(r.code).toBe(2);
    expect(r.stdout.trimEnd().split('\n')).toHaveLength(1);
    expect(JSON.parse(r.stdout)).toMatchObject({ ok: false, command: 'profiles', error: { code: 'USAGE' } });
  });

  it('is named in the usage text', async () => {
    const r = await cli(['--help']);
    expect(r.stdout).toMatch(/joist profiles \[--json\]/);
  });
});
