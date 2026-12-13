// The fixed set of error outcomes every caller can handle (spec FR-011, data-model.md "Error
// outcome"). Handlers throw NotFound, Conflict or Unavailable; the executor raises validation and
// forbidden errors itself. Anything else is an internal error whose details are only logged.

export type ErrorCode = 'validation' | 'unauthenticated' | 'forbidden' | 'not_found' | 'conflict' | 'unavailable' | 'internal';

export interface Issue {
  readonly path: string;
  readonly message: string;
}

export interface ErrorBody {
  error: { code: ErrorCode; message: string; issues?: Issue[]; retryable?: boolean };
}

export const STATUS: Readonly<Record<ErrorCode, number>> = {
  validation: 400,
  unauthenticated: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  unavailable: 503,
  internal: 500,
};

export class JoistError extends Error {
  readonly code: ErrorCode;
  readonly retryable: boolean | undefined;
  readonly issues: readonly Issue[] | undefined;
  constructor(code: ErrorCode, message: string, options: { retryable?: boolean; issues?: readonly Issue[] } = {}) {
    super(message);
    this.name = new.target.name;
    this.code = code;
    this.retryable = options.retryable;
    this.issues = options.issues;
  }
}

export class NotFound extends JoistError {
  constructor(message = 'Not found') {
    super('not_found', message);
  }
}

export class Conflict extends JoistError {
  constructor(message = 'Conflict', options: { retryable?: boolean } = {}) {
    super('conflict', message, options);
  }
}

export class Unavailable extends JoistError {
  constructor(message = 'Service unavailable') {
    super('unavailable', message, { retryable: true });
  }
}

export class Forbidden extends JoistError {
  constructor(message = 'Forbidden') {
    super('forbidden', message);
  }
}

/** The caller is signed out (spec 006): a policy that needs a user, or a refused sign-in. */
export class Unauthenticated extends JoistError {
  constructor(message = 'Sign in first') {
    super('unauthenticated', message);
  }
}

export class ValidationFailed extends JoistError {
  constructor(issues: readonly Issue[], message = 'Invalid input') {
    super('validation', message, { issues });
  }
}

/** Turns Zod issues into `{ path, message }` with dotted paths ("items.0.name"). */
export function toIssues(issues: readonly { path: readonly PropertyKey[]; message: string }[]): Issue[] {
  return issues.map((i) => ({ path: i.path.map(String).join('.'), message: i.message }));
}

const CONNECTION_CODES = new Set(['ECONNREFUSED', 'ECONNRESET', 'ENOTFOUND', 'EAI_AGAIN', 'ETIMEDOUT', '57P01', '57P03']);

function codesOf(err: unknown): string[] {
  const codes: string[] = [];
  for (let e = err as { code?: unknown; cause?: unknown } | undefined, depth = 0; e && depth < 4; e = e.cause as typeof e, depth++) {
    if (typeof e.code === 'string') codes.push(e.code);
  }
  return codes;
}

function messagesOf(err: unknown): string[] {
  const out: string[] = [];
  for (let e = err as { message?: unknown; cause?: unknown } | undefined, depth = 0; e && depth < 4; e = e.cause as typeof e, depth++) {
    if (typeof e.message === 'string') out.push(e.message);
  }
  return out;
}

/** PostgreSQL and driver errors arrive on `err.code` or, wrapped by Drizzle, on `err.cause.code`. */
export function classify(err: unknown): JoistError {
  if (err instanceof JoistError) return err;
  const codes = codesOf(err);
  if (codes.includes('23505')) return new Conflict('The record conflicts with an existing one');
  if (codes.includes('40001') || codes.includes('40P01')) return new Conflict('The record was changed concurrently; retry', { retryable: true });
  if (codes.some((c) => CONNECTION_CODES.has(c) || c.startsWith('08')) || messagesOf(err).some((m) => /Connection terminated|connect ECONNREFUSED/.test(m))) {
    return new Unavailable('The database is unavailable');
  }
  return new JoistError('internal', 'Internal error');
}

/** Maps any thrown value to its HTTP status and body. Internal details never reach the body. */
export function toErrorResponse(err: unknown, log: (err: unknown) => void = (e) => console.error(e)): { status: number; body: ErrorBody } {
  const e = classify(err);
  if (e.code === 'internal' || e.code === 'unavailable') log(err);
  const body: ErrorBody = { error: { code: e.code, message: e.message } };
  if (e.issues) body.error.issues = [...e.issues];
  if (e.retryable !== undefined) body.error.retryable = e.retryable;
  return { status: STATUS[e.code], body };
}
