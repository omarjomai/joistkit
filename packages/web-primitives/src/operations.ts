// Types that read the registered client's `paths` (spec 004b research R3): which operations are
// list queries, commands and record queries, and their input, output and row types. They follow
// the shape openapi-typescript gives every operation:
//   paths['/api/m/op'] = { get: operation } or { post: operation }, with
//   operation = { parameters: { query?: … }, requestBody?: { content: { 'application/json': … } },
//                 responses: { 200: { content: { 'application/json': … } } } or { 204: … } }
import type { RegisteredPaths } from './register.js';

type Paths = RegisteredPaths;
type JsonOf<R> = R extends { content: { 'application/json': infer B } } ? B : never;
type Ok<O> = O extends { responses: infer Rs } ? (Rs extends { 200: infer R } ? JsonOf<R> : undefined) : never;
type GetOf<P> = P extends keyof Paths ? (Paths[P] extends { get: infer O } ? O : never) : never;
type PostOf<P> = P extends keyof Paths ? (Paths[P] extends { post: infer O } ? O : never) : never;
type QueryOf<O> = O extends { parameters: { query?: infer Q } } ? NonNullable<Q> : never;
type BodyOf<O> = O extends { requestBody: { content: { 'application/json': infer B } } } ? B : never;

/** Keys that an object type requires (not optional). */
export type RequiredKeys<T> = { [K in keyof T]-?: Record<never, never> extends Pick<T, K> ? never : K }[keyof T];

/** Keys of T whose value is an array of records (the rows of a list). */
export type ArrayKeys<T> = T extends object ? { [K in keyof T]-?: NonNullable<T[K]> extends readonly object[] ? K : never }[keyof T] & string : never;

/**
 * Paths of list queries: a GET whose output has an array-of-records field (the rows), whose input
 * requires nothing (the page sends only `limit` and `offset`), and that is not a record query (no
 * `id` input).
 */
export type ListPath = {
  [P in keyof Paths]: [ArrayKeys<Ok<GetOf<P>>>] extends [never]
    ? never
    : [RequiredKeys<QueryOf<GetOf<P>>>] extends [never]
      ? 'id' extends keyof QueryOf<GetOf<P>>
        ? never
        : P
      : never;
}[keyof Paths] &
  string;

/** Paths of commands: a POST with a JSON body. */
export type CommandPath = { [P in keyof Paths]: [BodyOf<PostOf<P>>] extends [never] ? never : P }[keyof Paths] & string;

/**
 * Paths of record queries: a GET whose only required input is `id` (the page sends only the id from
 * its path) and whose output is one object.
 */
export type RecordPath = {
  [P in keyof Paths]: [QueryOf<GetOf<P>>] extends [never]
    ? never // no input at all: nothing takes the id
    : QueryOf<GetOf<P>> extends { id: string | number }
      ? [Exclude<RequiredKeys<QueryOf<GetOf<P>>>, 'id'>] extends [never]
        ? Ok<GetOf<P>> extends readonly unknown[]
          ? never
          : Ok<GetOf<P>> extends object
            ? P
            : never
        : never
      : never;
}[keyof Paths] &
  string;

export type ListRowsField<P extends ListPath> = ArrayKeys<Ok<GetOf<P>>>;
export type RowOf<P extends ListPath, R extends ListRowsField<P>> = NonNullable<Ok<GetOf<P>>[R & keyof Ok<GetOf<P>>]> extends readonly (infer Row)[] ? Row : never;
export type ListInput<P extends ListPath> = QueryOf<GetOf<P>>;
export type CommandInput<P extends CommandPath> = BodyOf<PostOf<P>>;
export type CommandOutput<P extends CommandPath> = Ok<PostOf<P>>;
export type RecordOf<P extends RecordPath> = Ok<GetOf<P>>;
