// `bench run` and the shared run flow: workspace → agent → common checks → finalize (data-model.md).
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { adapters, loadAgentConfig, observedVersion } from './agents/index.ts';
import { LAUNCH_PROMPT } from './agents/types.ts';
import { runCommonChecks } from './checks.ts';
import { appendEvent, deriveState, isTerminal, longestOutageMinutes, outageMinutes, readEvents } from './events.ts';
import { BenchError, EXIT, readJson, writeJson } from './io.ts';
import { machineInfo } from './machine.ts';
import { verifySet } from './manifest.ts';
import { computeFlags } from './metrics/events-metrics.ts';
import { loadIgnore } from './metrics/lines.ts';
import type { SemgrepReport } from './metrics/quality.ts';
import { benchPath, evidenceDir, parseRunId, runDir, runIdOf, taskResultsDir, type RunKey } from './paths.ts';
import { readPlan } from './plan.ts';
import { assertNoSecrets } from './redact.ts';
import { runJscpd, runSemgrep } from './scanners.ts';
import { AGENTS, RunRecord, type Agent, type AgentConfig, type Condition, type RunEvent } from './schemas.ts';
import { loadTask, type Task } from './tasks.ts';
import { assertWithinBudget } from './budget.ts';
import { isolationProblems } from './isolation.ts';
import { bundleWorkspace, closeToAgent, createWorkspace, diffBetween, snapshot, startStateLines } from './workspace.ts';

export interface RunCtx {
  key: RunKey;
  runId: string;
  dir: string;
  evidence: string;
  record: RunRecord;
  task: Task;
  config: AgentConfig;
}

export const RECORD = 'run.json';

export function loadRunCtx(runId: string): RunCtx {
  const key = parseRunId(runId);
  const dir = runDir(key);
  const record = readJson(path.join(dir, RECORD), RunRecord);
  return { key, runId, dir, evidence: evidenceDir(key), record, task: loadTask(key.taskId), config: record.agentConfig };
}

export function saveRecord(ctx: RunCtx, patch: Partial<RunRecord> = {}): void {
  ctx.record = RunRecord.parse({ ...ctx.record, ...patch, state: deriveState(readEvents(ctx.dir)) });
  writeJson(path.join(ctx.dir, RECORD), ctx.record);
}

export const currentState = (ctx: RunCtx) => deriveState(readEvents(ctx.dir));

export function attempts(condition: Condition, agent: Agent, taskId: string): number[] {
  const dir = taskResultsDir(condition, agent, taskId);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .map((d) => /^attempt-(\d+)$/.exec(d)?.[1])
    .filter((n): n is string => n !== undefined)
    .map(Number)
    .sort((a, b) => a - b);
}

/** Lane lock: lets the other lane record `concurrent` (research R12). */
const laneLock = (condition: Condition, agent: Agent) => path.join(benchPath('results', condition, agent), '.lane-active');

function otherLaneActive(condition: Condition, agent: Agent): boolean {
  return AGENTS.some((a) => a !== agent && existsSync(laneLock(condition, a)));
}

async function withLane<T>(ctx: RunCtx, fn: () => Promise<T>): Promise<T> {
  const lock = laneLock(ctx.key.condition, ctx.key.agent);
  mkdirSync(path.dirname(lock), { recursive: true });
  writeFileSync(lock, ctx.runId);
  try {
    return await fn();
  } finally {
    rmSync(lock, { force: true });
  }
}

export interface StartOptions {
  agent: Agent;
  condition: Condition;
  taskId?: string;
}

export async function startRun(opts: StartOptions): Promise<RunRecord> {
  const config = loadAgentConfig(opts.agent);
  let fingerprint: string | null = null;
  let taskId = opts.taskId;

  if (opts.condition === 'smoke') {
    if (taskId !== 'SMOKE') throw new BenchError('Condition smoke runs only --task SMOKE', EXIT.usage);
  } else {
    const set = verifySet();
    if (!set.ok) throw new BenchError(`Task set does not match manifest: ${set.mismatches.join(', ')}`);
    fingerprint = set.fingerprint;
    const plan = readPlan(opts.condition);
    if (plan.manifestFingerprint !== fingerprint) {
      throw new BenchError(
        `Plan uses task set ${plan.manifestVersion} (${plan.manifestFingerprint}), not the frozen ${fingerprint}; after a re-validated fix, run bench plan --condition ${opts.condition} --adopt-manifest --reason <text> (protocol §6)`,
      );
    }
    const order = plan.order[opts.agent] ?? [];
    taskId ??= order.find((id) => !attempts(opts.condition, opts.agent, id).length);
    if (!taskId) throw new BenchError(`All planned tasks for ${opts.agent} have been started`, EXIT.failed);
    if (!order.includes(taskId)) throw new BenchError(`${taskId} is not in the ${opts.condition} plan for ${opts.agent}`);
  }

  const existing = attempts(opts.condition, opts.agent, taskId);
  if (existing.length) throw new BenchError(`${taskId} already has attempt ${existing.at(-1)}; use bench resume/check/restart`);
  return beginAttempt({ config, condition: opts.condition, taskId, attempt: 1, fingerprint });
}

