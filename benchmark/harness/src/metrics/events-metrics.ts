// Metrics derived from the event log alone: time, first pass, corrections, flags (FR-013).
import { outageMinutes } from '../events.ts';
import type { Flag, RunEvent } from '../schemas.ts';
import { round } from './quality.ts';

export interface EventMetrics {
  timeToWorkingMinutes: number;
  firstPassSuccess: boolean;
  humanCorrections: number;
  timedOut: boolean;
}

export function eventMetrics(events: readonly RunEvent[], timeBoxMinutes: number): EventMetrics {
  const started = events.find((e) => e.type === 'run.started');
  const timedOut = events.some((e) => e.type === 'timebox.exceeded');
  const greenAt = events.find((e) => e.type === 'check.finished' && e.data.passed === true);

  let timeToWorkingMinutes = timeBoxMinutes;
  if (!timedOut && started && greenAt) {
    const from = Date.parse(started.at);
    const to = Date.parse(greenAt.at);
    timeToWorkingMinutes = round(Math.min(timeBoxMinutes, (to - from) / 60000 - outageMinutes([...events], from, to)), 2);
  }

  const firstDone = events.findIndex((e) => e.type === 'agent.exited');
  const firstCheck = firstDone < 0 ? undefined : events.slice(firstDone).find((e) => e.type === 'check.finished');
  const firstPassSuccess = firstCheck?.data.passed === true;

  const humanCorrections =
    firstDone < 0 ? 0 : events.slice(firstDone).filter((e) => e.type === 'correction.sent' || e.type === 'edit.recorded').length;

  return { timeToWorkingMinutes, firstPassSuccess, humanCorrections, timedOut };
}

export function computeFlags(events: readonly RunEvent[], attempt: number): Flag[] {
  const flags = new Set<Flag>();
  for (const e of events) {
    if (e.data.concurrent === true) flags.add('concurrent');
    if (e.type === 'correction.sent' && typeof e.data.freeText === 'string') flags.add('free-text-correction');
    if (e.type === 'edit.recorded') flags.add('manual-edit');
    if (e.type === 'outage.started') flags.add('outage');
    if (e.type === 'run.resumed') flags.add('resumed-after-crash');
    if (e.type === 'timebox.exceeded') flags.add('time-box-exceeded');
    if (e.type === 'run.flagged' && typeof e.data.flag === 'string') flags.add(e.data.flag as Flag);
  }
  if (attempt > 1) flags.add('restart');
  return [...flags].sort();
}
