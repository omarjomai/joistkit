import { describe, expect, it } from 'vitest';
import { stateOf, type Outcome } from '../../src/states.js';

const failed = (status: number | null, code?: string): Outcome<never> => ({ ok: false, status, error: code ? { error: { code, message: code } } : null });

describe('operation outcome → screen state (FR-008, data-model "Screen state")', () => {
  it('a pending request is loading', () => {
    expect(stateOf(undefined, 'list')).toBe('loading');
  });
  it('a list with no rows is empty; with rows, no state', () => {
    expect(stateOf({ ok: true, status: 200, data: [] }, 'list', (d) => (d as unknown[]).length === 0)).toBe('empty');
    expect(stateOf({ ok: true, status: 200, data: [1] }, 'list', (d) => (d as unknown[]).length === 0)).toBeUndefined();
  });
  it('a detail 404 is empty (not found), elsewhere 404 is an error', () => {
    expect(stateOf(failed(404, 'not_found'), 'detail')).toBe('empty');
    expect(stateOf(failed(404, 'not_found'), 'list')).toBe('error');
  });
  it('403 is no-permission on every page kind', () => {
    for (const kind of ['list', 'detail', 'form'] as const) expect(stateOf(failed(403, 'forbidden'), kind)).toBe('no-permission');
  });
  it('every other failure, and no answer, is error', () => {
    for (const status of [400, 409, 500, 503, null]) expect(stateOf(failed(status), 'list')).toBe('error');
  });
});
