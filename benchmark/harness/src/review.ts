// Timed review of a finished run with the fixed review checklist (FR-019).
import os from 'node:os';
import path from 'node:path';
import { existsSync, readFileSync } from 'node:fs';
import { appendEvent, readEvents } from './events.ts';
import { BenchError, nowIso, writeJson } from './io.ts';
import { round } from './metrics/quality.ts';
import { assertState, loadRunCtx, saveRecord } from './run.ts';
import { Review, ReviewIssues } from './schemas.ts';

/**
 * `tasks/<id>/review-notes.md`: what the reviewer must check in the code because no black-box check
 * can (e.g. T04's 7-day invitation expiry, research R8). Frozen with the task set, never shown to agents.
 */
export function reviewNotes(taskDir: string): string | null {
  const file = path.join(taskDir, 'review-notes.md');
  return existsSync(file) ? readFileSync(file, 'utf8').trim() : null;
}

/** Starts the review clock; returns the task's review notes for the reviewer, if it has any. */
export function startReview(runId: string): { notes: string | null } {
  const ctx = loadRunCtx(runId);
  assertState(ctx, ['completed', 'timed-out'], 'review');
  if (readEvents(ctx.dir).some((e) => e.type === 'review.started')) throw new BenchError(`${runId} review already started`);
  const notes = reviewNotes(ctx.task.dir);
  appendEvent(ctx.dir, 'review.started', {});
  saveRecord(ctx);
  return { notes };
}

export function finishReview(runId: string, issuesFile: string): Review {
  const ctx = loadRunCtx(runId);
  const events = readEvents(ctx.dir);
  const started = events.find((e) => e.type === 'review.started');
  if (!started) throw new BenchError(`${runId}: run bench review start first`);
  if (events.some((e) => e.type === 'review.finished')) throw new BenchError(`${runId} review already finished`);
  const issues = ReviewIssues.parse(JSON.parse(readFileSync(issuesFile, 'utf8')));
  const finishedAt = nowIso();
  const review = Review.parse({
    reviewer: os.userInfo().username,
    startedAt: started.at,
    finishedAt,
    minutes: round((Date.parse(finishedAt) - Date.parse(started.at)) / 60000, 1),
    issues,
  });
  writeJson(path.join(ctx.evidence, 'review.json'), review);
  appendEvent(ctx.dir, 'review.finished', { minutes: review.minutes, issues: issues.length }, finishedAt);
  saveRecord(ctx);
  return review;
}