interface AttemptOptions {
  config: AgentConfig;
  condition: Condition;
  taskId: string;
  attempt: number;
  fingerprint: string | null;
}

export async function beginAttempt(o: AttemptOptions): Promise<RunRecord> {
  if (!o.config.model) throw new BenchError(`Model not pinned in config/agents/${o.config.agent}.json`);
  if (o.condition !== 'smoke') assertWithinBudget(o.condition); // covers first attempts and restarts
  const leaks = await isolationProblems(o.config);
  if (leaks.length) throw new BenchError(`Agent is not isolated; refusing to run:\n- ${leaks.join('\n- ')}`);
  const observed = await observedVersion(o.config);
  if (!observed.includes(o.config.version)) {
    throw new BenchError(`${o.config.agent} reports "${observed}" but ${o.config.version} is pinned (disable auto-update or re-pin)`);
  }
  const task = loadTask(o.taskId);
  const key: RunKey = { condition: o.condition, agent: o.config.agent, taskId: o.taskId, attempt: o.attempt };
  const runId = runIdOf(key.condition, key.agent, key.taskId, key.attempt);
  const dir = runDir(key);
  const evidence = evidenceDir(key);
  mkdirSync(evidence, { recursive: true });

  const ws = await createWorkspace(runId, key.agent, task);
  // Everything metrics need is copied into evidence so they can be recomputed from it alone (SC-003).
  copyFileSync(benchPath('config', 'prices.json'), path.join(evidence, 'prices.json'));
  copyFileSync(benchPath('config', 'ignore.json'), path.join(evidence, 'ignore.json'));
  writeJson(path.join(evidence, 'start-lines.json'), await startStateLines(ws.dir, ws.startCommit, loadIgnore()));
  await runSemgrep(ws.dir, path.join(evidence, 'semgrep-start.json'));
  await runJscpd(ws.dir, path.join(evidence, 'jscpd-start.json'));

  const record = RunRecord.parse({
    runId,
    condition: key.condition,
    agent: key.agent,
    taskId: key.taskId,
    category: task.meta.category,
    attempt: key.attempt,
    timeBoxMinutes: task.meta.timeBoxMinutes,
    manifestFingerprint: o.fingerprint,
    agentConfig: o.config,
    observedVersion: observed,
    machine: await machineInfo(),
    workspace: ws.dir,
    startCommit: ws.startCommit,
    finalCommit: null,
    state: 'planned',
    flags: [],
    metrics: null,
    metricsVersion: null,
  });
  writeJson(path.join(dir, RECORD), record);
  const ctx: RunCtx = { key, runId, dir, evidence, record, task, config: o.config };
  appendEvent(dir, 'run.started', { startCommit: ws.startCommit, observedVersion: observed, model: o.config.model, concurrent: otherLaneActive(key.condition, key.agent) });
  saveRecord(ctx);
  await invokeAgent(ctx, LAUNCH_PROMPT, undefined);
  return ctx.record;
}

export function remainingMs(ctx: RunCtx, events: RunEvent[] = readEvents(ctx.dir), now = Date.now()): number {
  const started = events.find((e) => e.type === 'run.started');
  if (!started) return 0;
  const from = Date.parse(started.at);
  const active = now - from - outageMinutes(events, from, now) * 60000;
  return ctx.record.timeBoxMinutes * 60000 - active;
}

export const lastSessionId = (events: RunEvent[]): string | undefined =>
  [...events].reverse().map((e) => e.data.sessionId).find((s): s is string => typeof s === 'string' && s.length > 0);

