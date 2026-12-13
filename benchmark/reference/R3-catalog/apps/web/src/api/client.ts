// Typed HTTP client generated from the OpenAPI document (`pnpm gen:api`); never hand-written fetches.
import createClient from 'openapi-fetch';
import type { paths } from './schema';

export const client = createClient<paths>({ baseUrl: '' });

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

interface Result<T> {
  data?: T;
  error?: unknown;
  response: Response;
}

/** Returns the data of a successful call, or throws an ApiError with the server's message. */
export function unwrap<T>(result: Result<T>): T {
  if (result.response.ok) return result.data as T;
  const message = (result.error as { message?: unknown } | undefined)?.message;
  throw new ApiError(result.response.status, typeof message === 'string' ? message : 'Something went wrong');
}

export const isNotFound = (err: unknown): boolean => err instanceof ApiError && (err.status === 404 || err.status === 403);
