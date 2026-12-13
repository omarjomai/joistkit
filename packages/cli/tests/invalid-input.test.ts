// T049: every invalid request in quickstart V10 (SC-007), run as a real process with stdin closed:
// the exit code, the error code, nothing written, and no prompt (the process ends on its own).
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const main = fileURLToPath(new URL('../src/main.ts', import.meta.url));
let cwd: string;
beforeEach(async () => {
  cwd = await mkdtemp(path.join(tmpdir(), 'joist-invalid-'));
});
afterEach(async () => {
  await rm(cwd, { recursive: true, force: true });
});

function cli(...args: string[]) {
  const r = spawnSync(process.execPath, [main, ...args, '--json'], { cwd, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', timeout: 20_000 });
  expect(r.error, 'the process did not finish on its own').toBeUndefined();
  return { code: r.status, json: JSON.parse(r.stdout) as { ok: boolean; error: { code: string } } };
}

describe('invalid requests (V10)', () => {
  it('a non-empty target: exit 4, TARGET_NOT_EMPTY, nothing written', async () => {
    await mkdir(path.join(cwd, 'acme-portal'));
    await writeFile(path.join(cwd, 'acme-portal/keep.txt'), 'mine');
    const r = cli('new', 'acme-portal', '--profile', 'web-business');
    expect([r.code, r.json.error.code]).toEqual([4, 'TARGET_NOT_EMPTY']);
    expect(await readdir(cwd)).toEqual(['acme-portal']);
    expect(await readdir(path.join(cwd, 'acme-portal'))).toEqual(['keep.txt']);
  });

  it.each(['Acme', 'acme portal', '1acme', 'acme-', 'a'.repeat(51), 'con'])('name %j: exit 3, INVALID_APP_NAME', async (name) => {
    const r = cli('new', name, '--profile', 'web-business');
    expect([r.code, r.json.error.code]).toEqual([3, 'INVALID_APP_NAME']);
    expect(await readdir(cwd)).toEqual([]);
  });

  it('--profile mobile: exit 3, UNKNOWN_PROFILE', async () => {
    const r = cli('new', 'acme-portal', '--profile', 'mobile');
    expect([r.code, r.json.error.code]).toEqual([3, 'UNKNOWN_PROFILE']);
    expect(await readdir(cwd)).toEqual([]);
  });

  it('no --profile: exit 2, MISSING_PROFILE', async () => {
    const r = cli('new', 'acme-portal');
    expect([r.code, r.json.error.code]).toEqual([2, 'MISSING_PROFILE']);
    expect(await readdir(cwd)).toEqual([]);
  });

  it('a name starting with a dash is read as an option: exit 2, USAGE', async () => {
    const r = cli('new', '-acme', '--profile', 'web-business');
    expect([r.code, r.json.error.code]).toEqual([2, 'USAGE']);
    expect(await readdir(cwd)).toEqual([]);
  });

  it('a valid request completes with stdin closed (no prompt)', async () => {
    const r = cli('new', 'acme-portal', '--profile', 'web-business');
    expect([r.code, r.json.ok]).toEqual([0, true]);
  });
});