/** Runs the agent (launch or resume) inside the remaining time box, then the common checks. */
export async function invokeAgent(ctx: RunCtx, text: string, sessionId: string | undefined): Promise<void> {
  const remaining = remainingMs(ctx);
  if (remaining <= 0) return timeOut(ctx);
  const result = await withLane(ctx, () =>
    adapters[ctx.key.agent].invoke({ config: ctx.config, workspace: ctx.record.workspace, evidenceDir: ctx.evidence, timeoutMs: remaining, text, sessionId }),
  );
  if (result.timedOut) return timeOut(ctx);
  appendEvent(ctx.dir, 'agent.exited', { exitCode: result.exitCode, sessionId: result.sessionId });
  saveRecord(ctx);
  await checkRun(ctx);
}

async function timeOut(ctx: RunCtx, lastCheck: Record<string, unknown> = {}): Promise<void> {
  appendEvent(ctx.dir, 'timebox.exceeded', lastCheck);
  await finalize(ctx);
}

/** Snapshot, run the common check set, and complete, time out, or wait for a correction. */
export async function checkRun(ctx: RunCtx): Promise<void> {
  const events = readEvents(ctx.dir);
  if (longestOutageMinutes(events) > 30) throw new BenchError(`An outage over 30 minutes was logged: restart required (bench restart ${ctx.runId})`);
  const index = events.filter((e) => e.type === 'check.started').length + 1;
  await snapshot(ctx.record.workspace, `bench: check ${index}`);
  appendEvent(ctx.dir, 'check.started', { index });
  saveRecord(ctx);
  const startSemgrep = JSON.parse(readFileSync(path.join(ctx.evidence, 'semgrep-start.json'), 'utf8')) as SemgrepReport;
  const { passed, results } = await withLane(ctx, () =>
    runCommonChecks({
      workspace: ctx.record.workspace,
      startCommit: ctx.record.startCommit,
      taskDir: ctx.task.dir,
      evidenceDir: ctx.evidence,
      checkIndex: index,
      lane: ctx.key.agent,
      project: ctx.runId,
      startSemgrep,
    }),
  );
  // Green after the time box still counts as not completed (FR-015): time = time box.
  if (remainingMs(ctx) <= 0) return timeOut(ctx, { index, passed, results });
  appendEvent(ctx.dir, 'check.finished', { index, passed, results });
  if (passed) await finalize(ctx);
  else saveRecord(ctx);
}

/** Final snapshot, diff, bundle, scans, normalized transcript; then the terminal event. */
export async function finalize(ctx: RunCtx): Promise<void> {
  const ws = ctx.record.workspace;
  const finalCommit = await snapshot(ws, 'bench: final');
  writeFileSync(path.join(ctx.evidence, 'final.diff'), await diffBetween(ws, ctx.record.startCommit, finalCommit));
  await bundleWorkspace(ws, path.join(ctx.evidence, 'final.bundle'));
  closeToAgent(ws);
  await runSemgrep(ws, path.join(ctx.evidence, 'semgrep-final.json'));
  await runJscpd(ws, path.join(ctx.evidence, 'jscpd-final.json'));
  const normalized = adapters[ctx.key.agent].normalize(ctx.evidence);
  writeJson(path.join(ctx.evidence, 'transcript.normalized.json'), normalized);
  for (const file of readdirSync(ctx.evidence, { recursive: true, encoding: 'utf8' })) {
    if (/\.(jsonl|json|diff|log)$/.test(file)) assertNoSecrets(readFileSync(path.join(ctx.evidence, file), 'utf8'), file);
  }
  const events = readEvents(ctx.dir);
  if (deriveState(events) === 'completed') appendEvent(ctx.dir, 'run.completed', { finalCommit });
  saveRecord(ctx, { finalCommit, flags: computeFlags(readEvents(ctx.dir), ctx.key.attempt) });
}

export function assertState(ctx: RunCtx, allowed: readonly string[], action: string): void {
  const state = currentState(ctx);
  if (!allowed.includes(state)) throw new BenchError(`Cannot ${action} ${ctx.runId} in state ${state} (allowed: ${allowed.join(', ')})`);
}

export function latestAttemptState(condition: Condition, agent: Agent, taskId: string): { attempt: number; state: string; dir: string } | null {
  const list = attempts(condition, agent, taskId);
  const attempt = list.at(-1);
  if (attempt === undefined) return null;
  const dir = runDir({ condition, agent, taskId, attempt });
  const state = deriveState(readEvents(dir));
  return { attempt, state, dir };
}

export { isTerminal };
