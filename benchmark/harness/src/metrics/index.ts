// `bench metrics`: all 9 metrics recomputed from a run folder's events and evidence only (SC-003).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { adapters } from '../agents/index.ts';
import { readEvents } from '../events.ts';
import { readJson } from '../io.ts';
import { MetricValues, Prices, Review, RunRecord, REVIEW_CATEGORIES } from '../schemas.ts';
import { attribute } from './attribution.ts';
import { cost } from './cost.ts';
import { eventMetrics } from './events-metrics.ts';
import { ignoreFilter } from './lines.ts';
import { qualityMetrics, type JscpdReport, type SemgrepReport } from './quality.ts';
import { bundleStartFiles, replay, type LineChange } from './replay.ts';
import { reworkLines } from './rework.ts';

const readOptional = <T>(file: string): T | null => (existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as T) : null);

export function computeMetrics(runDir: string): MetricValues {
  const record = readJson(path.join(runDir, 'run.json'), RunRecord);
  const ev = path.join(runDir, 'evidence');
  const events = readEvents(runDir);
  const ignored = ignoreFilter((JSON.parse(readFileSync(path.join(ev, 'ignore.json'), 'utf8')) as { patterns: string[] }).patterns);
  const transcript = adapters[record.agent].normalize(ev);

  const start = bundleStartFiles(path.join(ev, 'final.bundle'), record.startCommit);
  let changes: LineChange[];
  try {
    changes = replay(transcript.toolCalls, record.workspace, start.read);
  } finally {
    start.dispose();
  }

  const finalDiff = existsSync(path.join(ev, 'final.diff')) ? readFileSync(path.join(ev, 'final.diff'), 'utf8') : '';
  const attribution = attribute(finalDiff, changes, ignored);

  const editsDir = path.join(ev, 'edits');
  const edits = existsSync(editsDir) ? readdirSync(editsDir).sort().map((f) => readFileSync(path.join(editsDir, f), 'utf8')) : [];
  const startLines = new Set(readOptional<string[]>(path.join(ev, 'start-lines.json')) ?? []);

  const quality = qualityMetrics(
    readOptional<JscpdReport>(path.join(ev, 'jscpd-start.json')),
    readOptional<JscpdReport>(path.join(ev, 'jscpd-final.json')),
    readOptional<SemgrepReport>(path.join(ev, 'semgrep-start.json')),
    readOptional<SemgrepReport>(path.join(ev, 'semgrep-final.json')),
    attribution.changedLines,
  );

  const reviewFile = path.join(ev, 'review.json');
  const review = existsSync(reviewFile) ? readJson(reviewFile, Review) : null;
  const reviewIssues = review
    ? Object.fromEntries(REVIEW_CATEGORIES.map((c) => [c, review.issues.filter((i) => i.category === c).length]))
    : null;

  const ev9 = eventMetrics(events, record.timeBoxMinutes);
  return MetricValues.parse({
    timeToWorkingMinutes: ev9.timeToWorkingMinutes,
    agentWrittenShare: attribution.agentWrittenShare,
    firstPassSuccess: ev9.firstPassSuccess,
    humanCorrections: ev9.humanCorrections,
    reworkLines: reworkLines(changes, startLines, edits, ignored),
    changedLines: attribution.changedLines,
    duplicatedBlocksPer1k: quality.duplicatedBlocksPer1k,
    securityFindingsPer1k: quality.securityFindingsPer1k,
    reviewMinutes: review?.minutes ?? null,
    reviewIssues,
    cost: cost(transcript.usage, readJson(path.join(ev, 'prices.json'), Prices)),
  });
}
