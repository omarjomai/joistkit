import { describe, expect, it } from 'vitest';
import { Conflict, NotFound, STATUS, Unauthenticated, Unavailable, ValidationFailed, Forbidden, toErrorResponse } from '../../src/errors.js';

const silent = () => {};

describe('error outcomes (data-model.md "Error outcome")', () => {
  it('maps every outcome to its status', () => {
    // Spec 006 adds `unauthenticated` (401) for a signed-out caller.
    expect(STATUS).toEqual({ validation: 400, unauthenticated: 401, forbidden: 403, not_found: 404, conflict: 409, unavailable: 503, internal: 500 });
  });

  it('validation carries field paths and is not retryable', () => {
    const r = toErrorResponse(new ValidationFailed([{ path: 'title', message: 'Too short' }]), silent);
    expect(r).toEqual({ status: 400, body: { error: { code: 'validation', message: 'Invalid input', issues: [{ path: 'title', message: 'Too short' }] } } });
  });

  it('forbidden, not found, conflict and unavailable keep their message', () => {
    expect(toErrorResponse(new Forbidden('no'), silent)).toEqual({ status: 403, body: { error: { code: 'forbidden', message: 'no' } } });
    expect(toErrorResponse(new Unauthenticated('sign in'), silent)).toEqual({ status: 401, body: { error: { code: 'unauthenticated', message: 'sign in' } } });
    expect(toErrorResponse(new NotFound('gone'), silent)).toEqual({ status: 404, body: { error: { code: 'not_found', message: 'gone' } } });
    expect(toErrorResponse(new Conflict('taken'), silent).status).toBe(409);
    expect(toErrorResponse(new Unavailable(), silent)).toEqual({ status: 503, body: { error: { code: 'unavailable', message: 'Service unavailable', retryable: true } } });
  });

  it('maps PostgreSQL codes on err.code or err.cause.code', () => {
    expect(toErrorResponse({ code: '23505' }, silent).body.error).toEqual({ code: 'conflict', message: 'The record conflicts with an existing one' });
    const wrapped = Object.assign(new Error('Failed query'), { cause: { code: '40001' } });
    expect(toErrorResponse(wrapped, silent).body.error).toMatchObject({ code: 'conflict', retryable: true });
    expect(toErrorResponse({ cause: { code: '40P01' } }, silent).body.error.retryable).toBe(true);
    expect(toErrorResponse(Object.assign(new Error('connect'), { code: 'ECONNREFUSED' }), silent).status).toBe(503);
    expect(toErrorResponse(new Error('Connection terminated unexpectedly'), silent).status).toBe(503);
  });

  it('never leaks an internal error message, and logs it', () => {
    const logged: unknown[] = [];
    const secret = new Error('password=hunter2 at db.internal:5432');
    const r = toErrorResponse(secret, (e) => logged.push(e));
    expect(r).toEqual({ status: 500, body: { error: { code: 'internal', message: 'Internal error' } } });
    expect(JSON.stringify(r.body)).not.toContain('hunter2');
    expect(logged).toEqual([secret]);
  });
});
