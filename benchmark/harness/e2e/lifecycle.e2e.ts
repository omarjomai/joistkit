// End-to-end: one SMOKE run through the real harness with the stand-in agent. Everything is real
// (workspace and git, the 5-step common check set with Docker, Mailpit, Playwright and Semgrep,
// finalize, review, metrics, recheck) except the switch to the agent's Linux user, which needs the
// one-time sudo setup and is covered by isolation-guard.e2e.ts.
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { AgentConfig } from '../src/schemas.ts';
import { createTestKit, requireE2eHost } from './kit.ts';

vi.mock('../src/isolation.ts', async () => {
  const { run } = await import('../src/proc.ts');
  return {
    agentInvocation: (config: AgentConfig, command: string, args: readonly string[], extraEnv: Record<string, string> = {}) => ({
      command,
      args: [...args],
      env: { ...process.env, ...config.env, ...extraEnv },
    }),
    runAsAgent: (_config: AgentConfig, command: string, args: readonly string[], opts = {}) => run(command, [...args], opts),
    sensitivePaths: () => [],
    isolationProblems: async () => [],
  };
});

type Harness = {
  run: typeof import('../src/run.ts');
  lifecycle: typeof import('../src/lifecycle.ts');
  review: typeof import('../src/review.ts');
  metrics: typeof import('../src/metrics/index.ts');
  events: typeof import('../src/events.ts');
};

let h: Harness;
let runId: string;
let runDir: string;

beforeAll(async () => {
  requireE2eHost();
  const kit = createTestKit('lifecycle');
  // Paths are read when modules load, so the environment is set before the first import.
  process.env.BENCH_ROOT = kit.root;
  process.env.BENCH_WORK_DIR = kit.work;
  process.env.COREPACK_ENABLE_DOWNLOAD_PROMPT = '0';
  process.env.COREPACK_ENABLE_AUTO_PIN = '0';
  h = {
    run: await import('../src/run.ts'),
    lifecycle: await import('../src/lifecycle.ts'),
    review: await import('../src/review.ts'),
    metrics: await import('../src/metrics/index.ts'),
    events: await import('../src/events.ts'),
  };
  // Same file modes as the CLI: the stand-in app runs as a non-root user and must read its files.
  process.umask((await import('../src/workspace.ts')).HARNESS_UMASK);
});

const types = () => h.events.readEvents(runDir).map((e) => e.type);

