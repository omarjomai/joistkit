import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { run } from '../src/main.ts';

const fixture = fileURLToPath(new URL('./fixtures/template-mini/', import.meta.url));

let cwd: string;
beforeEach(async () => {
  cwd = await mkdtemp(path.join(tmpdir(), 'joist-args-'));
});
afterEach(async () => {
  await rm(cwd, { recursive: true, force: true });
});

async function cli(...argv: string[]) {
  let stdout = '';
  let stderr = '';
  const code = await run(argv, {
    cwd,
    stdout: (s) => (stdout += s),
    stderr: (s) => (stderr += s),
    templateDirFor: (profile) => (profile === 'web-business' ? fixture : undefined),
  });
  return { code, stdout, stderr };
}

function json(stdout: string): Record<string, unknown> {
  // Exactly one JSON document and nothing else on stdout.
  expect(stdout.trim().split('\n').length).toBe(1);
  return JSON.parse(stdout) as Record<string, unknown>;
}

describe('joist CLI arguments and exit codes (contracts/cli-new.md)', () => {
  it('--help prints usage and exits 0', async () => {
    const r = await cli('--help');
    expect(r.code).toBe(0);
    expect(r.stdout).toContain('joist new <app> --profile <profile>');
    expect(r.stdout).toContain('joist verify [--json]');
  });

  it.each([
    [['new', 'acme-portal', '--profile', 'web-business', '--bogus'], 'USAGE', 2],
    [['new'], 'USAGE', 2],
    [['new', 'a', 'b', '--profile', 'web-business'], 'USAGE', 2],
    [['frobnicate'], 'USAGE', 2],
    [[], 'USAGE', 2],
    [['new', '-acme', '--profile', 'web-business'], 'USAGE', 2],
    [['new', 'acme-portal'], 'MISSING_PROFILE', 2],
    [['new', 'acme-portal', '--profile', 'mobile'], 'UNKNOWN_PROFILE', 3],
    [['new', 'Acme', '--profile', 'web-business'], 'INVALID_APP_NAME', 3],
    [['new', 'con', '--profile', 'web-business'], 'INVALID_APP_NAME', 3],
  ])('%j -> %s (exit %i)', async (argv, code, exit) => {
    const r = await cli(...argv, '--json');
    expect(r.code).toBe(exit);
    const out = json(r.stdout);
    expect(out).toMatchObject({ ok: false, command: argv[0] === 'new' ? 'new' : null, error: { code } });
    expect(typeof (out.error as { message: unknown }).message).toBe('string');
    expect(await readdir(cwd)).toEqual([]);
  });

  it('reports the naming rule for an invalid name', async () => {
    const r = await cli('new', 'acme portal', '--profile', 'web-business', '--json');
    expect(json(r.stdout)).toMatchObject({ error: { code: 'INVALID_APP_NAME', rule: expect.stringContaining('lowercase') } });
  });

  it('without --json, errors go to stderr and stdout stays empty', async () => {
    const r = await cli('new', 'Acme', '--profile', 'web-business');
    expect(r.code).toBe(3);
    expect(r.stdout).toBe('');
    expect(r.stderr).toContain('INVALID_APP_NAME');
  });

  it('success with --json prints one JSON document with the contract fields', async () => {
    const r = await cli('new', 'acme-portal', '--profile', 'web-business', '--json');
    expect(r.code).toBe(0);
    const out = json(r.stdout);
    expect(out).toEqual({
      ok: true,
      command: 'new',
      app: 'acme-portal',
      path: 'acme-portal',
      profile: 'web-business',
      versions: { toolkit: '0.1.0', template: 'test', designSystem: '0.0.0' },
      files: ['README.md', 'bin.dat', 'nested/name.txt', 'other.txt'],
    });
  });

  it('a non-empty target exits 4 and writes nothing', async () => {
    const r1 = await cli('new', 'acme-portal', '--profile', 'web-business', '--json');
    expect(r1.code).toBe(0);
    const r2 = await cli('new', 'acme-portal', '--profile', 'web-business', '--json');
    expect(r2.code).toBe(4);
    expect(json(r2.stdout)).toMatchObject({ ok: false, error: { code: 'TARGET_NOT_EMPTY' } });
    expect(await readdir(cwd)).toEqual(['acme-portal']);
  });

  it('never reads stdin: completes with stdin closed', async () => {
    // run() takes no stdin at all; the spawned-process check is in invalid-input.test.ts (T049).
    const r = await cli('new', 'acme-portal', '--profile', 'web-business');
    expect(r.code).toBe(0);
    expect(r.stdout).toContain('acme-portal');
  });
});
