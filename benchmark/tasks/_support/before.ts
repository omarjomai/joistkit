// Hand-off between a task's before/ specs and its acceptance specs (research R8). The before specs run
// on the start state and save what they created (accounts, titles); the candidate is then built on
// the same database, and the acceptance specs load those values. The harness passes a fresh JSON file
// per acceptance run in BEFORE_STATE_FILE; Playwright runs one worker, so writes never overlap.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

function stateFile(): string {
  const file = process.env.BEFORE_STATE_FILE;
  if (!file) throw new Error('BEFORE_STATE_FILE is not set: the harness sets it only for tasks with a before/ folder');
  return file;
}

function readState(file: string): Record<string, unknown> {
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8') || '{}') as Record<string, unknown>) : {};
}

/** Saves `value` (JSON) under `key`; values saved under other keys are kept. */
export function saveBeforeState(key: string, value: unknown): void {
  const file = stateFile();
  writeFileSync(file, `${JSON.stringify({ ...readState(file), [key]: value }, null, 2)}\n`);
}

/** The value a before spec saved under `key`; throws when it was never saved. */
export function loadBeforeState<T>(key: string): T {
  const file = stateFile();
  const state = readState(file);
  if (!(key in state)) throw new Error(`No before state "${key}" in ${file}: did the before/ specs run and save it?`);
  return state[key] as T;
}
