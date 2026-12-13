// Materialized trees (research R7): written without history, with the extraction time as file times.
import { mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runOk } from '../src/proc.ts';
import { initRepo, materializeCommit, snapshot } from '../src/workspace.ts';

let tmp: string;

beforeEach(() => {
  tmp = mkdtempSync(path.join(os.tmpdir(), 'bench-workspace-test-'));
});

afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(tmp, { recursive: true, force: true });
});

// The harness extracts trees with tar, which runs only in WSL/Linux: Git Bash's GNU tar reads `C:` in
// a Windows path as a remote host.
const linuxOnly = it.skipIf(process.platform === 'win32');

describe('materialized trees', () => {
  // Seed commits share one fixed date. With the commit date as file time, two variants' files of the
  // same size looked unchanged to Docker's build-context transfer, which reused the other variant's file.
  linuxOnly('gives files the extraction time, not the commit date', async () => {
    const repo = path.join(tmp, 'repo');
    mkdirSync(repo);
    await initRepo(repo);
    writeFileSync(path.join(repo, 'page.tsx'), 'export const title = "Variant A";\n');
    const commitDate = '2001-02-03T04:05:06Z';
    vi.stubEnv('GIT_AUTHOR_DATE', commitDate);
    vi.stubEnv('GIT_COMMITTER_DATE', commitDate);
    const commit = await snapshot(repo, 'seed variant');
    vi.unstubAllEnvs();
    const commitMs = Date.parse(commitDate);
    expect(Number((await runOk('git', ['-C', repo, 'log', '-1', '--format=%ct', commit])).trim()) * 1000).toBe(commitMs);

    // Control: the archive carries the commit date, so a plain extraction would keep it.
    const archive = path.join(tmp, 'tree.tar');
    const plain = path.join(tmp, 'plain');
    mkdirSync(plain);
    await runOk('git', ['-C', repo, 'archive', '--format=tar', '-o', archive, commit]);
    await runOk('tar', ['-xf', archive, '-C', plain]);
    expect(statSync(path.join(plain, 'page.tsx')).mtimeMs).toBe(commitMs);

    const startedMs = Date.now();
    const out = path.join(tmp, 'materialized');
    await materializeCommit(repo, commit, out);
    const mtimeMs = statSync(path.join(out, 'page.tsx')).mtimeMs;
    expect(mtimeMs).toBeGreaterThanOrEqual(startedMs - 2000); // file system time granularity
    expect(mtimeMs).toBeLessThanOrEqual(Date.now() + 2000);
  });
});