describe('bench run lifecycle (SMOKE, stand-in agent)', () => {
  it('runs the agent, then fails acceptance (typo) and security (root container) only', async () => {
    const record = await h.run.startRun({ agent: 'claude-code', condition: 'smoke', taskId: 'SMOKE' });
    runId = record.runId;
    runDir = h.run.loadRunCtx(runId).dir;
    expect(runId).toBe('smoke-claude-code-SMOKE-1');
    expect(record.state).toBe('failed-check');
    expect(record.observedVersion).toContain('9.9.9');
    expect(types()).toEqual(['run.started', 'agent.exited', 'check.started', 'check.finished']);

    const check = h.events.readEvents(runDir).at(-1)!;
    const steps = Object.fromEntries((check.data.results as { step: string; passed: boolean }[]).map((r) => [r.step, r.passed]));
    expect(steps).toEqual({ install: true, typecheck: true, test: true, acceptance: false, security: false });
    const findings = JSON.parse(readFileSync(path.join(h.run.loadRunCtx(runId).evidence, 'checks', '1-security.log'), 'utf8')) as { results: { check_id: string; extra: { severity: string } }[] };
    expect(findings.results.map((f) => [f.check_id.split('.').slice(-1)[0], f.extra.severity])).toEqual([['missing-user', 'ERROR']]);
  });

  it('sends the standard correction, resumes the session, and completes', async () => {
    await h.lifecycle.correct(runId);
    const ctx = h.run.loadRunCtx(runId);
    expect(ctx.record.state).toBe('completed');
    expect(types().slice(4)).toEqual(['correction.sent', 'agent.exited', 'check.started', 'check.finished', 'run.completed']);
    const correction = h.events.readEvents(runDir).find((e) => e.type === 'correction.sent')!;
    expect(correction.data).toEqual({ template: true });
    const resumedExit = h.events.readEvents(runDir).filter((e) => e.type === 'agent.exited')[1]!;
    expect(resumedExit.data.sessionId).toBe('fake-session-1');
  });

  it('stores the evidence and closes the workspace to the agent', () => {
    const ctx = h.run.loadRunCtx(runId);
    for (const file of [
      'final.bundle',
      'final.diff',
      'transcript.raw.jsonl',
      'transcript.normalized.json',
      'start-lines.json',
      'semgrep-start.json',
      'semgrep-final.json',
      'jscpd-start.json',
      'jscpd-final.json',
      'prices.json',
      'ignore.json',
      'checks/1-acceptance.log',
      'checks/2-acceptance.log',
    ]) {
      expect(existsSync(path.join(ctx.evidence, file)), file).toBe(true);
    }
    expect(statSync(ctx.record.workspace).mode & 0o777).toBe(0o700);
    expect(ctx.record.finalCommit).toMatch(/^[0-9a-f]{40}$/);
    const diff = readFileSync(path.join(ctx.evidence, 'final.diff'), 'utf8');
    expect(diff).toContain("export const heading = 'Hello benchmark';");
    expect(diff).toContain('+USER node');
  });

  it('times the review with the fixed categories', () => {
    h.review.startReview(runId);
    const issues = path.join(h.run.loadRunCtx(runId).evidence, '..', 'issues.json');
    writeFileSync(issues, JSON.stringify([{ category: 'correctness', severity: 'low', note: 'heading typo shipped on first pass' }]));
    const review = h.review.finishReview(runId, issues);
    expect(review.issues).toHaveLength(1);
    expect(review.minutes).toBeGreaterThanOrEqual(0);
  });

  it('computes all metrics from evidence alone, identically twice', () => {
    const first = h.metrics.computeMetrics(runDir);
    const second = h.metrics.computeMetrics(runDir);
    expect(JSON.stringify(second)).toBe(JSON.stringify(first));

    expect(first.firstPassSuccess).toBe(false);
    expect(first.humanCorrections).toBe(1);
    // The heading Edit replaced one agent-written line (rework 1); the Dockerfile Edit only added a line.
    expect(first.reworkLines).toBe(1);
    // Two lines came from the generator script, everything else from agent tool calls.
    expect(first.changedLines).toBeGreaterThan(20);
    expect(first.agentWrittenShare).toBe(Math.round(((first.changedLines - 2) / first.changedLines) * 10000) / 10000);
    expect(first.securityFindingsPer1k.high).toBe(0);
    expect(first.duplicatedBlocksPer1k).toBe(0);
    expect(first.timeToWorkingMinutes).toBeGreaterThan(0);
    expect(first.timeToWorkingMinutes).toBeLessThan(30);
    expect(first.reviewIssues?.correctness).toBe(1);
    // 10 tool messages on launch + 2 on resume, each 1000 in / 200 out / 500 cache read / 100 cache write:
    // (12,000 × 3 + 2,400 × 15 + 6,000 × 0.3 + 1,200 × 3.75) / 1e6 = 0.0783 USD.
    expect(first.cost.tokens).toEqual({ input: 12_000, output: 2_400, cacheRead: 6_000, cacheWrite: 1_200 });
    expect(first.cost.usd).toBe(0.0783);
  });

  it('rechecks the stored final state with the current checks', async () => {
    expect(await h.lifecycle.recheck(runId)).toBe(true);
    expect(types().at(-1)).toBe('run.rechecked');
    expect(h.run.loadRunCtx(runId).record.state).toBe('completed');
  });

  it('refuses a second run of the same task', async () => {
    await expect(h.run.startRun({ agent: 'claude-code', condition: 'smoke', taskId: 'SMOKE' })).rejects.toThrow(/already has attempt 1/);
  });
});
