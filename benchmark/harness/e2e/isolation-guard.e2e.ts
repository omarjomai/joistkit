// End-to-end, nothing mocked: `bench run` must refuse to start when the agent is not isolated.
// Before scripts/setup-isolation.sh the agent user does not exist; after it, the test kit is made
// world-readable on purpose. Either way the run must be refused before any workspace is created.
import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { createTestKit, requireE2eHost, type TestKit } from './kit.ts';

let kit: TestKit;
let userExists: boolean;

beforeAll(() => {
  requireE2eHost();
  kit = createTestKit('guard');
  chmodSync(kit.root, 0o755); // readable by every user: an isolation leak the probe must catch
  process.env.BENCH_ROOT = kit.root;
  process.env.BENCH_WORK_DIR = kit.work;
  try {
    execFileSync('id', ['bench-claude-code'], { stdio: 'ignore' });
    userExists = true;
  } catch {
    userExists = false;
  }
});

describe('isolation guard (real sudo probe)', () => {
  it('reports why the agent is not isolated', async () => {
    const { loadAgentConfig } = await import('../src/agents/index.ts');
    const { isolationProblems } = await import('../src/isolation.ts');
    const problems = await isolationProblems(loadAgentConfig('claude-code'));
    expect(problems.length).toBeGreaterThan(0);
    expect(problems.join('\n')).toMatch(userExists ? /bench-claude-code can read or traverse/ : /cannot run commands as bench-claude-code/);
  });

  it('refuses bench run with a protocol error before creating a workspace', async () => {
    const { startRun } = await import('../src/run.ts');
    const { BenchError, EXIT } = await import('../src/io.ts');
    const attempt = startRun({ agent: 'claude-code', condition: 'smoke', taskId: 'SMOKE' });
    await expect(attempt).rejects.toBeInstanceOf(BenchError);
    await expect(attempt).rejects.toMatchObject({ exitCode: EXIT.protocol, message: expect.stringMatching(/Agent is not isolated/) });
    const runs = path.join(kit.work, 'claude-code', 'runs');
    expect(existsSync(runs) ? readdirSync(runs) : []).toEqual([]);
  });
});
