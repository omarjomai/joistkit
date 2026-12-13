// Append-only run event log and the run state machine from data-model.md.
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { nowIso } from './io.ts';
import { RunEvent, type EventType, type RunState } from './schemas.ts';

const LOG = 'events.jsonl';

export function appendEvent(runDir: string, type: EventType, data: Record<string, unknown> = {}, at = nowIso()): RunEvent {
  const event = RunEvent.parse({ at, type, data });
  mkdirSync(runDir, { recursive: true });
  appendFileSync(path.join(runDir, LOG), `${JSON.stringify(event)}\n`);
  return event;
}

export function readEvents(runDir: string): RunEvent[] {
  const file = path.join(runDir, LOG);
  if (!existsSync(file)) return [];
  return readFileSync(file, 'utf8')
    .split('\n')
    .filter((line) => line.trim())
    .map((line) => RunEvent.parse(JSON.parse(line)));
}

const TERMINAL: ReadonlySet<RunState> = new Set(['completed', 'timed-out', 'restarted', 'invalid']);
export const isTerminal = (state: RunState): boolean => TERMINAL.has(state);

export function deriveState(events: RunEvent[]): RunState {
  let state: RunState = 'planned';
  for (const e of events) {
    if (isTerminal(state)) break;
    switch (e.type) {
      case 'run.started':
      case 'correction.sent':
      case 'run.resumed':
        state = 'running';
        break;
      case 'agent.exited':
        state = 'done-reported';
        break;
      case 'check.started':
      case 'edit.recorded':
        state = 'checking';
        break;
      case 'check.finished':
        state = e.data.passed === true ? 'completed' : 'failed-check';
        break;
      case 'run.completed':
        state = 'completed';
        break;
      case 'timebox.exceeded':
        state = 'timed-out';
        break;
      case 'run.restarted':
        state = 'restarted';
        break;
      case 'run.invalidated':
        state = 'invalid';
        break;
      default:
        break; // outages, flags, reviews and rechecks do not change state
    }
  }
  return state;
}

/** Minutes of logged outage overlapping [from, to]. Open outages count until `to`. */
export function outageMinutes(events: RunEvent[], from: number, to: number): number {
  let total = 0;
  let openedAt: number | null = null;
  for (const e of events) {
    const t = Date.parse(e.at);
    if (e.type === 'outage.started' && openedAt === null) openedAt = t;
    if (e.type === 'outage.ended' && openedAt !== null) {
      total += overlap(openedAt, t, from, to);
      openedAt = null;
    }
  }
  if (openedAt !== null) total += overlap(openedAt, to, from, to);
  return total / 60000;
}

const overlap = (a: number, b: number, from: number, to: number): number => Math.max(0, Math.min(b, to) - Math.max(a, from));

/** Longest single closed outage, in minutes (> 30 forces a restart per spec edge cases). */
export function longestOutageMinutes(events: RunEvent[]): number {
  let longest = 0;
  let openedAt: number | null = null;
  for (const e of events) {
    if (e.type === 'outage.started') openedAt = Date.parse(e.at);
    if (e.type === 'outage.ended' && openedAt !== null) {
      longest = Math.max(longest, (Date.parse(e.at) - openedAt) / 60000);
      openedAt = null;
    }
  }
  return longest;
}
