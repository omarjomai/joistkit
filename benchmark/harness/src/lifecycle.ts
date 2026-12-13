// Operator actions on a run: correct, edit, check, resume, outage, restart, flag, recheck
// (contracts/bench-cli.md, spec edge cases).
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { failureSummary, runCommonChecks } from './checks.ts';
import { appendEvent, longestOutageMinutes, readEvents } from './events.ts';
import { BenchError, EXIT } from './io.ts';
import { verifySet } from './manifest.ts';
import type { SemgrepReport } from './metrics/quality.ts';
import { parseRunId, recheckRoot } from './paths.ts';
import { assertState, beginAttempt, checkRun, invokeAgent, lastSessionId, loadRunCtx, saveRecord } from './run.ts';
import { Flag, type CheckResult } from './schemas.ts';
import { restoreFromBundle, workingDiff } from './workspace.ts';

const CONTINUE_MESSAGE = 'Continue the task in TASK.md using the stack in STACK.md. Report done when finished.';

function requireSession(runId: string): string {
  const id = lastSessionId(readEvents(loadRunCtx(runId).dir));
  if (!id) throw new BenchError(`${runId} has no agent session to resume`);
  return id;
}

/** Standard correction (research R4), or flagged free text. Counts as one human correction. */
export async function correct(runId: string, freeTextFile?: string): Promise<void> {
  const ctx = loadRunCtx(runId);
  assertState(ctx, ['failed-check'], 'correct');
  const events = readEvents(ctx.dir);
  let message: string;
  let data: Record<string, unknown>;
  if (freeTextFile) {
    message = readFileSync(freeTextFile, 'utf8').trim();
    data = { freeText: message };
  } else {
    const last = [...events].reverse().find((e) => e.type === 'check.finished');
    message = `${failureSummary(ctx.evidence, (last?.data.results ?? []) as CheckResult[])}\n\nFix them and report done.`;
    data = { template: true };
  }
  appendEvent(ctx.dir, 'correction.sent', data);
  saveRecord(ctx);
  await invokeAgent(ctx, message, requireSession(runId));
}

/** Operator manual edit already made in the workspace: recorded as a correction, then re-checked. */
export async function edit(runId: string, note: string): Promise<void> {
  const ctx = loadRunCtx(runId);
  assertState(ctx, ['failed-check'], 'record an edit for');
  const diff = await workingDiff(ctx.record.workspace);
  if (!diff.trim()) throw new BenchError('No uncommitted changes in the workspace to record', EXIT.usage);
  const dir = path.join(ctx.evidence, 'edits');
  mkdirSync(dir, { recursive: true });
  const n = (existsSync(dir) ? readdirSync(dir).length : 0) + 1;
  const file = path.join(dir, `${String(n).padStart(2, '0')}.diff`);
  writeFileSync(file, diff);
  appendEvent(ctx.dir, 'edit.recorded', { note, diff: path.relative(ctx.evidence, file).replace(/\\/g, '/') });
  await checkRun(ctx);
}

export async function check(runId: string): Promise<void> {
  const ctx = loadRunCtx(runId);
  assertState(ctx, ['done-reported', 'checking', 'failed-check'], 'check');
  await checkRun(ctx);
}

/** Agent crashed, hit a limit, or the bench process died: continue the same session (not a correction). */
export async function resume(runId: string, reason: string): Promise<void> {
  const ctx = loadRunCtx(runId);
  const events = readEvents(ctx.dir);
  const lastExit = [...events].reverse().find((e) => e.type === 'agent.exited');
  const crashed = lastExit !== undefined && lastExit.data.exitCode !== 0;
  assertState(ctx, crashed ? ['running', 'failed-check'] : ['running'], 'resume');
  appendEvent(ctx.dir, 'run.resumed', { reason });
  saveRecord(ctx);
  await invokeAgent(ctx, CONTINUE_MESSAGE, requireSession(runId));
}

export function outage(runId: string, phase: 'start' | 'end', reason: string): { minutes: number; restartRequired: boolean } {
  const ctx = loadRunCtx(runId);
  assertState(ctx, ['running', 'done-reported', 'checking', 'failed-check'], `log an outage for`);
  appendEvent(ctx.dir, phase === 'start' ? 'outage.started' : 'outage.ended', { reason });
  const minutes = longestOutageMinutes(readEvents(ctx.dir));
  return { minutes, restartRequired: minutes > 30 };
}

/** New attempt from the start state; allowed once per task (spec edge cases). */
export async function restart(runId: string, reason: string): Promise<string> {
  const ctx = loadRunCtx(runId);
  if (ctx.key.attempt >= 2) throw new BenchError(`${ctx.key.taskId} was already restarted once; record the incident instead`);
  assertState(ctx, ['running', 'done-reported', 'checking', 'failed-check'], 'restart');
  appendEvent(ctx.dir, 'run.restarted', { reason });
  saveRecord(ctx);
  const set = ctx.key.condition === 'smoke' ? null : verifySet();
  if (set && !set.ok) throw new BenchError(`Task set does not match manifest: ${set.mismatches.join(', ')}`);
  const record = await beginAttempt({
    config: ctx.config,
    condition: ctx.key.condition,
    taskId: ctx.key.taskId,
    attempt: ctx.key.attempt + 1,
    fingerprint: set?.fingerprint ?? null,
  });
  return record.runId;
}

export function flag(runId: string, flagName: string, note: string): void {
  const parsed = Flag.safeParse(flagName);
  if (!parsed.success) throw new BenchError(`Unknown flag ${flagName}`, EXIT.usage);
  const ctx = loadRunCtx(runId);
  appendEvent(ctx.dir, 'run.flagged', { flag: parsed.data, note });
  saveRecord(ctx);
}

/**
 * Re-evaluates a finished run's final state against the CURRENT checks (spec: wrong acceptance check).
 * The recheck is stored under the manifest fingerprint, which the report trusts (protocol §6), so
 * outside smoke runs it refuses files that do not match the manifest, before touching anything.
 */
export async function recheck(runId: string): Promise<boolean> {
  if (parseRunId(runId).condition !== 'smoke') {
    const current = verifySet();
    if (!current.ok) throw new BenchError(`Task set does not match manifest; freeze the fix before rechecking: ${current.mismatches.join(', ')}`);
  }
  const ctx = loadRunCtx(runId);
  assertState(ctx, ['completed', 'timed-out'], 'recheck');
  const bundle = path.join(ctx.evidence, 'final.bundle');
  if (!ctx.record.finalCommit || !existsSync(bundle)) throw new BenchError(`${runId} has no final bundle`);
  const n = readEvents(ctx.dir).filter((e) => e.type === 'run.rechecked').length + 1;
  const dir = path.join(recheckRoot(), `${runId}-${n}`);
  await restoreFromBundle(bundle, ctx.record.finalCommit, dir);
  const evidence = path.join(ctx.evidence, 'rechecks', String(n));
  const startSemgrep = JSON.parse(readFileSync(path.join(ctx.evidence, 'semgrep-start.json'), 'utf8')) as SemgrepReport;
  const { passed, results } = await runCommonChecks({
    workspace: dir,
    // The bundle holds the whole history, so the restored clone also has the start commit (research R8).
    startCommit: ctx.record.startCommit,
    taskDir: ctx.task.dir,
    evidenceDir: evidence,
    checkIndex: 1,
    lane: ctx.key.agent,
    project: `recheck-${runId}-${n}`,
    startSemgrep,
  });
  const set = verifySet();
  appendEvent(ctx.dir, 'run.rechecked', { index: n, passed, results, manifestFingerprint: set.fingerprint });
  return passed;
}
